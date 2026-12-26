<?php
define('DATA_DIR', __DIR__ . '/data');
define('ROOMS_INDEX', DATA_DIR . '/rooms.json');
define('USERS_FILE', DATA_DIR . '/users.json');
define('ADMIN_PASSWORD', 'admin123'); // ← ПОМЕНЯЙТЕ НА СВОЙ ПАРОЛЬ!

if (!is_dir(DATA_DIR)) @mkdir(DATA_DIR, 0775, true);

$ht = DATA_DIR . '/.htaccess';
if (!file_exists($ht)) @file_put_contents($ht, "Require all denied\n");

function json_response($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json(string $file, $fallback = null) {
    if (!file_exists($file)) return $fallback;
    $raw = @file_get_contents($file);
    if ($raw === false || $raw === '') return $fallback;
    $d = json_decode($raw, true);
    return $d === null ? $fallback : $d;
}

function write_json(string $file, $data): bool {
    $tmp = $file . '.tmp';
    $ok = @file_put_contents($tmp, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), LOCK_EX);
    if ($ok === false) return false;
    return @rename($tmp, $file);
}

function sanitize_room_id(string $id): string {
    $id = preg_replace('/[^a-zA-Z0-9_\-]/', '', $id);
    return $id === '' ? 'default' : $id;
}

function room_file(string $id): string { return DATA_DIR . '/room-' . sanitize_room_id($id) . '.json'; }
function journal_file(string $id): string { return DATA_DIR . '/journal-' . sanitize_room_id($id) . '.json'; }