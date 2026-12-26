<?php
/**
 * GridBuilder API
 * Серверная часть для работы с пользователями, схемами и журналом
 */
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

define('DATA_DIR', __DIR__ . '/data');
define('USERS_FILE', DATA_DIR . '/users.json');
define('ROOMS_DIR', DATA_DIR . '/rooms');
define('JOURNAL_DIR', DATA_DIR . '/journal');

if (!is_dir(DATA_DIR)) mkdir(DATA_DIR, 0755, true);
if (!is_dir(ROOMS_DIR)) mkdir(ROOMS_DIR, 0755, true);
if (!is_dir(JOURNAL_DIR)) mkdir(JOURNAL_DIR, 0755, true);

function initUsers() {
    if (!file_exists(USERS_FILE)) {
        $defaultUsers = [
            [
                'id' => 'admin',
                'username' => 'admin',
                'password' => password_hash('admin123', PASSWORD_DEFAULT),
                'role' => 'admin',
                'permissions' => ['canEdit','canSwitch','canNR','canFaultTP','canGroundTP','canNote','canSubName','canSurge','canWork','canFaultLine','canGroundLine','canView'],
                'createdAt' => date('c')
            ]
        ];
        file_put_contents(USERS_FILE, json_encode($defaultUsers, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
    }
}
initUsers();

function getUsers() { if (!file_exists(USERS_FILE)) return []; return json_decode(file_get_contents(USERS_FILE), true) ?: []; }
function saveUsers($users) { file_put_contents(USERS_FILE, json_encode($users, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)); }
function findUser($field, $value) { $users = getUsers(); foreach ($users as $u) { if (isset($u[$field]) && $u[$field] === $value) return $u; } return null; }
function generateId() { return 'user_' . substr(md5(uniqid(mt_rand(), true)), 0, 10); }
function getRoomFile($roomId) { return ROOMS_DIR . '/' . preg_replace('/[^a-zA-Z0-9_-]/', '', $roomId) . '.json'; }
function getJournalFile($roomId) { return JOURNAL_DIR . '/' . preg_replace('/[^a-zA-Z0-9_-]/', '', $roomId) . '.json'; }
function sanitizeId($id) { return preg_replace('/[^a-zA-Z0-9_-]/', '', $id); }

$action = $_GET['action'] ?? '';

switch ($action) {
    case 'login':
        $data = json_decode(file_get_contents('php://input'), true);
        $username = trim($data['username'] ?? '');
        $password = $data['password'] ?? '';
        if (!$username || !$password) { echo json_encode(['ok' => false, 'error' => 'Введите имя и пароль']); exit; }
        $user = findUser('username', $username);
        if (!$user) { echo json_encode(['ok' => false, 'error' => 'Пользователь не найден']); exit; }
        $valid = false;
        if (password_verify($password, $user['password'])) { $valid = true; }
        elseif ($user['password'] === $password) {
            $users = getUsers();
            foreach ($users as &$u) { if ($u['id'] === $user['id']) { $u['password'] = password_hash($password, PASSWORD_DEFAULT); } }
            saveUsers($users);
            $valid = true;
        }
        if (!$valid) { echo json_encode(['ok' => false, 'error' => 'Неверный пароль']); exit; }
        echo json_encode(['ok' => true, 'user' => ['id' => $user['id'], 'username' => $user['username'], 'role' => $user['role'], 'permissions' => $user['permissions'] ?? []]]);
        break;

    case 'auth':
        $data = json_decode(file_get_contents('php://input'), true);
        $password = $data['password'] ?? '';
        $admin = findUser('id', 'admin');
        if (!$admin) { echo json_encode(['ok' => false, 'error' => 'Админ не найден']); exit; }
        $valid = password_verify($password, $admin['password']) || $admin['password'] === $password;
        if (!$valid) { echo json_encode(['ok' => false, 'error' => 'Неверный пароль']); exit; }
        echo json_encode(['ok' => true]);
        break;

    case 'users_list':
        $users = getUsers();
        $publicUsers = array_map(function($u) { return ['id' => $u['id'], 'username' => $u['username'], 'role' => $u['role'], 'permissions' => $u['permissions'] ?? []]; }, $users);
        echo json_encode(['ok' => true, 'users' => $publicUsers]);
        break;

    case 'users_create':
        $data = json_decode(file_get_contents('php://input'), true);
        $username = trim($data['username'] ?? '');
        $password = $data['password'] ?? '';
        $role = $data['role'] ?? 'viewer';
        if (!$username || !$password) { echo json_encode(['ok' => false, 'error' => 'Заполните все поля']); exit; }
        if (!in_array($role, ['viewer', 'dispatcher', 'admin'])) $role = 'viewer';
        if (findUser('username', $username)) { echo json_encode(['ok' => false, 'error' => 'Пользователь уже существует']); exit; }
        $users = getUsers();
        $newUser = ['id' => generateId(), 'username' => $username, 'password' => password_hash($password, PASSWORD_DEFAULT), 'role' => $role, 'permissions' => ['canView'], 'createdAt' => date('c')];
        $users[] = $newUser;
        saveUsers($users);
        echo json_encode(['ok' => true, 'user' => ['id' => $newUser['id'], 'username' => $newUser['username'], 'role' => $newUser['role']]]);
        break;

    case 'users_update':
        $data = json_decode(file_get_contents('php://input'), true);
        $id = $data['id'] ?? '';
        $role = $data['role'] ?? '';
        if (!$id || !in_array($role, ['viewer', 'dispatcher', 'admin'])) { echo json_encode(['ok' => false, 'error' => 'Неверные данные']); exit; }
        if ($id === 'admin') { echo json_encode(['ok' => false, 'error' => 'Нельзя изменить роль администратора']); exit; }
        $users = getUsers();
        $updated = false;
        foreach ($users as &$u) { if ($u['id'] === $id) { $u['role'] = $role; $updated = true; break; } }
        if ($updated) { saveUsers($users); echo json_encode(['ok' => true]); } else { echo json_encode(['ok' => false, 'error' => 'Пользователь не найден']); }
        break;

    case 'user_role_permissions':
        // Смена роли + выдача прав по умолчанию для новой роли (исправление бага с диспетчерами/наблюдателями)
        $data = json_decode(file_get_contents('php://input'), true);
        $id = $data['id'] ?? '';
        $role = $data['role'] ?? '';
        $permissions = $data['permissions'] ?? [];
        if (!$id || !in_array($role, ['viewer', 'dispatcher', 'admin'])) { echo json_encode(['ok' => false, 'error' => 'Неверные данные']); exit; }
        if ($id === 'admin') { echo json_encode(['ok' => false, 'error' => 'Нельзя изменить роль администратора']); exit; }
        $allowedPerms = ['canEdit','canSwitch','canNR','canFaultTP','canGroundTP','canNote','canSubName','canSurge','canWork','canFaultLine','canGroundLine','canView'];
        $permissions = array_values(array_filter((array)$permissions, function($p) use ($allowedPerms) { return in_array($p, $allowedPerms); }));
        if (!$permissions) { $permissions = ['canView']; }
        $users = getUsers();
        $updated = false;
        foreach ($users as &$u) { if ($u['id'] === $id) { $u['role'] = $role; $u['permissions'] = $permissions; $updated = true; break; } }
        if ($updated) { saveUsers($users); echo json_encode(['ok' => true, 'role' => $role, 'permissions' => $permissions]); }
        else { echo json_encode(['ok' => false, 'error' => 'Пользователь не найден']); }
        break;

    case 'users_delete':
        $data = json_decode(file_get_contents('php://input'), true);
        $id = $data['id'] ?? '';
        if (!$id || $id === 'admin') { echo json_encode(['ok' => false, 'error' => 'Нельзя удалить администратора']); exit; }
        $users = getUsers();
        $users = array_filter($users, function($u) use ($id) { return $u['id'] !== $id; });
        saveUsers(array_values($users));
        echo json_encode(['ok' => true]);
        break;

    case 'user_permissions':
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            $data = json_decode(file_get_contents('php://input'), true);
            $id = $data['id'] ?? '';
            $permissions = $data['permissions'] ?? [];
            if (!$id) { echo json_encode(['ok' => false, 'error' => 'Не указан ID пользователя']); exit; }
            $allowedPerms = ['canEdit','canSwitch','canNR','canFaultTP','canGroundTP','canNote','canSubName','canSurge','canWork','canFaultLine','canGroundLine','canView'];
            $permissions = array_values(array_filter($permissions, function($p) use ($allowedPerms) { return in_array($p, $allowedPerms); }));
            $users = getUsers();
            $updated = false;
            foreach ($users as &$u) { if ($u['id'] === $id) { $u['permissions'] = $permissions; $updated = true; break; } }
            if ($updated) { saveUsers($users); echo json_encode(['ok' => true]); } else { echo json_encode(['ok' => false, 'error' => 'Пользователь не найден']); }
        } else {
            $id = $_GET['id'] ?? '';
            if (!$id) { echo json_encode(['ok' => false, 'error' => 'Не указан ID']); exit; }
            $user = findUser('id', $id);
            if (!$user) { echo json_encode(['ok' => false, 'error' => 'Пользователь не найден']); exit; }
            echo json_encode(['ok' => true, 'permissions' => $user['permissions'] ?? []]);
        }
        break;

    case 'rooms':
        $rooms = [];
        if (is_dir(ROOMS_DIR)) {
            foreach (scandir(ROOMS_DIR) as $file) {
                if (pathinfo($file, PATHINFO_EXTENSION) === 'json') {
                    $roomId = pathinfo($file, PATHINFO_FILENAME);
                    $roomFile = getRoomFile($roomId);
                    $roomData = json_decode(file_get_contents($roomFile), true);
                    $rooms[] = ['id' => $roomId, 'name' => $roomData['name'] ?? $roomId, 'updatedAt' => $roomData['updatedAt'] ?? filemtime($roomFile)];
                }
            }
        }
        usort($rooms, function($a, $b) { return $b['updatedAt'] <=> $a['updatedAt']; });
        if (empty($rooms)) {
            $defaultRoom = ['id' => 'default', 'name' => 'Основная схема', 'state' => ['version' => 21, 'nodes' => [], 'links' => [], 'texts' => [], 'works' => [], 'notes' => [], 'nextId' => 1, 'switchOffTimes' => [], 'switchTrackEnabled' => []], 'updatedAt' => time()];
            file_put_contents(getRoomFile('default'), json_encode($defaultRoom, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
            $rooms[] = ['id' => 'default', 'name' => 'Основная схема', 'updatedAt' => time()];
        }
        echo json_encode(['ok' => true, 'rooms' => $rooms]);
        break;

    case 'room_create':
        $data = json_decode(file_get_contents('php://input'), true);
        $name = trim($data['name'] ?? '');
        if (!$name) { echo json_encode(['ok' => false, 'error' => 'Введите название']); exit; }
        $roomId = sanitizeId(strtolower($name)) . '_' . substr(md5(uniqid()), 0, 6);
        $roomData = ['id' => $roomId, 'name' => $name, 'state' => ['version' => 21, 'nodes' => [], 'links' => [], 'texts' => [], 'works' => [], 'notes' => [], 'nextId' => 1, 'switchOffTimes' => [], 'switchTrackEnabled' => []], 'createdAt' => date('c'), 'updatedAt' => time()];
        file_put_contents(getRoomFile($roomId), json_encode($roomData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        echo json_encode(['ok' => true, 'room' => ['id' => $roomId, 'name' => $name]]);
        break;

    case 'room_rename':
        $data = json_decode(file_get_contents('php://input'), true);
        $id = sanitizeId($data['id'] ?? '');
        $name = trim($data['name'] ?? '');
        if (!$id || !$name) { echo json_encode(['ok' => false, 'error' => 'Неверные данные']); exit; }
        $roomFile = getRoomFile($id);
        if (!file_exists($roomFile)) { echo json_encode(['ok' => false, 'error' => 'Комната не найдена']); exit; }
        $roomData = json_decode(file_get_contents($roomFile), true);
        $roomData['name'] = $name;
        $roomData['updatedAt'] = time();
        file_put_contents($roomFile, json_encode($roomData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        echo json_encode(['ok' => true]);
        break;

    case 'room_delete':
        $data = json_decode(file_get_contents('php://input'), true);
        $id = sanitizeId($data['id'] ?? '');
        if (!$id) { echo json_encode(['ok' => false, 'error' => 'Не указан ID']); exit; }
        $roomFile = getRoomFile($id);
        $journalFile = getJournalFile($id);
        if (file_exists($roomFile)) unlink($roomFile);
        if (file_exists($journalFile)) unlink($journalFile);
        echo json_encode(['ok' => true]);
        break;

    case 'save':
        $data = json_decode(file_get_contents('php://input'), true);
        $roomId = sanitizeId($data['room'] ?? 'default');
        $state = $data['state'] ?? null;
        if (!$state) { echo json_encode(['ok' => false, 'error' => 'Нет данных для сохранения']); exit; }
        $roomFile = getRoomFile($roomId);
        $existingData = file_exists($roomFile) ? json_decode(file_get_contents($roomFile), true) : null;
        $roomData = ['id' => $roomId, 'name' => $existingData['name'] ?? $roomId, 'state' => $state, 'updatedAt' => time(), 'createdAt' => $existingData['createdAt'] ?? date('c')];
        file_put_contents($roomFile, json_encode($roomData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        echo json_encode(['ok' => true]);
        break;

    case 'load':
        $roomId = sanitizeId($_GET['room'] ?? 'default');
        $roomFile = getRoomFile($roomId);
        if (!file_exists($roomFile)) {
            $roomData = ['id' => $roomId, 'name' => $roomId, 'state' => ['version' => 21, 'nodes' => [], 'links' => [], 'texts' => [], 'works' => [], 'notes' => [], 'nextId' => 1, 'switchOffTimes' => [], 'switchTrackEnabled' => []], 'createdAt' => date('c'), 'updatedAt' => time()];
            file_put_contents($roomFile, json_encode($roomData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        }
        $roomData = json_decode(file_get_contents($roomFile), true);
        echo json_encode(['ok' => true, 'state' => $roomData['state'] ?? null, 'name' => $roomData['name'] ?? $roomId]);
        break;

    case 'journal':
        $roomId = sanitizeId($_GET['room'] ?? 'default');
        $journalFile = getJournalFile($roomId);
        if (!file_exists($journalFile)) { echo json_encode(['ok' => true, 'journal' => []]); exit; }
        $journal = json_decode(file_get_contents($journalFile), true) ?: [];
        $journal = array_slice($journal, -500);
        echo json_encode(['ok' => true, 'journal' => $journal]);
        break;

    case 'journal_append':
        $data = json_decode(file_get_contents('php://input'), true);
        $roomId = sanitizeId($data['room'] ?? 'default');
        $entry = $data['entry'] ?? null;
        if (!$entry) { echo json_encode(['ok' => false, 'error' => 'Нет записи']); exit; }
        $journalFile = getJournalFile($roomId);
        $journal = file_exists($journalFile) ? json_decode(file_get_contents($journalFile), true) : [];
        $entry['ts'] = date('d.m.Y H:i:s');
        $journal[] = $entry;
        if (count($journal) > 1000) $journal = array_slice($journal, -1000);
        file_put_contents($journalFile, json_encode($journal, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        echo json_encode(['ok' => true]);
        break;

    default:
        echo json_encode(['ok' => false, 'error' => 'Неизвестное действие: ' . $action]);
        break;
}