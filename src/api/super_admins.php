<?php
// Handle preflight and basic setup via config
require_once __DIR__ . "/config.php";
require_once __DIR__ . "/vendor/autoload.php";

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

// Ensure clean JSON output by suppressing notices
error_reporting(0);
ini_set('display_errors', 0);

// ==============================
// VERIFY JWT
// ==============================
$headers = getallheaders();
$authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? '';

if (!$authHeader) {
    http_response_code(401);
    echo json_encode(["success" => false, "error" => "Authorization header missing"]);
    exit;
}

list($type, $token) = explode(" ", $authHeader, 2);

try {
    $decoded = JWT::decode($token, new Key($jwt_secret, $jwt_algorithm));
} catch (Exception $e) {
    http_response_code(401);
    echo json_encode(["success" => false, "error" => "Invalid token"]);
    exit;
}

// Only Super Admin (Role Level 0) or Admin (Role Level 1) can manage other Super Admins/Admins
if (!isset($decoded->role_level) || $decoded->role_level > 1) {
    http_response_code(403);
    echo json_encode(["success" => false, "error" => "Access Restricted: Only System Admins allowed"]);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        handleGet($conn, $decoded);
        break;
    case 'POST':
        if (isset($decoded->role_level) && $decoded->role_level > 0) {
            http_response_code(403);
            echo json_encode(["success" => false, "error" => "Access Restricted: Cannot create admins"]);
            exit;
        }
        handleCreate($conn);
        break;
    case 'PUT':
        handleUpdate($conn, $decoded);
        break;
    case 'DELETE':
        if (isset($decoded->role_level) && $decoded->role_level > 0) {
            http_response_code(403);
            echo json_encode(["success" => false, "error" => "Access Restricted: Cannot delete admins"]);
            exit;
        }
        handleDelete($conn);
        break;
    default:
        http_response_code(405);
        echo json_encode(["success" => false, "error" => "Method not allowed"]);
        break;
}

function handleGet($conn, $decoded) {
    // Fetch all admins (role 1) from super_admin table
    if (isset($decoded->role_level) && $decoded->role_level > 0) {
        $stmt = $conn->prepare("SELECT sa_id, super_admin_guid, username, email, full_name, role, is_active, created_at FROM super_admin WHERE role = 1 AND super_admin_guid = ? ORDER BY sa_id DESC");
        $stmt->bind_param("s", $decoded->user_guid);
    } else {
        $stmt = $conn->prepare("SELECT sa_id, super_admin_guid, username, email, full_name, role, is_active, created_at FROM super_admin WHERE role = 1 ORDER BY sa_id DESC");
    }
    $stmt->execute();
    $result = $stmt->get_result();
    
    $data = [];
    while ($row = $result->fetch_assoc()) {
        // Map 'role' to 'role_level' for frontend consistency if needed
        $row['role_level'] = (int)$row['role'];
        $data[] = $row;
    }
    
    echo json_encode(["success" => true, "data" => $data]);
}

function handleCreate($conn) {
    $input = json_decode(file_get_contents("php://input"), true);
    
    $username = $input['username'] ?? null;
    $email = $input['email'] ?? null;
    $password = $input['password'] ?? null;
    $full_name = $input['full_name'] ?? null;
    
    if (!$username || !$email || !$password || !$full_name) {
        http_response_code(400);
        echo json_encode(["success" => false, "error" => "Missing required fields"]);
        return;
    }
    
    $hashed_password = password_hash($password, PASSWORD_DEFAULT);
    $guid = sprintf('%04x%04x-%04x-%04x-%04x-%04x%04x%04x', mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0x0fff) | 0x4000, mt_rand(0, 0x3fff) | 0x8000, mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff));
    
    $stmt = $conn->prepare("INSERT INTO super_admin (super_admin_guid, username, email, password, full_name, role, is_active) VALUES (?, ?, ?, ?, ?, 1, 1)");
    if (!$stmt) {
        http_response_code(500);
        echo json_encode(["success" => false, "error" => "SQL Prepare failed: " . $conn->error]);
        return;
    }
    $stmt->bind_param("sssss", $guid, $username, $email, $hashed_password, $full_name);
    
    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Admin created successfully"]);
    } else {
        http_response_code(500);
        echo json_encode(["success" => false, "error" => "Failed to create admin: " . $conn->error]);
    }
}

function handleUpdate($conn, $decoded) {
    $input = json_decode(file_get_contents("php://input"), true);
    $guid = $input['super_admin_guid'] ?? null;
    
    if (!$guid) {
        http_response_code(400);
        echo json_encode(["success" => false, "error" => "GUID missing"]);
        return;
    }
    
    // Admins can only update their own profile
    if (isset($decoded->role_level) && $decoded->role_level > 0 && $guid !== $decoded->user_guid) {
        http_response_code(403);
        echo json_encode(["success" => false, "error" => "Access Restricted: You can only update your own profile"]);
        return;
    }
    
    $username = $input['username'] ?? null;
    $email = $input['email'] ?? null;
    $full_name = $input['full_name'] ?? null;
    $is_active = isset($input['is_active']) ? (int)$input['is_active'] : null;
    
    $sql = "UPDATE super_admin SET username = ?, email = ?, full_name = ?";
    $params = [$username, $email, $full_name];
    $types = "sss";
    
    if ($is_active !== null) {
        $sql .= ", is_active = ?";
        $params[] = $is_active;
        $types .= "i";
    }
    
    if (!empty($input['password'])) {
        $sql .= ", password = ?";
        $params[] = password_hash($input['password'], PASSWORD_DEFAULT);
        $types .= "s";
    }
    
    $sql .= " WHERE super_admin_guid = ?";
    $params[] = $guid;
    $types .= "s";
    
    $stmt = $conn->prepare($sql);
    $stmt->bind_param($types, ...$params);
    
    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Admin updated successfully"]);
    } else {
        http_response_code(500);
        echo json_encode(["success" => false, "error" => "Update failed: " . $conn->error]);
    }
}

function handleDelete($conn) {
    $input = json_decode(file_get_contents("php://input"), true);
    $guid = $input['super_admin_guid'] ?? null;
    
    if (!$guid) {
        http_response_code(400);
        echo json_encode(["success" => false, "error" => "GUID missing"]);
        return;
    }
    
    $stmt = $conn->prepare("DELETE FROM super_admin WHERE super_admin_guid = ? AND role = 1");
    $stmt->bind_param("s", $guid);
    
    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Admin deleted successfully"]);
    } else {
        http_response_code(500);
        echo json_encode(["success" => false, "error" => "Deletion failed: " . $conn->error]);
    }
}
?>
