<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . "/config.php";
require_once __DIR__ . "/vendor/autoload.php";

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

// Verify Token
$allHeaders = getallheaders();
$authHeader = $allHeaders['Authorization'] ?? $allHeaders['authorization'] ?? '';
$token = "";

if (preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
    $token = $matches[1];
}

if (!$token) {
    http_response_code(401);
    echo json_encode(["success" => false, "error" => "Unauthorized"]);
    exit;
}

try {
    $decoded = JWT::decode($token, new Key($jwt_secret, $jwt_algorithm));
    if (strcasecmp($decoded->role, "Super Admin") !== 0 && strcasecmp($decoded->role, "Admin") !== 0) {
        http_response_code(403);
        echo json_encode(["success" => false, "error" => "Access denied. System Admin only."]);
        exit;
    }
} catch (Exception $e) {
    http_response_code(401);
    echo json_encode(["success" => false, "error" => "Invalid token"]);
    exit;
}

// 1. Fetch Managed Users (Role 'User' from users table)
$admins = [];
$is_super_admin = isset($decoded->role_level) && $decoded->role_level === 0;
$logged_admin_guid = $decoded->admin_guid ?? $decoded->user_guid;

if ($is_super_admin) {
    // Super Admin sees ALL regular users (Level 2)
    $stmt = $conn->prepare("
        SELECT 
            u.user_guid as id,
            u.name,
            u.email,
            r.role_name as role,
            u.status,
            u.is_active,
            u.last_login as lastLogin,
            0 as isDeleted,
            NULL as deleted_at,
            u.created_at as createdDate
        FROM users u
        LEFT JOIN roles r ON u.role_guid = r.role_guid
        WHERE LOWER(r.role_name) = 'user'
    ");
} else {
    // Admin only sees regular users (Role 'User') they created
    $stmt = $conn->prepare("
        SELECT 
            u.user_guid as id,
            u.name,
            u.email,
            r.role_name as role,
            u.status,
            u.is_active,
            u.last_login as lastLogin,
            0 as isDeleted,
            NULL as deleted_at,
            u.created_at as createdDate
        FROM users u
        LEFT JOIN roles r ON u.role_guid = r.role_guid
        WHERE LOWER(r.role_name) = 'user' AND u.admin_guid = ?
    ");
    $stmt->bind_param("s", $logged_admin_guid);
}

$stmt->execute();
$res = $stmt->get_result();
while ($row = $res->fetch_assoc()) {
    $row['isDeleted'] = (bool) $row['isDeleted'];
    $admins[] = $row;
}

// 2. Fetch Activities (Filtered by managed users/admins)
$activities = [];
if ($is_super_admin) {
    // Super Admin sees ALL regular user activities
    $act_sql = "
        SELECT l.id, l.user_guid, l.action, l.module, l.created_at as raw_time
        FROM activity_log l
        JOIN users u ON l.user_guid = u.user_guid COLLATE utf8mb4_general_ci
        LEFT JOIN roles r ON u.role_guid = r.role_guid
        WHERE LOWER(r.role_name) = 'user'
        ORDER BY l.created_at DESC LIMIT 5
    ";
} else {
    // Admin sees only their managed users' activities + their own
    $act_sql = "
        SELECT l.id, l.user_guid, l.action, l.module, l.created_at as raw_time
        FROM activity_log l
        LEFT JOIN users u ON l.user_guid = u.user_guid COLLATE utf8mb4_general_ci
        WHERE u.admin_guid = '$logged_admin_guid' OR l.user_guid = '$logged_admin_guid'
        ORDER BY l.created_at DESC LIMIT 5
    ";
}
$res_act = $conn->query($act_sql);
while ($row = $res_act->fetch_assoc()) {
    // Resolve Name Manually
    $name = "System";
    $guid = $row['user_guid'];

    // Check Users
    $u_stmt = $conn->prepare("SELECT name FROM users WHERE user_guid = ?");
    $u_stmt->bind_param("s", $guid);
    $u_stmt->execute();
    $u_res = $u_stmt->get_result();
    if ($u_row = $u_res->fetch_assoc()) {
        $name = $u_row['name'];
    } else {
        // Check Super Admin
        $sa_stmt = $conn->prepare("SELECT full_name FROM super_admin WHERE super_admin_guid = ? LIMIT 1");
        $sa_stmt->bind_param("s", $guid);
        $sa_stmt->execute();
        $sa_res = $sa_stmt->get_result();
        if ($sa_row = $sa_res->fetch_assoc()) {
            $name = $sa_row['full_name'];
        }
    }

    $row['adminName'] = $name;
    $row['action'] = $row['action'] . " (" . $row['module'] . ")";

    $time = strtotime($row['raw_time']);
    $diff = time() - $time;
    if ($diff < 60)
        $row['time'] = "Just now";
    elseif ($diff < 3600)
        $row['time'] = floor($diff / 60) . " mins ago";
    elseif ($diff < 86400)
        $row['time'] = floor($diff / 3600) . " hours ago";
    else
        $row['time'] = date("Y-m-d", $time);
    $activities[] = $row;
}

// 3. System Summary (Dynamic & Filtered)
if ($is_super_admin) {
    $today_res = $conn->query("
        SELECT COUNT(DISTINCT l.user_guid) 
        FROM activity_log l
        JOIN users u ON l.user_guid = u.user_guid COLLATE utf8mb4_general_ci
        LEFT JOIN roles r ON u.role_guid = r.role_guid
        WHERE DATE(l.created_at) = CURDATE() AND l.action = 'Logged In' AND LOWER(r.role_name) = 'user'
    ");
    $active_res = $conn->query("
        SELECT COUNT(DISTINCT l.user_guid) 
        FROM activity_log l
        JOIN users u ON l.user_guid = u.user_guid COLLATE utf8mb4_general_ci
        LEFT JOIN roles r ON u.role_guid = r.role_guid
        WHERE l.created_at > DATE_SUB(NOW(), INTERVAL 30 MINUTE) AND LOWER(r.role_name) = 'user'
    ");
} else {
    $today_res = $conn->query("
        SELECT COUNT(DISTINCT l.user_guid) 
        FROM activity_log l
        JOIN users u ON l.user_guid = u.user_guid COLLATE utf8mb4_general_ci
        WHERE DATE(l.created_at) = CURDATE() AND l.action = 'Logged In' AND u.admin_guid = '$logged_admin_guid'
    ");
    $active_res = $conn->query("
        SELECT COUNT(DISTINCT l.user_guid) 
        FROM activity_log l
        JOIN users u ON l.user_guid = u.user_guid COLLATE utf8mb4_general_ci
        WHERE l.created_at > DATE_SUB(NOW(), INTERVAL 30 MINUTE) AND u.admin_guid = '$logged_admin_guid'
    ");
}

$logins_today = $today_res->fetch_row()[0] ?? 0;
$active_sessions = $active_res->fetch_row()[0] ?? 0;

$systemSummary = [
    "systemHealth" => "100%",
    "activeSessions" => (int) $active_sessions,
    "totalLoginsToday" => (int) $logins_today
];

echo json_encode([
    "success" => true,
    "admins" => $admins,
    "activities" => $activities,
    "systemSummary" => $systemSummary
]);
?>