<?php
require_once __DIR__ . '/../../middleware/core.php';
require_once __DIR__ . '/../../utils/email.php';
require_once __DIR__ . '/../../utils/fulfillment.php';

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

match($action) {
    'create'   => createOrder(),
    'list'     => listOrders(),
    'detail'   => orderDetail(),
    'deliver'  => deliverCode(),
    default    => error('Route pa jwenn', 404)
};

// ── CREATE ORDER ──
function createOrder(): void {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') error('Metòd pa pèmèt', 405);
    $auth = requireAuth();
    $data = getInput();

    $packageId     = (int)($data['package_id'] ?? 0);
    $gameUid       = sanitize($data['game_uid'] ?? '');
    $paymentMethod = sanitize($data['payment_method'] ?? '');
    $couponCode    = strtoupper(trim($data['coupon_code'] ?? ''));
    $useWallet     = (bool)($data['use_wallet'] ?? false);

    if (!$packageId) error('Package obligatwa');
    if (!in_array($paymentMethod, ['moncash','natcash','card','wallet'])) error('Metòd peman pa valid');

    $db = getDB();

    // Get package + product
    $stmt = $db->prepare("
        SELECT pkg.*, p.name AS product_name, p.slug, p.id AS product_id
        FROM packages pkg JOIN products p ON p.id = pkg.product_id
        WHERE pkg.id = ? AND pkg.is_active = 1 AND p.is_active = 1
    ");
    $stmt->execute([$packageId]);
    $pkg = $stmt->fetch();
    if (!$pkg) error('Package pa jwenn');

    // Check stock
    $stockStmt = $db->prepare("SELECT COUNT(*) AS cnt FROM code_inventory WHERE package_id = ? AND status = 'available'");
    $stockStmt->execute([$packageId]);
    if ($stockStmt->fetch()['cnt'] < 1) error('Stock fini pou pwodwi sa a — eseye pita');

    // Everything is priced and paid in gourdes (HTG). price_usd is only kept, derived from the
    // HTG price, for a future card payment option.
    $priceHtg = (float)$pkg['price_htg'];

    // Coupon (percent of the HTG price, or a fixed amount in HTG)
    $discount = 0;
    $couponId = null;
    if ($couponCode) {
        $cStmt = $db->prepare("
            SELECT * FROM coupons 
            WHERE code = ? AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())
            AND (max_uses IS NULL OR used_count < max_uses)
            AND (product_id IS NULL OR product_id = ?)
        ");
        $cStmt->execute([$couponCode, $pkg['product_id']]);
        $coupon = $cStmt->fetch();
        if ($coupon) {
            $couponId = $coupon['id'];
            if ($coupon['type'] === 'percent') $discount = round($priceHtg * $coupon['value'] / 100, 2);
            else $discount = min((float)$coupon['value'], $priceHtg);
        }
    }

    // Paying the whole order from the wallet is handled separately (charged and delivered now).
    if ($paymentMethod === 'wallet') {
        createWalletOrder($auth, $pkg, $packageId, $gameUid, $couponCode, $couponId, $discount);
        return;
    }

    // Wallet deduction (balance is in HTG)
    $walletUsed = 0;
    if ($useWallet) {
        $uStmt = $db->prepare("SELECT wallet_balance FROM users WHERE id = ?");
        $uStmt->execute([$auth['user_id']]);
        $walletBal = (float)$uStmt->fetch()['wallet_balance'];
        $remaining = $priceHtg - $discount;
        $walletUsed = min($walletBal, $remaining);
    }

    $finalPriceHtg = round($priceHtg - $discount - $walletUsed, 2);
    $finalPriceUsd = round($finalPriceHtg / htgPerUsd(), 2);

    // Points earned on the amount actually paid (see pointsForHtg)
    $pointsEarned = pointsForHtg($finalPriceHtg);

    // Create order
    $orderNumber = generateOrderNumber();
    $stmt = $db->prepare("
        INSERT INTO orders 
        (order_number, user_id, package_id, game_uid, price_usd, price_htg,
         payment_method, points_earned, wallet_used, coupon_code, discount_amount)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
    ");
    $stmt->execute([
        $orderNumber, $auth['user_id'], $packageId, $gameUid,
        $finalPriceUsd, $finalPriceHtg, $paymentMethod,
        $pointsEarned, $walletUsed, $couponCode ?: null, $discount
    ]);
    $orderId = (int)$db->lastInsertId();

    // Deduct wallet
    if ($walletUsed > 0) {
        $db->prepare("UPDATE users SET wallet_balance = wallet_balance - ? WHERE id = ?")
           ->execute([$walletUsed, $auth['user_id']]);
        $db->prepare("INSERT INTO wallet_transactions (user_id, type, amount, description, order_id) VALUES (?,?,?,?,?)")
           ->execute([$auth['user_id'], 'debit', $walletUsed, "Peman kòmand #{$orderNumber}", $orderId]);
    }

    // Update coupon usage
    if ($couponId) {
        $db->prepare("UPDATE coupons SET used_count = used_count + 1 WHERE id = ?")->execute([$couponId]);
    }

    // Create payment record
    $db->prepare("INSERT INTO payments (order_id, provider, amount_htg) VALUES (?,?,?)")
       ->execute([$orderId, $paymentMethod === 'card' ? 'stripe' : $paymentMethod, $finalPriceHtg]);

    logAction($auth['user_id'], 'order_created', ['order_id' => $orderId, 'order_number' => $orderNumber]);

    success('Kòmand kreye ak siksè!', [
        'order_id'     => $orderId,
        'order_number' => $orderNumber,
        'price_usd'    => $finalPriceUsd,
        'price_htg'    => $finalPriceHtg,
        'payment_method'=> $paymentMethod,
    ], 201);
}

// ── POINTS ──
// 1 point per POINTS_EARN_HTG_PER_POINT gourdes paid (default 50 → about 2% back, since
// 1 point converts to POINTS_TO_HTG_RATE gourdes of wallet credit). Set it in config.php.
function pointsForHtg(float $htg): int {
    $perPoint = defined('POINTS_EARN_HTG_PER_POINT') ? (float)POINTS_EARN_HTG_PER_POINT : 50.0;
    return $perPoint > 0 ? (int)floor($htg / $perPoint) : 0;
}

// ── WALLET ORDER ──
// Charge the IziTopUp wallet for the whole order, then deliver immediately. If no code can be
// delivered, the wallet is refunded and the order is marked refunded.
function createWalletOrder(array $auth, array $pkg, int $packageId, string $gameUid, string $couponCode, $couponId, float $discount): void {
    $db        = getDB();
    $userId    = (int)$auth['user_id'];
    // Wallet balance, prices and discounts are all in HTG.
    $amountHtg = round((float)$pkg['price_htg'] - $discount, 2);
    $amountUsd = round($amountHtg / htgPerUsd(), 2);
    if ($amountHtg <= 0) error('Montan pa valid');

    $orderNumber = generateOrderNumber();
    $db->beginTransaction();
    try {
        // Conditional update: two simultaneous orders can never spend the same balance twice.
        $debit = $db->prepare("UPDATE users SET wallet_balance = wallet_balance - ? WHERE id = ? AND wallet_balance >= ?");
        $debit->execute([$amountHtg, $userId, $amountHtg]);
        if ($debit->rowCount() !== 1) {
            $db->rollBack();
            error('Balans bous ou pa ase pou kòmand sa a', 402);
        }

        $db->prepare("
            INSERT INTO orders
            (order_number, user_id, package_id, game_uid, price_usd, price_htg,
             payment_method, points_earned, wallet_used, coupon_code, discount_amount)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)
        ")->execute([
            $orderNumber, $userId, $packageId, $gameUid, $amountUsd, $amountHtg,
            'wallet', 0, $amountHtg, $couponCode ?: null, $discount,
        ]);
        $orderId = (int)$db->lastInsertId();

        $db->prepare("INSERT INTO wallet_transactions (user_id, type, amount, description, order_id) VALUES (?,?,?,?,?)")
           ->execute([$userId, 'debit', $amountHtg, "Peman kòmand #{$orderNumber}", $orderId]);
        $db->prepare("INSERT INTO payments (order_id, provider, amount_htg) VALUES (?,?,?)")
           ->execute([$orderId, 'wallet', $amountHtg]);
        if ($couponId) {
            $db->prepare("UPDATE coupons SET used_count = used_count + 1 WHERE id = ?")->execute([$couponId]);
        }
        $db->commit();
    } catch (Exception $e) {
        if ($db->inTransaction()) $db->rollBack();
        logAction($userId, 'wallet_order_error', ['error' => $e->getMessage()]);
        error('Erè sistèm — eseye ankò', 500);
    }

    logAction($userId, 'order_created', ['order_id' => $orderId, 'order_number' => $orderNumber, 'method' => 'wallet']);

    // Paid from the wallet: confirm and deliver now.
    confirmPayment($orderId, 'wallet-' . $orderNumber, json_encode(['wallet_used_htg' => $amountHtg]));

    $stmt = $db->prepare("SELECT delivery_status FROM orders WHERE id = ?");
    $stmt->execute([$orderId]);
    if ($stmt->fetchColumn() !== 'delivered') {
        refundWalletOrder($orderId, $userId, $amountHtg, $orderNumber);
        error('Kòd sa a pa disponib kounye a — nou remèt lajan an nan bous ou', 409);
    }

    success('Kòmand peye ak bous ou!', [
        'order_id'       => $orderId,
        'order_number'   => $orderNumber,
        'price_usd'      => $amountUsd,
        'price_htg'      => $amountHtg,
        'payment_method' => 'wallet',
        'payment_status' => 'paid',
    ], 201);
}

function refundWalletOrder(int $orderId, int $userId, float $amountHtg, string $orderNumber): void {
    $db = getDB();
    $db->beginTransaction();
    try {
        $db->prepare("UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?")->execute([$amountHtg, $userId]);
        $db->prepare("INSERT INTO wallet_transactions (user_id, type, amount, description, order_id) VALUES (?,?,?,?,?)")
           ->execute([$userId, 'credit', $amountHtg, "Ranbousman kòmand #{$orderNumber}", $orderId]);
        $db->prepare("UPDATE orders SET payment_status='refunded' WHERE id=?")->execute([$orderId]);
        $db->prepare("UPDATE payments SET status='failed' WHERE order_id=?")->execute([$orderId]);
        $db->commit();
        logAction($userId, 'wallet_order_refunded', ['order_id' => $orderId]);
    } catch (Exception $e) {
        $db->rollBack();
        logAction($userId, 'wallet_refund_failed', ['order_id' => $orderId, 'error' => $e->getMessage()]);
    }
}

// ── DELIVER CODE (called after payment confirmed) ──
function deliverCode(): void {
    $auth    = requireAuth();
    $orderId = (int)($_GET['order_id'] ?? 0);
    if (!$orderId) error('Order ID obligatwa');

    $db   = getDB();
    $stmt = $db->prepare("
        SELECT o.*, p.name AS product_name, pkg.label AS package_label
        FROM orders o
        JOIN packages pkg ON pkg.id = o.package_id
        JOIN products p ON p.id = pkg.product_id
        WHERE o.id = ? AND o.user_id = ?
    ");
    $stmt->execute([$orderId, $auth['user_id']]);
    $order = $stmt->fetch();

    if (!$order) error('Kòmand pa jwenn', 404);
    if ($order['payment_status'] !== 'paid') error('Peman poko konfime');
    if ($order['delivery_status'] === 'delivered') {
        // Already delivered — return existing code
        $cStmt = $db->prepare("SELECT code FROM order_codes WHERE order_id = ?");
        $cStmt->execute([$orderId]);
        $row = $cStmt->fetch();
        success('Kòd deja livre', ['code' => $row['code'] ?? null]);
        return;
    }

    // Atomically grab one available code
    $db->beginTransaction();
    try {
        $codeStmt = $db->prepare("
            SELECT id, code FROM code_inventory
            WHERE package_id = ? AND status = 'available'
            LIMIT 1 FOR UPDATE
        ");
        $codeStmt->execute([$order['package_id']]);
        $inv = $codeStmt->fetch();

        if (!$inv) {
            $db->rollBack();
            error('Stock fini — kontakte sipò', 503);
        }

        // Mark code as sold
        $db->prepare("UPDATE code_inventory SET status='sold', order_id=?, sold_at=NOW() WHERE id=?")
           ->execute([$orderId, $inv['id']]);

        // Save to order_codes
        $db->prepare("INSERT INTO order_codes (order_id, inventory_id, code) VALUES (?,?,?)")
           ->execute([$orderId, $inv['id'], $inv['code']]);

        // Update order delivery status
        $db->prepare("UPDATE orders SET delivery_status='delivered' WHERE id=?")->execute([$orderId]);

        // Award points to user
        if ($order['points_earned'] > 0) {
            $db->prepare("UPDATE users SET points = points + ? WHERE id=?")->execute([$order['points_earned'], $auth['user_id']]);
            $db->prepare("INSERT INTO points_transactions (user_id, type, points, description, order_id) VALUES (?,?,?,?,?)")
               ->execute([$auth['user_id'], 'earn', $order['points_earned'], "Pwen pou kòmand #{$order['order_number']}", $orderId]);
        }

        // Award referral points to referrer
        $refStmt = $db->prepare("SELECT * FROM referrals WHERE referred_id = ? AND status = 'pending'");
        $refStmt->execute([$auth['user_id']]);
        $referral = $refStmt->fetch();
        if ($referral) {
            $db->prepare("UPDATE users SET points = points + ? WHERE id=?")->execute([POINTS_PER_REFERRAL, $referral['referrer_id']]);
            $db->prepare("INSERT INTO points_transactions (user_id, type, points, description) VALUES (?,?,?,?)")
               ->execute([$referral['referrer_id'], 'earn', POINTS_PER_REFERRAL, "Referans — kòmand #{$order['order_number']}"]);
            $db->prepare("UPDATE referrals SET status='completed', order_id=?, points_awarded=? WHERE id=?")
               ->execute([$orderId, POINTS_PER_REFERRAL, $referral['id']]);
        }

        $db->commit();

        // Send delivery email
        $uStmt = $db->prepare("SELECT email, first_name FROM users WHERE id=?");
        $uStmt->execute([$auth['user_id']]);
        $user = $uStmt->fetch();
        emailCodeDelivery($user['email'], $user['first_name'], $order, $inv['code'], userLang((int)$auth['user_id']));

        logAction($auth['user_id'], 'code_delivered', ['order_id' => $orderId]);

        success('Kòd livre ak siksè!', [
            'code'          => $inv['code'],
            'order_number'  => $order['order_number'],
            'product_name'  => $order['product_name'],
            'package_label' => $order['package_label'],
            'points_earned' => $order['points_earned'],
        ]);
    } catch (Exception $e) {
        $db->rollBack();
        error('Erè sistèm — eseye ankò', 500);
    }
}

// ── LIST ORDERS ──
function listOrders(): void {
    $auth = requireAuth();
    $db   = getDB();
    $stmt = $db->prepare("
        SELECT o.*, p.name AS product_name, pkg.label AS package_label, pkg.amount, pkg.unit,
               oc.code AS delivered_code
        FROM orders o
        JOIN packages pkg ON pkg.id = o.package_id
        JOIN products p ON p.id = pkg.product_id
        LEFT JOIN order_codes oc ON oc.order_id = o.id
        WHERE o.user_id = ?
        ORDER BY o.created_at DESC
        LIMIT 50
    ");
    $stmt->execute([$auth['user_id']]);
    success('OK', ['orders' => $stmt->fetchAll()]);
}

// ── ORDER DETAIL ──
function orderDetail(): void {
    $auth    = requireAuth();
    $orderId = (int)($_GET['id'] ?? 0);
    $db      = getDB();
    $stmt    = $db->prepare("
        SELECT o.*, p.name AS product_name, pkg.label AS package_label,
               pkg.amount, pkg.unit, oc.code AS delivered_code
        FROM orders o
        JOIN packages pkg ON pkg.id = o.package_id
        JOIN products p ON p.id = pkg.product_id
        LEFT JOIN order_codes oc ON oc.order_id = o.id
        WHERE o.id = ? AND o.user_id = ?
    ");
    $stmt->execute([$orderId, $auth['user_id']]);
    $order = $stmt->fetch();
    if (!$order) error('Kòmand pa jwenn', 404);
    success('OK', ['order' => $order]);
}
