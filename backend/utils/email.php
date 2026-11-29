<?php
require_once __DIR__ . '/../config/config.php';

/**
 * Write one line to logs/email.log (blocked from the web by .htaccess) and the PHP error log.
 * The recipient is masked so the log does not hold full addresses.
 */
function emailLog(string $message): void {
    $dir = __DIR__ . '/../logs';
    if (!is_dir($dir)) @mkdir($dir, 0750, true);
    @file_put_contents($dir . '/email.log', '[' . date('Y-m-d H:i:s') . '] ' . $message . "\n", FILE_APPEND | LOCK_EX);
    error_log('[email] ' . $message);
}

function maskEmail(string $email): string {
    [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');
    return substr($local, 0, 2) . '***@' . $domain;
}

/**
 * Send an HTML email. Uses Brevo's HTTPS API when BREVO_API_KEY is set in config.php
 * (port 443, never blocked by the host); otherwise falls back to Brevo SMTP on port 587.
 */
function sendEmail(string $toEmail, string $toName, string $subject, string $htmlBody, string $textBody = ''): bool {
    $ok = (defined('BREVO_API_KEY') && BREVO_API_KEY !== '')
        ? sendEmailViaApi($toEmail, $toName, $subject, $htmlBody, $textBody)
        : sendEmailViaSmtp($toEmail, $toName, $subject, $htmlBody);
    if ($ok) emailLog('sent "' . $subject . '" to ' . maskEmail($toEmail));
    return $ok;
}

function sendEmailViaApi(string $toEmail, string $toName, string $subject, string $htmlBody, string $textBody = ''): bool {
    $payload = [
        'sender'      => ['name' => MAIL_FROM_NAME, 'email' => MAIL_FROM],
        'to'          => [['email' => $toEmail, 'name' => $toName ?: $toEmail]],
        'replyTo'     => ['email' => SUPPORT_EMAIL, 'name' => 'IziTopUp'],
        'subject'     => $subject,
        'htmlContent' => $htmlBody,
    ];
    if ($textBody !== '') $payload['textContent'] = $textBody;
    $ch = curl_init('https://api.brevo.com/v3/smtp/email');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_HTTPHEADER     => [
            'api-key: ' . BREVO_API_KEY,
            'Content-Type: application/json',
            'Accept: application/json',
        ],
        CURLOPT_POSTFIELDS     => json_encode($payload),
    ]);
    $response = curl_exec($ch);
    $code     = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr  = curl_error($ch);
    curl_close($ch);

    if ($response === false) {
        emailLog('Brevo API request failed: ' . $curlErr);
        return false;
    }
    if ($code < 200 || $code >= 300) {
        emailLog("Brevo API rejected email to " . maskEmail($toEmail) . " (HTTP {$code}): " . substr((string)$response, 0, 300));
        return false;
    }
    return true;
}

function sendEmailViaSmtp(string $toEmail, string $toName, string $subject, string $htmlBody): bool {
    $host     = defined('SMTP_HOST') ? SMTP_HOST : 'smtp-relay.brevo.com';
    $port     = defined('SMTP_PORT') ? SMTP_PORT : 587;
    $user     = defined('SMTP_USER') ? SMTP_USER : '';
    $pass     = defined('SMTP_PASS') ? SMTP_PASS : '';
    $from     = MAIL_FROM;
    $fromName = MAIL_FROM_NAME;

    if ($user === '' || $pass === '') {
        emailLog("SMTP: SMTP_USER / SMTP_PASS missing in config.php — email to " . maskEmail($toEmail) . " not sent");
        return false;
    }

    $socket = @fsockopen($host, $port, $errno, $errstr, 15);
    if (!$socket) {
        emailLog("SMTP: cannot connect to {$host}:{$port} — {$errno} {$errstr}");
        return false;
    }
    stream_set_timeout($socket, 15);

    // Read a full (possibly multi-line) SMTP reply and return it.
    $read = function () use ($socket): string {
        $reply = '';
        while (($line = fgets($socket, 515)) !== false) {
            $reply .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') break;
        }
        return $reply;
    };
    // Send a command and require the reply to start with $expect.
    $cmd = function (string $command, string $expect, string $step) use ($socket, $read): bool {
        if ($command !== '') fwrite($socket, $command . "\r\n");
        $reply = $read();
        if (strpos($reply, $expect) !== 0) {
            emailLog("SMTP: failed at {$step}: " . trim($reply));
            return false;
        }
        return true;
    };

    $ok = $cmd('', '220', 'greeting')
        && $cmd('EHLO izitopups.com', '250', 'EHLO')
        && $cmd('STARTTLS', '220', 'STARTTLS');

    if ($ok && !stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
        emailLog('SMTP: TLS negotiation failed');
        $ok = false;
    }

    $ok = $ok
        && $cmd('EHLO izitopups.com', '250', 'EHLO after TLS')
        && $cmd('AUTH LOGIN', '334', 'AUTH LOGIN')
        && $cmd(base64_encode($user), '334', 'AUTH username')
        && $cmd(base64_encode($pass), '235', 'AUTH password')
        && $cmd("MAIL FROM:<{$from}>", '250', 'MAIL FROM')
        && $cmd("RCPT TO:<{$toEmail}>", '250', 'RCPT TO')
        && $cmd('DATA', '354', 'DATA');

    if ($ok) {
        $msg  = "From: =?UTF-8?B?" . base64_encode($fromName) . "?= <{$from}>\r\n";
        $msg .= "To: =?UTF-8?B?" . base64_encode($toName) . "?= <{$toEmail}>\r\n";
        $msg .= "Subject: =?UTF-8?B?" . base64_encode($subject) . "?=\r\n";
        $msg .= "Date: " . date('r') . "\r\n";
        $msg .= "MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n";
        $msg .= "Content-Transfer-Encoding: base64\r\n\r\n";
        $msg .= chunk_split(base64_encode($htmlBody));
        $ok = $cmd($msg . "\r\n.", '250', 'message body');
    }

    fwrite($socket, "QUIT\r\n");
    fclose($socket);
    return $ok;
}

// ── BRANDED TEMPLATES ──
// Colors match the website (src/styles.css): primary #673CE8, soft #EFEEFF, text #111115.
// Support details match src/lib/contact.ts on the frontend.
// Every email exists in French ('fr') and Kreyòl ('ht'); the player's site language picks one.
const SUPPORT_WHATSAPP_DISPLAY = '+509 34 72 9472';
const SUPPORT_WHATSAPP_URL     = 'https://wa.me/50934729472';
const SUPPORT_EMAIL            = 'hello@izitopups.com';

/** Escape a value for HTML output (names and codes come from users/the database). */
function e($value): string {
    return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
}

/** Pick the French or Kreyòl version of a text. */
function tr(string $lang, string $fr, string $ht): string {
    return $lang === 'ht' ? $ht : $fr;
}

function emailButton(string $href, string $label): string {
    return "<table role='presentation' cellpadding='0' cellspacing='0' border='0' style='margin:8px auto 0'><tr>
      <td bgcolor='#673CE8' style='border-radius:14px;background:#673CE8'>
        <a href='" . e($href) . "' style='display:inline-block;padding:14px 28px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:14px'>" . e($label) . "</a>
      </td></tr></table>";
}

/**
 * Wrap a body in the branded layout. Everything sits on white: the page, the card and the logo
 * (which has its own white background baked in, so no dark mode can show through behind it).
 * The color-scheme tags ask mail apps not to switch the email to dark mode.
 */
function emailTemplate(string $body, string $preheader = '', string $lang = 'fr'): string {
    $year = date('Y');
    $app  = e(APP_URL);
    $wa   = e(SUPPORT_WHATSAPP_URL);
    $waD  = e(SUPPORT_WHATSAPP_DISPLAY);
    $mail = e(SUPPORT_EMAIL);
    $pre  = e($preheader);
    $help = e(tr($lang, 'Besoin d\'aide ?', 'Bezwen èd?'));
    $tag  = e(tr($lang, 'Recharge tes jeux en Haïti', 'Rechaje jwèt ou ann Ayiti'));
    $html = $lang === 'ht' ? 'ht' : 'fr';
    return "<!DOCTYPE html><html lang='{$html}'><head><meta charset='UTF-8'>
<meta name='viewport' content='width=device-width,initial-scale=1'>
<meta name='color-scheme' content='light only'><meta name='supported-color-schemes' content='light only'>
<title>IziTopUp</title>
<style>
  :root { color-scheme: light only; supported-color-schemes: light only; }
  body, .bg { background:#ffffff !important; }
  @media (prefers-color-scheme: dark) {
    body, .bg, .card { background:#ffffff !important; }
    .text { color:#111115 !important; }
    .muted { color:#686870 !important; }
  }
</style></head>
<body class='bg' bgcolor='#ffffff' style='margin:0;padding:0;background:#ffffff;-webkit-text-size-adjust:100%'>
  <div style='display:none;max-height:0;overflow:hidden;opacity:0'>{$pre}</div>
  <table role='presentation' class='bg' width='100%' cellpadding='0' cellspacing='0' border='0' bgcolor='#ffffff' style='background:#ffffff'><tr><td align='center' style='padding:24px 12px'>
    <table role='presentation' width='100%' cellpadding='0' cellspacing='0' border='0' style='max-width:560px'>
      <tr><td bgcolor='#ffffff' style='padding:0 0 12px;background:#ffffff' align='left'>
        <a href='{$app}' style='text-decoration:none'><img src='{$app}/IziTopUp-logo-email.png' alt='IziTopUp' width='86' height='72' style='display:block;width:86px;height:72px;border:0;background:#ffffff'></a>
      </td></tr>
      <tr><td class='card' bgcolor='#ffffff' style='background:#ffffff;border:1px solid #E9E9EE;border-top:6px solid #673CE8;border-radius:24px;padding:32px 28px;font-family:Arial,Helvetica,sans-serif;color:#111115'>
        {$body}
      </td></tr>
      <tr><td class='muted' style='padding:24px 8px 8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#686870' align='center'>
        <strong class='text' style='color:#111115'>{$help}</strong><br>
        WhatsApp: <a href='{$wa}' style='color:#673CE8;text-decoration:none;font-weight:700'>{$waD}</a>
        &nbsp;·&nbsp; Email: <a href='mailto:{$mail}' style='color:#673CE8;text-decoration:none;font-weight:700'>{$mail}</a>
      </td></tr>
      <tr><td style='padding:4px 8px 16px;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#9A9AA3' align='center'>
        © {$year} IziTopUp · <a href='{$app}' style='color:#9A9AA3'>izitopups.com</a> · {$tag}
      </td></tr>
    </table>
  </td></tr></table>
</body></html>";
}

/** Plain-text version sent alongside the HTML (helps deliverability and simple mail apps). */
function emailText(array $lines, string $lang): string {
    $lines[] = '';
    $lines[] = tr($lang, 'Besoin d\'aide ?', 'Bezwen èd?') . ' WhatsApp ' . SUPPORT_WHATSAPP_DISPLAY . ' · ' . SUPPORT_EMAIL;
    $lines[] = 'IziTopUp · ' . APP_URL;
    return implode("\n", $lines);
}

function emailHeading(string $text): string {
    return "<h1 class='text' style='margin:0 0 12px;font-size:24px;line-height:30px;font-weight:800;color:#111115'>" . $text . "</h1>";
}

function emailParagraph(string $text): string {
    return "<p class='muted' style='margin:0 0 20px;font-size:15px;line-height:24px;color:#686870'>" . $text . "</p>";
}

function emailDetails(array $rows): string {
    $html = "<table role='presentation' width='100%' cellpadding='0' cellspacing='0' border='0' bgcolor='#F4F4F7' style='background:#F4F4F7;border-radius:16px;margin:0 0 20px'>";
    foreach ($rows as $label => $value) {
        $html .= "<tr><td class='muted' style='padding:10px 16px;font-size:13px;color:#686870'>" . e($label) . "</td>
                  <td class='text' style='padding:10px 16px;font-size:13px;font-weight:700;color:#111115' align='right'>" . e($value) . "</td></tr>";
    }
    return $html . "</table>";
}

function emailWelcome(string $email, string $name, string $lang = 'fr'): void {
    $body = emailHeading(e(tr($lang, "Bienvenue, {$name} !", "Byenvini, {$name}!")))
        . emailParagraph(e(tr($lang,
            'Ton compte IziTopUp est prêt. Recharge Free Fire, PUBG Mobile, Mobile Legends et plus — paie avec MonCash et reçois ton code en quelques secondes.',
            'Kont IziTopUp ou pare. Rechaje Free Fire, PUBG Mobile, Mobile Legends ak plis ankò — peye ak MonCash epi resevwa kòd ou nan kèk segonn.')))
        . emailParagraph(e(tr($lang,
            'Chaque achat te rapporte des points à convertir en crédit. Invite tes amis avec ton code de parrainage pour en gagner plus.',
            'Chak acha fè w genyen pwen ou ka konvèti an kredi. Envite zanmi w ak kòd referans ou pou w genyen plis.')))
        . emailButton(APP_URL . '/boutique', tr($lang, 'Commencer à recharger', 'Kòmanse rechaje'));
    $text = emailText([
        tr($lang, "Bienvenue, {$name} !", "Byenvini, {$name}!"),
        tr($lang, 'Ton compte IziTopUp est prêt.', 'Kont IziTopUp ou pare.'),
        tr($lang, 'Boutique : ', 'Boutik : ') . APP_URL . '/boutique',
    ], $lang);
    sendEmail($email, $name, tr($lang, 'Bienvenue sur IziTopUp', 'Byenvini sou IziTopUp'),
        emailTemplate($body, tr($lang, 'Ton compte est prêt.', 'Kont ou pare.'), $lang), $text);
}

function emailOrderConfirm(string $email, string $name, array $order, string $lang = 'fr'): void {
    $product = trim($order['product_name'] . ' · ' . ($order['package_label'] ?? ''), ' ·');
    $total   = '$' . $order['price_usd'] . ' · ' . $order['price_htg'] . ' HTG';
    $body = emailHeading(e(tr($lang, 'Commande confirmée', 'Kòmand ou konfime')))
        . emailParagraph(e(tr($lang, "Merci {$name} ! Nous avons bien reçu ta commande.", "Mèsi {$name}! Nou resevwa kòmand ou.")))
        . emailDetails([
            tr($lang, 'Commande', 'Kòmand') => $order['order_number'],
            tr($lang, 'Produit', 'Pwodwi') => $product,
            'Total' => $total,
        ]);
    $text = emailText([
        tr($lang, 'Commande confirmée', 'Kòmand ou konfime'),
        tr($lang, 'Commande', 'Kòmand') . ': ' . $order['order_number'],
        tr($lang, 'Produit', 'Pwodwi') . ': ' . $product,
        'Total: ' . $total,
    ], $lang);
    sendEmail($email, $name, tr($lang, "Commande {$order['order_number']} confirmée", "Kòmand {$order['order_number']} konfime"),
        emailTemplate($body, tr($lang, 'Nous avons reçu ta commande.', 'Nou resevwa kòmand ou.'), $lang), $text);
}

function emailCodeDelivery(string $email, string $name, array $order, string $code, string $lang = 'fr'): void {
    $orderUrl = APP_URL . '/commande/' . (int)$order['id'];
    $product  = trim($order['product_name'] . ' · ' . ($order['package_label'] ?? ''), ' ·');
    $body = emailHeading(e(tr($lang, 'Ton code est prêt', 'Kòd ou a pare')))
        . emailParagraph(e(tr($lang,
            "Bonjour {$name}, voici ton code {$order['product_name']}. Copie-le et utilise-le dans le jeu.",
            "Bonjou {$name}, men kòd {$order['product_name']} ou a. Kopye l epi itilize l nan jwèt la.")))
        . "<table role='presentation' width='100%' cellpadding='0' cellspacing='0' border='0' bgcolor='#EFEEFF' style='background:#EFEEFF;border-radius:16px;margin:0 0 20px'><tr><td align='center' style='padding:22px 16px'>
             <div style='font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#4C28B2'>" . e(tr($lang, 'Ton code', 'Kòd ou')) . "</div>
             <div class='text' style='margin-top:8px;font-family:Consolas,Menlo,monospace;font-size:22px;line-height:30px;font-weight:700;color:#111115;word-break:break-all'>" . e($code) . "</div>
           </td></tr></table>"
        . emailDetails([
            tr($lang, 'Commande', 'Kòmand') => $order['order_number'],
            tr($lang, 'Produit', 'Pwodwi') => $product,
        ])
        . emailParagraph(e(tr($lang,
            'Tu ne sais pas comment utiliser ton code ? Les étapes pour ton jeu sont sur la page de ta commande.',
            'Ou pa konn kijan pou itilize kòd la? Etap yo pou jwèt ou a sou paj kòmand ou.')))
        . emailButton($orderUrl, tr($lang, 'Voir comment utiliser mon code', 'Wè kijan pou itilize kòd la'));
    $text = emailText([
        tr($lang, 'Ton code est prêt', 'Kòd ou a pare'),
        tr($lang, 'Code', 'Kòd') . ': ' . $code,
        tr($lang, 'Commande', 'Kòmand') . ': ' . $order['order_number'] . ' · ' . $product,
        tr($lang, 'Comment l\'utiliser : ', 'Kijan pou itilize l : ') . $orderUrl,
    ], $lang);
    sendEmail($email, $name, tr($lang, "Ton code {$order['product_name']} — commande {$order['order_number']}", "Kòd {$order['product_name']} ou a — kòmand {$order['order_number']}"),
        emailTemplate($body, tr($lang, 'Ton code est prêt à être utilisé.', 'Kòd ou a pare pou itilize.'), $lang), $text);
}

function emailPasswordReset(string $email, string $name, string $resetLink, string $lang = 'fr'): void {
    $body = emailHeading(e(tr($lang, 'Change ton mot de passe', 'Chanje modpas ou')))
        . emailParagraph(e(tr($lang,
            "Bonjour {$name}, nous avons reçu une demande pour changer le mot de passe de ton compte IziTopUp. Clique sur le bouton pour en créer un nouveau.",
            "Bonjou {$name}, nou resevwa yon demann pou chanje modpas kont IziTopUp ou. Klike bouton an pou kreye yon nouvo modpas.")))
        . emailButton($resetLink, tr($lang, 'Changer mon mot de passe', 'Chanje modpas mwen'))
        . "<p class='muted' style='margin:20px 0 0;font-size:13px;line-height:20px;color:#9A9AA3'>" . e(tr($lang,
            'Ce lien expire dans 30 minutes. Si tu n\'as rien demandé, ignore cet email.',
            'Lyen sa a ekspire nan 30 minit. Si se pa ou ki mande sa, ou pa bezwen fè anyen.')) . "</p>";
    $text = emailText([
        tr($lang, 'Change ton mot de passe', 'Chanje modpas ou'),
        $resetLink,
        tr($lang, 'Ce lien expire dans 30 minutes.', 'Lyen sa a ekspire nan 30 minit.'),
    ], $lang);
    sendEmail($email, $name, tr($lang, 'Change ton mot de passe IziTopUp', 'Chanje modpas IziTopUp ou'),
        emailTemplate($body, tr($lang, 'Lien valable 30 minutes.', 'Lyen valab 30 minit.'), $lang), $text);
}
