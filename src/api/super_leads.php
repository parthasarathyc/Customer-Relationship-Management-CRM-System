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
    $action = $_GET['action'] ?? 'leads';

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

    // ── orgs by admin ──
    if ($action === 'orgs') {
        $admin_guid = $_GET['admin_guid'] ?? null;
        if (!$admin_guid) {
            echo json_encode(["success" => false, "error" => "admin_guid required"]);
            exit();
        }
        $stmt = $conn->prepare("
            SELECT organization_guid, company_name AS org_name
            FROM organizations
            WHERE user_guid = ? AND is_active = 1
            ORDER BY company_name
        ");
        $stmt->bind_param("s", $admin_guid);
        $stmt->execute();
        $result = $stmt->get_result();
        $data = [];
        while ($row = $result->fetch_assoc())
            $data[] = $row;
        echo json_encode(["success" => true, "data" => $data]);
        exit();
    }

    // ── users in org (for "Assigned To" dropdown) ──
    if ($action === 'users_in_org') {
        $org_guid = $_GET['org_guid'] ?? null;
        if (!$org_guid) {
            echo json_encode(["success" => false, "error" => "org_guid required"]);
            exit();
        }
        $stmt = $conn->prepare("
            SELECT user_guid, name, email
            FROM users
            WHERE organization_guid = ? AND is_active = 1
            ORDER BY name
        ");
        $stmt->bind_param("s", $org_guid);
        $stmt->execute();
        $result = $stmt->get_result();
        $data = [];
        while ($row = $result->fetch_assoc())
            $data[] = $row;
        echo json_encode(["success" => true, "data" => $data]);
        exit();
    }

    $admin_guid_filter = $_GET['admin_guid'] ?? null;
    $user_guid_filter = $_GET['user_guid'] ?? null;
    $org_guid_filter = $_GET['org_guid'] ?? null;

    $my_role_name = $decoded->role ?? '';
    $my_guid = $decoded->user_guid;

    $query = "
        SELECT
            l.id, l.lead_guid, l.client_name, l.phone, l.email,
            l.company, l.source, l.status, l.assigned_to, l.remarks,
            l.organization_guid, l.created_at,
            u_assigned.name AS assigned_name,
            o.company_name AS org_name,
            u_admin.name AS admin_name,
            u_admin.user_guid AS admin_guid,
            u_admin.admin_guid AS super_admin_guid
        FROM leads l
        LEFT JOIN users u_assigned ON l.assigned_to = u_assigned.user_guid
        LEFT JOIN organizations o ON l.organization_guid = o.organization_guid
        LEFT JOIN users u_admin ON o.user_guid = u_admin.user_guid
        WHERE l.is_active = 1
    ";
    $params = [];
    $types = "";

    // Role-based base filter
    if (strcasecmp($my_role_name, "Super Admin") !== 0) {
        $query .= " AND u_admin.admin_guid = ? ";
        $params[] = $my_guid;
        $types .= "s";
    }

    // Dynamic filters
    if ($admin_guid_filter) {
        $query .= " AND u_admin.admin_guid = ? ";
        $params[] = $admin_guid_filter;
        $types .= "s";
    }
    if ($user_guid_filter) {
        $query .= " AND u_admin.user_guid = ? ";
        $params[] = $user_guid_filter;
        $types .= "s";
    }
    if ($org_guid_filter) {
        $query .= " AND l.organization_guid = ? ";
        $params[] = $org_guid_filter;
        $types .= "s";
    }

    $query .= " ORDER BY l.id DESC ";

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
// ROUTE: POST (create lead)
// ==============================
if ($method === 'POST') {
    $input = json_decode(file_get_contents("php://input"), true);

    $org_guid = $input['organization_guid'] ?? null;
    $client_name = $input['client_name'] ?? null;
    $phone = $input['phone'] ?? '';
    $email = $input['email'] ?? '';
    $company = $input['company'] ?? '';
    $source = $input['source'] ?? 'Website';
    $status = $input['status'] ?? 'New';
    $assigned_to = $input['assigned_to'] ?? null;
    $remarks = $input['remarks'] ?? '';

    if (!$org_guid || !$client_name) {
        echo json_encode(["success" => false, "error" => "organization_guid and client_name are required"]);
        exit();
    }

    $guid = generateGuid();
    $stmt = $conn->prepare("
        INSERT INTO leads (lead_guid, client_name, phone, email, company, source, status, assigned_to, remarks, organization_guid, created_at, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), 1)
    ");
    $stmt->bind_param("ssssssssss", $guid, $client_name, $phone, $email, $company, $source, $status, $assigned_to, $remarks, $org_guid);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Lead added successfully"]);
    }
    else {
        echo json_encode(["success" => false, "error" => $stmt->error]);
    }
    exit();
}

// ==============================
// ROUTE: PUT (update lead)
// ==============================
if ($method === 'PUT') {
    $input = json_decode(file_get_contents("php://input"), true);

    $id = $input['id'] ?? null;
    $client_name = $input['client_name'] ?? null;
    $phone = $input['phone'] ?? '';
    $email = $input['email'] ?? '';
    $company = $input['company'] ?? '';
    $source = $input['source'] ?? '';
    $status = $input['status'] ?? '';
    $assigned_to = $input['assigned_to'] ?? null;
    $remarks = $input['remarks'] ?? '';

    $org_guid = $input['organization_guid'] ?? null;

    if (!$id) {
        echo json_encode(["success" => false, "error" => "Lead id is required"]);
        exit();
    }

    $stmt = $conn->prepare("
        UPDATE leads SET client_name=?, phone=?, email=?, company=?, source=?, status=?, assigned_to=?, remarks=?, organization_guid=?
        WHERE id=?
    ");
    $stmt->bind_param("sssssssssi", $client_name, $phone, $email, $company, $source, $status, $assigned_to, $remarks, $org_guid, $id);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Lead updated successfully"]);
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
    $id = $input['id'] ?? null;

    if (!$id) {
        echo json_encode(["success" => false, "error" => "Lead id is required"]);
        exit();
    }

    $stmt = $conn->prepare("UPDATE leads SET is_active = 0 WHERE id = ?");
    $stmt->bind_param("i", $id);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Lead deleted successfully"]);
    }
    else {
        echo json_encode(["success" => false, "error" => $stmt->error]);
    }
    exit();
}

http_response_code(405);
echo json_encode(["success" => false, "message" => "Method not allowed"]);