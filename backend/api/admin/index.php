<?php
// Admin / staff portal API. Every action requires a signed-in user with role 'admin' or 'staff'.
// Staff (e.g. Diego) can see orders, stock and activity and refill codes; revenue figures are
// admin-only. To give someone access: UPDATE users SET role='staff' WHERE email='...';
require_once __DIR__ . '/../../middleware/core.php';

$action = $_GET['action'] ?? '';
$staff  = requireAdmin();
$isAdmin = $staff['role'] === 'admin';

match($action) {
    'stats'           => adminStats($isAdmin),
    'orders'          => adminOrders(),
    'inventory'       => adminInventory(),
    'codes'           => adminCodes(),
    'add-codes'       => adminAddCodes($staff),
    'invalidate-code' => adminInvalidateCode($staff),
    'update-package'  => adminUpdatePackage($staff, $isAdmin),
    'logs'            => adminLogs(),
    default           => error('Route pa jwenn', 404)
};

// ── DASHBOARD ──
function adminStats(bool $isAdmin): void {
    $db  = getDB();
    $one = function (string $sql, array $args = []) use ($db) {
        $stmt = $db->prepare($sql);
        $stmt->execute($args);
        return $stmt->fetchColumn();
    };

    $data = [
        'orders_today'   => (int)$one("SELECT COUNT(*) FROM orders WHERE DATE(created_at) = CURDATE()"),
        'paid_today'     => (int)$one("SELECT COUNT(*) FROM orders WHERE payment_status = 'paid' AND DATE(created_at) = CURDATE()"),
        'paid_7d'        => (int)$one("SELECT COUNT(*) FROM orders WHERE payment_status = 'paid' AND created_at >= NOW() - INTERVAL 7 DAY"),
        'pending'        => (int)$one("SELECT COUNT(*) FROM orders WHERE payment_status = 'pending' AND created_at >= NOW() - INTERVAL 2 DAY"),
        'failed_7d'      => (int)$one("SELECT COUNT(*) FROM orders WHERE payment_status IN ('failed','refunded') AND created_at >= NOW() - INTERVAL 7 DAY"),
        // Paid but no code delivered = needs a human (usually out of stock).
        'undelivered'    => (int)$one("SELECT COUNT(*) FROM orders WHERE payment_status = 'paid' AND delivery_status <> 'delivered'"),
        'signups_7d'     => (int)$one("SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL 7 DAY"),
        'users_total'    => (int)$one("SELECT COUNT(*) FROM users"),
        'low_stock'      => (int)$one("
            SELECT COUNT(*) FROM (
              SELECT pkg.id, SUM(c.status = 'available') AS available
              FROM packages pkg
              JOIN products p ON p.id = pkg.product_id AND p.is_active = 1
              LEFT JOIN code_inventory c ON c.package_id = pkg.id
              WHERE pkg.is_active = 1
              GROUP BY pkg.id
              HAVING COALESCE(available, 0) <= 2
            ) t"),
        'is_admin'       => $isAdmin,
    ];

    if ($isAdmin) {
        // Money actually received: paid orders, excluding wallet orders (paid with points credit).
        $revenue = "SELECT COALESCE(SUM(price_htg), 0) FROM orders WHERE payment_status = 'paid' AND payment_method <> 'wallet'";
        $data['revenue_today_htg'] = (float)$one($revenue . " AND DATE(created_at) = CURDATE()");
        $data['revenue_month_htg'] = (float)$one($revenue . " AND created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')");
        $data['revenue_total_htg'] = (float)$one($revenue);
    }

    success('OK', $data);
}

// ── ORDERS ──
function adminOrders(): void {
    $db     = getDB();
    $status = $_GET['status'] ?? 'all';
    $method = $_GET['method'] ?? 'all';
    $q      = trim((string)($_GET['q'] ?? ''));
    $page   = max(1, (int)($_GET['page'] ?? 1));
    $limit  = 30;

    $where = [];
    $args  = [];
    if (in_array($status, ['pending', 'paid', 'failed', 'refunded'], true)) {
        $where[] = 'o.payment_status = ?';
        $args[]  = $status;
    } elseif ($status === 'undelivered') {
        $where[] = "o.payment_status = 'paid' AND o.delivery_status <> 'delivered'";
    }
    if (in_array($method, ['moncash', 'natcash', 'card', 'wallet'], true)) {
        $where[] = 'o.payment_method = ?';
        $args[]  = $method;
    }
    if ($q !== '') {
        $where[] = '(o.order_number LIKE ? OR u.email LIKE ? OR o.game_uid LIKE ? OR p.provider_ref LIKE ?)';
        $like = '%' . $q . '%';
        array_push($args, $like, $like, $like, $like);
    }
    $sqlWhere = $where ? 'WHERE ' . implode(' AND ', $where) : '';
    $offset   = ($page - 1) * $limit;

    $stmt = $db->prepare("
        SELECT o.id, o.order_number, o.created_at, o.game_uid, o.price_usd, o.price_htg,
               o.payment_method, o.payment_status, o.delivery_status, o.coupon_code,
               u.first_name, u.last_name, u.email,
               pr.name AS product_name, pkg.label AS package_label,
               p.provider_ref, oc.code AS delivered_code
        FROM orders o
        JOIN users u ON u.id = o.user_id
        JOIN packages pkg ON pkg.id = o.package_id
        JOIN products pr ON pr.id = pkg.product_id
        LEFT JOIN payments p ON p.order_id = o.id
        LEFT JOIN order_codes oc ON oc.order_id = o.id
        {$sqlWhere}
        ORDER BY o.created_at DESC
        LIMIT {$limit} OFFSET {$offset}
    ");
    $stmt->execute($args);
    $orders = $stmt->fetchAll();

    success('OK', ['orders' => $orders, 'page' => $page, 'has_more' => count($orders) === $limit]);
}

// ── STOCK ──
function adminInventory(): void {
    $db   = getDB();
    $rows = $db->query("
        SELECT pkg.id AS package_id, pkg.label, pkg.price_htg, pkg.price_usd, pkg.is_active,
               pr.id AS product_id, pr.name AS product_name, pr.slug,
               COALESCE(SUM(c.status = 'available'), 0) AS available,
               COALESCE(SUM(c.status = 'sold'), 0)      AS sold,
               COALESCE(SUM(c.status = 'invalid'), 0)   AS invalid,
               MAX(c.added_at) AS last_added
        FROM packages pkg
        JOIN products pr ON pr.id = pkg.product_id
        LEFT JOIN code_inventory c ON c.package_id = pkg.id
        WHERE pr.is_active = 1
        GROUP BY pkg.id
        ORDER BY pr.sort_order, pr.name, pkg.sort_order, pkg.price_htg
    ")->fetchAll();
    success('OK', ['packages' => $rows]);
}

/** Codes of one package, newest first. Only the last 4 characters of unsold codes are shown. */
function adminCodes(): void {
    $packageId = (int)($_GET['package_id'] ?? 0);
    if (!$packageId) error('Package obligatwa');
    $stmt = getDB()->prepare("
        SELECT c.id, c.code, c.status, c.added_at, c.sold_at, o.order_number
        FROM code_inventory c
        LEFT JOIN orders o ON o.id = c.order_id
        WHERE c.package_id = ?
        ORDER BY c.id DESC
        LIMIT 200
    ");
    $stmt->execute([$packageId]);
    $codes = array_map(function ($c) {
        $code = (string)$c['code'];
        $c['code_masked'] = strlen($code) > 4 ? str_repeat('•', min(8, strlen($code) - 4)) . substr($code, -4) : $code;
        unset($c['code']);
        return $c;
    }, $stmt->fetchAll());
    success('OK', ['codes' => $codes]);
}

/** Add codes to a package: one per line. Blank lines and duplicates are skipped. */
function adminAddCodes(array $staff): void {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') error('Metòd pa pèmèt', 405);
    $data      = getInput();
    $packageId = (int)($data['package_id'] ?? 0);
    $raw       = (string)($data['codes'] ?? '');
    if (!$packageId) error('Choisis un package');

    $db   = getDB();
    $stmt = $db->prepare("SELECT pkg.id, pkg.label, pr.name FROM packages pkg JOIN products pr ON pr.id = pkg.product_id WHERE pkg.id = ?");
    $stmt->execute([$packageId]);
    $pkg = $stmt->fetch();
    if (!$pkg) error('Package introuvable', 404);

    $lines = preg_split('/\r\n|\r|\n/', $raw) ?: [];
    $codes = [];
    foreach ($lines as $line) {
        $code = trim($line);
        if ($code === '') continue;
        if (strlen($code) > 255) error('Un code est trop long (255 caractères max) : vérifie la liste');
        $codes[$code] = true; // dedupe inside the pasted list
    }
    $codes = array_keys($codes);
    if (!$codes) error('Aucun code à ajouter');
    if (count($codes) > 500) error('500 codes maximum à la fois');

    $exists = $db->prepare("SELECT 1 FROM code_inventory WHERE package_id = ? AND code = ? LIMIT 1");
    $insert = $db->prepare("INSERT INTO code_inventory (package_id, code, status) VALUES (?, ?, 'available')");

    $added = 0;
    $duplicates = [];
    $db->beginTransaction();
    try {
        foreach ($codes as $code) {
            $exists->execute([$packageId, $code]);
            if ($exists->fetchColumn()) {
                $duplicates[] = $code;
                continue;
            }
            $insert->execute([$packageId, $code]);
            $added++;
        }
        $db->commit();
    } catch (Exception $e) {
        $db->rollBack();
        error('Erreur pendant l\'ajout — rien n\'a été ajouté', 500);
    }

    logAction((int)$staff['user_id'], 'codes_added', [
        'package_id' => $packageId,
        'package'    => $pkg['name'] . ' · ' . $pkg['label'],
        'added'      => $added,
        'duplicates' => count($duplicates),
    ]);

    success("{$added} code(s) ajouté(s)", [
        'added'           => $added,
        'duplicates'      => count($duplicates),
        // Only the end of each duplicate, so full codes don't travel back unnecessarily.
        'duplicate_hints' => array_map(fn($c) => '…' . substr($c, -4), array_slice($duplicates, 0, 20)),
    ]);
}

/** Mark an unsold code as invalid (typo, already used…) so it is never delivered. */
function adminInvalidateCode(array $staff): void {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') error('Metòd pa pèmèt', 405);
    $id   = (int)(getInput()['code_id'] ?? 0);
    $stmt = getDB()->prepare("UPDATE code_inventory SET status = 'invalid' WHERE id = ? AND status = 'available'");
    $stmt->execute([$id]);
    if ($stmt->rowCount() !== 1) error('Code introuvable ou déjà vendu');
    logAction((int)$staff['user_id'], 'code_invalidated', ['code_id' => $id]);
    success('Code retiré du stock');
}

// ── PRICES ──
/**
 * Change a package's prices and/or whether it is on sale. Admin only.
 * price_htg is what MonCash charges; price_usd is the dollar price shown on the site (and used
 * for card payments and promo codes). Existing orders keep the price they were created with.
 */
function adminUpdatePackage(array $staff, bool $isAdmin): void {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') error('Metòd pa pèmèt', 405);
    if (!$isAdmin) error('Seul un administrateur peut changer les prix', 403);

    $data      = getInput();
    $packageId = (int)($data['package_id'] ?? 0);
    $priceHtg  = round((float)($data['price_htg'] ?? 0), 2);
    $priceUsd  = round((float)($data['price_usd'] ?? 0), 2);
    $isActive  = !empty($data['is_active']) ? 1 : 0;

    if (!$packageId) error('Package obligatwa');
    if ($priceHtg < 1 || $priceHtg > 1000000) error('Prix en HTG invalide');
    if ($priceUsd < 0.01 || $priceUsd > 10000) error('Prix en USD invalide');

    $db   = getDB();
    $stmt = $db->prepare("SELECT pkg.*, pr.name AS product_name FROM packages pkg JOIN products pr ON pr.id = pkg.product_id WHERE pkg.id = ?");
    $stmt->execute([$packageId]);
    $pkg = $stmt->fetch();
    if (!$pkg) error('Package introuvable', 404);

    $db->prepare("UPDATE packages SET price_htg = ?, price_usd = ?, is_active = ? WHERE id = ?")
       ->execute([$priceHtg, $priceUsd, $isActive, $packageId]);

    logAction((int)$staff['user_id'], 'package_updated', [
        'package_id' => $packageId,
        'package'    => $pkg['product_name'] . ' · ' . $pkg['label'],
        'from'       => ['htg' => (float)$pkg['price_htg'], 'usd' => (float)$pkg['price_usd'], 'active' => (int)$pkg['is_active']],
        'to'         => ['htg' => $priceHtg, 'usd' => $priceUsd, 'active' => $isActive],
    ]);

    success('Package mis à jour', [
        'package_id' => $packageId,
        'price_htg'  => $priceHtg,
        'price_usd'  => $priceUsd,
        'is_active'  => $isActive,
    ]);
}

// ── ACTIVITY ──
function adminLogs(): void {
    $action = trim((string)($_GET['filter'] ?? ''));
    $sql = "
        SELECT l.id, l.action, l.details, l.created_at, u.email
        FROM system_logs l
        LEFT JOIN users u ON u.id = l.user_id
    ";
    $args = [];
    if ($action !== '') {
        $sql .= " WHERE l.action LIKE ?";
        $args[] = '%' . $action . '%';
    }
    $sql .= " ORDER BY l.id DESC LIMIT 150";
    $stmt = getDB()->prepare($sql);
    $stmt->execute($args);
    success('OK', ['logs' => $stmt->fetchAll()]);
}
