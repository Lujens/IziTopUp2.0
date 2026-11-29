<?php
// Shared by the payments API (MonCash webhook / return page) and the orders API (wallet orders):
// mark an order paid, then hand out a code from stock, award points and email the player.
// Callers must already have loaded middleware/core.php (getDB, logAction, POINTS_* constants).

// ── SHARED: CONFIRM PAYMENT & TRIGGER DELIVERY ──
function confirmPayment(int $orderId, string $providerRef, string $rawResponse): void {
    $db = getDB();

    // Idempotency check
    $stmt = $db->prepare("SELECT payment_status FROM orders WHERE id = ?");
    $stmt->execute([$orderId]);
    $order = $stmt->fetch();
    if ($order['payment_status'] === 'paid') return;

    $db->prepare("UPDATE orders SET payment_status='paid', updated_at=NOW() WHERE id=?")->execute([$orderId]);
    $db->prepare("UPDATE payments SET status='success', provider_ref=?, raw_response=?, updated_at=NOW() WHERE order_id=?")
       ->execute([$providerRef, $rawResponse, $orderId]);

    // Auto-deliver code
    autoDeliverCode($orderId);
}

function autoDeliverCode(int $orderId): void {
    $db = getDB();
    $stmt = $db->prepare("
        SELECT o.*, p.name AS product_name, pkg.label AS package_label, u.email, u.first_name
        FROM orders o
        JOIN packages pkg ON pkg.id = o.package_id
        JOIN products p ON p.id = pkg.product_id
        JOIN users u ON u.id = o.user_id
        WHERE o.id = ?
    ");
    $stmt->execute([$orderId]);
    $order = $stmt->fetch();
    if (!$order || $order['delivery_status'] === 'delivered') return;

    $db->beginTransaction();
    try {
        $codeStmt = $db->prepare("SELECT id, code FROM code_inventory WHERE package_id = ? AND status = 'available' LIMIT 1 FOR UPDATE");
        $codeStmt->execute([$order['package_id']]);
        $inv = $codeStmt->fetch();

        if (!$inv) {
            $db->rollBack();
            // Alert admin — out of stock
            logAction(null, 'delivery_failed_no_stock', ['order_id' => $orderId]);
            return;
        }

        $db->prepare("UPDATE code_inventory SET status='sold', order_id=?, sold_at=NOW() WHERE id=?")->execute([$orderId, $inv['id']]);
        $db->prepare("INSERT INTO order_codes (order_id, inventory_id, code) VALUES (?,?,?)")->execute([$orderId, $inv['id'], $inv['code']]);
        $db->prepare("UPDATE orders SET delivery_status='delivered' WHERE id=?")->execute([$orderId]);

        // Points
        if ($order['points_earned'] > 0) {
            $db->prepare("UPDATE users SET points = points + ? WHERE id=?")->execute([$order['points_earned'], $order['user_id']]);
            $db->prepare("INSERT INTO points_transactions (user_id, type, points, description, order_id) VALUES (?,?,?,?,?)")
               ->execute([$order['user_id'], 'earn', $order['points_earned'], "Pwen #{$order['order_number']}", $orderId]);
        }

        // Referral points
        $refStmt = $db->prepare("SELECT * FROM referrals WHERE referred_id = ? AND status = 'pending'");
        $refStmt->execute([$order['user_id']]);
        $referral = $refStmt->fetch();
        if ($referral) {
            $db->prepare("UPDATE users SET points = points + ? WHERE id=?")->execute([POINTS_PER_REFERRAL, $referral['referrer_id']]);
            $db->prepare("UPDATE referrals SET status='completed', order_id=?, points_awarded=? WHERE id=?")
               ->execute([$orderId, POINTS_PER_REFERRAL, $referral['id']]);
        }

        $db->commit();

        require_once __DIR__ . '/email.php';
        emailCodeDelivery($order['email'], $order['first_name'], $order, $inv['code'], userLang((int)$order['user_id']));
        logAction($order['user_id'], 'code_auto_delivered', ['order_id' => $orderId]);

    } catch (Exception $e) {
        $db->rollBack();
        logAction(null, 'auto_delivery_error', ['order_id' => $orderId, 'error' => $e->getMessage()]);
    }
}
