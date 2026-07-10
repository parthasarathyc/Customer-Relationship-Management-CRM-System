<?php
ini_set('display_errors', 0);
ini_set('display_startup_errors', 0);
error_reporting(E_ALL);
ini_set('log_errors', 1);
ob_start();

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
ob_end_clean();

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
    return bin2hex(random_bytes(16));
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
// SUPER ADMIN ROLE CHECK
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
    $action = $_GET['action'] ?? 'followups';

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

    // ── super_admins (role=1) ──
    if ($action === 'super_admins') {
        $result = $conn->query("
            SELECT super_admin_guid, full_name, username, email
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

    // ── admins (users with Admin role) filtered by super_admin_guid ──
    if ($action === 'admins') {
        $sa_guid = $_GET['super_admin_guid'] ?? null;
        if ($sa_guid) {
            $stmt = $conn->prepare("
                SELECT u.user_guid, u.name, u.email
                FROM users u
                JOIN roles r ON u.role_guid = r.role_guid
                WHERE LOWER(r.role_name) = 'user' AND u.is_active = 1 AND u.admin_guid = ?
                ORDER BY u.name
            ");
            $stmt->bind_param("s", $sa_guid);
            $stmt->execute();
            $result = $stmt->get_result();
        }
        else {
            $result = $conn->query("
                SELECT u.user_guid, u.name, u.email
                FROM users u JOIN roles r ON u.role_guid = r.role_guid
                WHERE LOWER(r.role_name) = 'user' AND u.is_active = 1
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

    // ── leads in org ──
    if ($action === 'leads') {
        $org_guid = $_GET['org_guid'] ?? null;
        if (!$org_guid) {
            echo json_encode(["success" => false, "error" => "org_guid required"]);
            exit();
        }
        $stmt = $conn->prepare("
            SELECT lead_guid, client_name
            FROM leads
            WHERE organization_guid = ? AND is_active = 1
            ORDER BY client_name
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

    // ── users in org (for Assigned To) ──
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
            f.followup_guid, f.lead_guid, f.type, f.date, f.time, f.status,
            f.assigned_to_guid, f.outcome, f.organization_guid, f.created_at,
            l.client_name AS lead_name,
            u_assigned.name AS assigned_to_name,
            o.company_name AS org_name,
            u_owner.admin_guid AS super_admin_guid, u_owner.user_guid AS admin_guid
        FROM followups f
        LEFT JOIN leads l ON f.lead_guid = l.lead_guid
        LEFT JOIN users u_assigned ON f.assigned_to_guid = u_assigned.user_guid
        LEFT JOIN organizations o ON f.organization_guid = o.organization_guid
        LEFT JOIN users u_owner ON o.user_guid = u_owner.user_guid
        WHERE f.is_active = 1
    ";
    $params = [];
    $types = "";

    // Role-based base filter
    if (strcasecmp($my_role_name, "Super Admin") !== 0) {
        $query .= " AND u_owner.admin_guid = ? ";
        $params[] = $my_guid;
        $types .= "s";
    }

    // Dynamic filters
    if ($admin_guid_filter) {
        $query .= " AND u_owner.admin_guid = ? ";
        $params[] = $admin_guid_filter;
        $types .= "s";
    }
    if ($user_guid_filter) {
        $query .= " AND u_owner.user_guid = ? ";
        $params[] = $user_guid_filter;
        $types .= "s";
    }
    if ($org_guid_filter) {
        $query .= " AND f.organization_guid = ? ";
        $params[] = $org_guid_filter;
        $types .= "s";
    }

    $query .= " ORDER BY f.date DESC, f.time DESC ";

    if (!empty($params)) {
        $stmt = $conn->prepare($query);
        $stmt->bind_param($types, ...$params);
        $stmt->execute();
        $result = $stmt->get_result();
    } else {
        $result = $conn->query($query);
    }
    $data = [];
    if ($result) {
        while ($row = $result->fetch_assoc())
            $data[] = $row;
    }
    echo json_encode(["success" => true, "data" => $data]);
    exit();
}

// ==============================
// ROUTE: POST (create / delete)
// ==============================
if ($method === 'POST') {
    $input = json_decode(file_get_contents("php://input"), true);
    $action = $input['action'] ?? $_GET['action'] ?? null;

    // ── DELETE (soft) ──
    if ($action === 'delete') {
        $followup_guid = $input['followup_guid'] ?? null;
        if (!$followup_guid) {
            echo json_encode(["success" => false, "error" => "followup_guid required"]);
            exit();
        }
        $stmt = $conn->prepare("UPDATE followups SET is_active = 0 WHERE followup_guid = ?");
        $stmt->bind_param("s", $followup_guid);
        if ($stmt->execute()) {
            echo json_encode(["success" => true, "message" => "Followup deleted successfully"]);
        }
        else {
            echo json_encode(["success" => false, "error" => $stmt->error]);
        }
        exit();
    }

    // ── CREATE ──
    $org_guid = $input['organization_guid'] ?? null;
    $lead_guid = $input['lead_id'] ?? $input['lead_guid'] ?? null;
    $type = $input['type'] ?? 'Call';
    $date = $input['date'] ?? date('Y-m-d');
    $time = $input['time'] ?? '09:00:00';
    $status = $input['status'] ?? 'Pending';
    $assigned_to = $input['assigned_to'] ?? null;
    $outcome = $input['outcome'] ?? '';

    if (!$org_guid || !$lead_guid) {
        echo json_encode(["success" => false, "error" => "organization_guid and lead are required"]);
        exit();
    }

    $guid = generateGuid();
    $created_at = date('Y-m-d H:i:s');

    $stmt = $conn->prepare("
        INSERT INTO followups (followup_guid, organization_guid, lead_guid, type, status, assigned_to_guid, date, time, created_at, is_active, outcome)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    ");
    $stmt->bind_param("ssssssssss", $guid, $org_guid, $lead_guid, $type, $status, $assigned_to, $date, $time, $created_at, $outcome);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Followup created successfully"]);
    }
    else {
        echo json_encode(["success" => false, "error" => $stmt->error]);
    }
    exit();
}

// ==============================
// ROUTE: PUT (update)
// ==============================
if ($method === 'PUT') {
    $input = json_decode(file_get_contents("php://input"), true);

    $organization_guid = $input['organization_guid'] ?? null;
    $followup_guid = $input['followup_guid'] ?? null;

    if (!$followup_guid) {
        echo json_encode(["success" => false, "error" => "followup_guid is required"]);
        exit();
    }

    $lead_guid = $input['lead_id'] ?? $input['lead_guid'] ?? null;
    $type = $input['type'] ?? 'Call';
    $date = $input['date'] ?? date('Y-m-d');
    $time = $input['time'] ?? '09:00:00';
    $status = $input['status'] ?? 'Pending';
    $assigned_to = $input['assigned_to'] ?? null;
    $outcome = $input['outcome'] ?? '';

    $stmt = $conn->prepare("
        UPDATE followups SET lead_guid=?, type=?, date=?, time=?, status=?, assigned_to_guid=?, outcome=?, organization_guid=?
        WHERE followup_guid=?
    ");
    $stmt->bind_param("sssssssss", $lead_guid, $type, $date, $time, $status, $assigned_to, $outcome, $organization_guid, $followup_guid);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Followup updated successfully"]);
    }
    else {
        echo json_encode(["success" => false, "error" => $stmt->error]);
    }
    exit();
}

http_response_code(405);
echo json_encode(["success" => false, "message" => "Method not allowed"]);