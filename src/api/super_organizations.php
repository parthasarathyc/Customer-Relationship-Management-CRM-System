<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'config.php';
require_once 'vendor/autoload.php';

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

// ==============================
// TOKEN VERIFICATION
// ==============================
function getBearerToken()
{
    $headers = getallheaders();
    foreach ($headers as $key => $value) {
        if (strtolower($key) === 'authorization') {
            if (preg_match('/Bearer\s(\S+)/', $value, $matches)) {
                return $matches[1];
            }
        }
    }
    return null;
}

function generateGuid()
{
    $data = random_bytes(16);
    $data[6] = chr(ord($data[6]) & 0x0f | 0x40);
    $data[8] = chr(ord($data[8]) & 0x3f | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}

$token = getBearerToken();
if (!$token) {
    http_response_code(401);
    echo json_encode(["success" => false, "error" => "Token missing"]);
    exit;
}

try {
    $decoded = JWT::decode($token, new Key($jwt_secret, $jwt_algorithm));
}
catch (Exception $e) {
    http_response_code(401);
    echo json_encode(["success" => false, "error" => "Invalid token"]);
    exit;
}

// ==============================
// ROLE CHECK (Super Admin or Admin)
// ==============================
if (strcasecmp($decoded->role, "Super Admin") !== 0 && strcasecmp($decoded->role, "Admin") !== 0) {
    http_response_code(403);
    echo json_encode(["success" => false, "error" => "Access denied. System Admin only."]);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

// ==============================
// ROUTE: GET
// ==============================
if ($method === 'GET') {
    $action = $_GET['action'] ?? 'organizations';

    // ── my_role ──
    if ($action === 'my_role') {
        $my_guid = $decoded->user_guid;
        $stmt = $conn->prepare("SELECT role, super_admin_guid FROM super_admin WHERE super_admin_guid = ? LIMIT 1");
        $stmt->bind_param("s", $my_guid);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        echo json_encode([
            "success" => true,
            "role" => $row ? (int)$row['role'] : 0,
            "super_admin_guid" => $row ? $row['super_admin_guid'] : $my_guid
        ]);
        exit();
    }

    // ── super_admins ──
    if ($action === 'super_admins') {
        $result = $conn->query("
            SELECT super_admin_guid, full_name, username, email, role
            FROM super_admin
            WHERE is_active = 1 AND role = 1
            ORDER BY full_name
        ");
        $data = [];
        while ($row = $result->fetch_assoc())
            $data[] = $row;
        echo json_encode(["success" => true, "data" => $data]);
        exit();
    }

    // ── admins (users belonging to a super admin) ──
    if ($action === 'admins') {
        $sa_guid = $_GET['super_admin_guid'] ?? null;
        if ($sa_guid) {
            $stmt = $conn->prepare("
                SELECT u.user_guid, u.name, u.email
                FROM users u
                JOIN roles r ON u.role_guid = r.role_guid
                WHERE u.is_active = 1 AND u.admin_guid = ? AND LOWER(r.role_name) = 'user'
                ORDER BY u.name
            ");
            $stmt->bind_param("s", $sa_guid);
            $stmt->execute();
            $result = $stmt->get_result();
        }
        else {
            $result = $conn->query("
                SELECT u.user_guid, u.name, u.email
                FROM users u
                JOIN roles r ON u.role_guid = r.role_guid
                WHERE u.is_active = 1 AND LOWER(r.role_name) = 'user'
                ORDER BY u.name
            ");
        }
        $data = [];
        while ($row = $result->fetch_assoc())
            $data[] = $row;
        echo json_encode(["success" => true, "data" => $data]);
        exit();
    }

    $admin_guid_filter = $_GET['admin_guid'] ?? null;
    $user_guid_filter = $_GET['user_guid'] ?? null;

    $my_role_name = $decoded->role ?? ''; // 'Super Admin' or 'Admin'
    $my_guid = $decoded->user_guid;

    $query = "
        SELECT
            o.organization_guid, o.company_name, o.email, o.phone_number,
            o.physical_address, o.status, o.user_guid, o.created_at,
            u.name AS admin_name, u.email AS admin_email, u.admin_guid AS super_admin_guid
        FROM organizations o
        JOIN users u ON o.user_guid = u.user_guid
        WHERE o.is_active = 1
    ";
    $params = [];
    $types = "";

    // Role-based base filter
    if (strcasecmp($my_role_name, "Super Admin") !== 0) {
        $query .= " AND u.admin_guid = ? ";
        $params[] = $my_guid;
        $types .= "s";
    }

    // Dynamic filters
    if ($admin_guid_filter) {
        $query .= " AND u.admin_guid = ? ";
        $params[] = $admin_guid_filter;
        $types .= "s";
    }
    if ($user_guid_filter) {
        $query .= " AND u.user_guid = ? ";
        $params[] = $user_guid_filter;
        $types .= "s";
    }

    $query .= " ORDER BY o.created_at DESC ";

    if (!empty($params)) {
        $stmt = $conn->prepare($query);
        $stmt->bind_param($types, ...$params);
        $stmt->execute();
        $result = $stmt->get_result();
    } else {
        $result = $conn->query($query);
    }

    $data = [];
    while ($row = $result->fetch_assoc())
        $data[] = $row;
    echo json_encode(["success" => true, "data" => $data]);
    exit();
}

// ==============================
// ROUTE: POST (create organization)
// ==============================
if ($method === 'POST') {
    $input = json_decode(file_get_contents("php://input"), true);

    $user_guid = $input['user_guid'] ?? null;
    $company_name = $input['company_name'] ?? null;
    $email = $input['email'] ?? '';
    $phone_number = $input['phone_number'] ?? '';
    $physical_address = $input['physical_address'] ?? '';
    $status = $input['status'] ?? 'Active';

    if (!$user_guid || !$company_name) {
        echo json_encode(["success" => false, "error" => "user_guid and company_name are required"]);
        exit();
    }

    $org_guid = generateGuid();
    $is_active = 1;

    $stmt = $conn->prepare("
        INSERT INTO organizations (organization_guid, company_name, status, is_active, user_guid, email, phone_number, physical_address)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->bind_param("sssissss", $org_guid, $company_name, $status, $is_active, $user_guid, $email, $phone_number, $physical_address);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Organization created successfully", "organization_guid" => $org_guid]);
    }
    else {
        echo json_encode(["success" => false, "error" => $stmt->error]);
    }
    exit();
}

// ==============================
// ROUTE: PUT (update organization)
// ==============================
if ($method === 'PUT') {
    $input = json_decode(file_get_contents("php://input"), true);

    $organization_guid = $input['organization_guid'] ?? null;
    $company_name = $input['company_name'] ?? null;
    $email = $input['email'] ?? '';
    $phone_number = $input['phone_number'] ?? '';
    $physical_address = $input['physical_address'] ?? '';
    $status = $input['status'] ?? 'Active';

    if (!$organization_guid) {
        echo json_encode(["success" => false, "error" => "organization_guid is required"]);
        exit();
    }

    $user_guid = $input['user_guid'] ?? null;

    $stmt = $conn->prepare("
        UPDATE organizations
        SET company_name = ?, email = ?, phone_number = ?, physical_address = ?, status = ?" . ($user_guid ? ", user_guid = ?" : "") . "
        WHERE organization_guid = ? AND is_active = 1
    ");

    if ($user_guid) {
        $stmt->bind_param("sssssss", $company_name, $email, $phone_number, $physical_address, $status, $user_guid, $organization_guid);
    } else {
        $stmt->bind_param("ssssss", $company_name, $email, $phone_number, $physical_address, $status, $organization_guid);
    }

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Organization updated successfully"]);
    }
    else {
        echo json_encode(["success" => false, "error" => $stmt->error]);
    }
    exit();
}

// ==============================
// ROUTE: DELETE (soft delete)
// ==============================
if ($method === 'DELETE') {
    $input = json_decode(file_get_contents("php://input"), true);
    $organization_guid = $input['organization_guid'] ?? null;

    if (!$organization_guid) {
        echo json_encode(["success" => false, "error" => "organization_guid is required"]);
        exit();
    }

    $stmt = $conn->prepare("UPDATE organizations SET is_active = 0 WHERE organization_guid = ?");
    $stmt->bind_param("s", $organization_guid);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Organization deleted successfully"]);
    }
    else {
        echo json_encode(["success" => false, "error" => $stmt->error]);
    }
    exit();
}

http_response_code(405);
echo json_encode(["success" => false, "message" => "Method not allowed"]);