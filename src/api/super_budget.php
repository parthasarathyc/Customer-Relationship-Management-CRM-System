<?php
ob_start(); // Keep open the ENTIRE script — ob_clean() before every response
ini_set('display_errors', 0);
ini_set('display_startup_errors', 0);
error_reporting(E_ALL);
ini_set('log_errors', 1);

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    ob_end_clean();
    http_response_code(200);
    exit();
}

require_once 'config.php';
require_once 'vendor/autoload.php';

// Helper: discard any stray buffered output, then send clean JSON
function jsonOut($data, $code = 200)
{
    http_response_code($code);
    if (ob_get_level() > 0)
        ob_clean();
    echo json_encode($data);
    exit();
}

function generateGuid()
{
    $data = random_bytes(16);
    $data[6] = chr(ord($data[6]) & 0x0f | 0x40);
    $data[8] = chr(ord($data[8]) & 0x3f | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}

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

$token = getBearerToken();
if (!$token) {
    jsonOut(["success" => false, "error" => "Token missing"], 401);
}

try {
    $decoded = JWT::decode($token, new Key($jwt_secret, $jwt_algorithm));
}
catch (Exception $e) {
    jsonOut(["success" => false, "error" => "Invalid token"], 401);
}

if (strcasecmp($decoded->role, "Super Admin") !== 0 && strcasecmp($decoded->role, "Admin") !== 0) {
    jsonOut(["success" => false, "error" => "Access denied. System Admin only."], 403);
}

$method = $_SERVER['REQUEST_METHOD'];

// ==============================
// ROUTE: GET
// ==============================
if ($method === 'GET') {
    $action = $_GET['action'] ?? 'budgets';

    // ── my_role ──
    if ($action === 'my_role') {
        $my_guid = $decoded->user_guid;
        $stmt = $conn->prepare("SELECT role, super_admin_guid FROM super_admin WHERE super_admin_guid = ? LIMIT 1");
        $stmt->bind_param("s", $my_guid);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        jsonOut([
            "success" => true,
            "role" => $row ? (int)$row['role'] : 0,
            "super_admin_guid" => $row ? $row['super_admin_guid'] : $my_guid
        ]);
    }

    // ── super_admins list ──
    if ($action === 'super_admins') {
        $result = $conn->query("
            SELECT super_admin_guid, full_name, email
            FROM super_admin
            WHERE is_active = 1 AND role = 1
            ORDER BY full_name
        ");
        $data = [];
        while ($row = $result->fetch_assoc())
            $data[] = $row;
        jsonOut(["success" => true, "data" => $data]);
    }

    // ── admins under a super admin ──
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
        jsonOut(["success" => true, "data" => $data]);
    }

    // ── organizations under an admin ──
    if ($action === 'orgs') {
        $admin_guid = $_GET['admin_guid'] ?? null;
        if (!$admin_guid) {
            jsonOut(["success" => false, "error" => "admin_guid required"]);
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
        jsonOut(["success" => true, "data" => $data]);
    }

    // ── leads under an organization (for budget dropdown) ──
    if ($action === 'leads') {
        $org_guid = $_GET['organization_guid'] ?? null;
        if (!$org_guid) {
            jsonOut(["success" => false, "error" => "organization_guid required"]);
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
        jsonOut(["success" => true, "data" => $data]);
    }

    // ── default: ALL budgets across all orgs ──
    $org_guid = $_GET['org_guid'] ?? null;

    if ($org_guid) {
        $stmt = $conn->prepare("
            SELECT
                b.budget_guid,
                b.lead_guid,
                l.client_name AS lead_name,
                b.estimated_amount,
                b.discount,
                b.final_amount,
                b.status,
                b.organization_guid,
                o.company_name AS org_name,
                b.created_at
            FROM budgets b
            LEFT JOIN leads l       ON b.lead_guid = l.lead_guid
            LEFT JOIN organizations o ON b.organization_guid = o.organization_guid
            WHERE b.organization_guid = ? AND b.is_active = 1
            ORDER BY b.created_at DESC
        ");
        $stmt->bind_param("s", $org_guid);
        $stmt->execute();
        $result = $stmt->get_result();
    }
    else {
        $admin_guid_filter = $_GET['admin_guid'] ?? null;
        $user_guid_filter = $_GET['user_guid'] ?? null;
        $org_guid_filter = $_GET['org_guid'] ?? null;

        $my_role_name = $decoded->role ?? '';
        $my_guid = $decoded->user_guid;

        $query = "
            SELECT
                b.budget_guid, b.lead_guid, l.client_name AS lead_name,
                b.estimated_amount, b.discount, b.final_amount,
                b.status, b.organization_guid, o.company_name AS org_name,
                b.created_at,
                u_owner.admin_guid AS super_admin_guid, u_owner.user_guid AS admin_guid
            FROM budgets b
            LEFT JOIN leads l ON b.lead_guid = l.lead_guid
            LEFT JOIN organizations o ON b.organization_guid = o.organization_guid
            LEFT JOIN users u_owner ON o.user_guid = u_owner.user_guid
            WHERE b.is_active = 1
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
            $query .= " AND b.organization_guid = ? ";
            $params[] = $org_guid_filter;
            $types .= "s";
        }

        $query .= " ORDER BY b.created_at DESC ";

        if (!empty($params)) {
            $stmt = $conn->prepare($query);
            $stmt->bind_param($types, ...$params);
            $stmt->execute();
            $result = $stmt->get_result();
        } else {
            $result = $conn->query($query);
        }
    }

    $data = [];
    if ($result) {
        while ($row = $result->fetch_assoc())
            $data[] = $row;
    }
    jsonOut(["success" => true, "data" => $data]);
}

// ==============================
// ROUTE: POST (create budget)
// ==============================
if ($method === 'POST') {
    $input = json_decode(file_get_contents("php://input"), true);

    $organization_guid = $input['organization_guid'] ?? null;
    $lead_guid = $input['lead_guid'] ?? null;
    $estimated_amount = floatval($input['estimated_amount'] ?? 0);
    $discount = floatval($input['discount'] ?? 0);
    $status = $input['status'] ?? 'Pending';

    if (!$organization_guid || !$lead_guid) {
        jsonOut(["success" => false, "error" => "organization_guid and lead_guid are required"]);
    }

    $final_amount = $estimated_amount - $discount;
    $budget_guid = generateGuid();

    try {
        $stmt = $conn->prepare("
            INSERT INTO budgets
                (budget_guid, organization_guid, lead_guid, estimated_amount, discount, final_amount, status, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1)
        ");

        if (!$stmt) {
            jsonOut(["success" => false, "error" => "DB prepare failed: " . $conn->error], 500);
        }

        $stmt->bind_param("sssddds",
            $budget_guid, $organization_guid, $lead_guid,
            $estimated_amount, $discount, $final_amount, $status
        );

        if ($stmt->execute()) {
            jsonOut(["success" => true, "message" => "Budget created successfully", "budget_guid" => $budget_guid]);
        }
        else {
            jsonOut(["success" => false, "error" => $stmt->error], 500);
        }
    }
    catch (Exception $e) {
        jsonOut(["success" => false, "error" => $e->getMessage()], 500);
    }
}

// ==============================
// ROUTE: PUT (update budget)
// ==============================
if ($method === 'PUT') {
    $input = json_decode(file_get_contents("php://input"), true);

    $budget_guid = $input['budget_guid'] ?? null;
    $lead_guid = $input['lead_guid'] ?? null;
    $estimated_amount = floatval($input['estimated_amount'] ?? 0);
    $discount = floatval($input['discount'] ?? 0);
    $status = $input['status'] ?? 'Pending';

    if (!$budget_guid) {
        jsonOut(["success" => false, "error" => "budget_guid is required"]);
    }

    $final_amount = $estimated_amount - $discount;

    try {
        $stmt = $conn->prepare("
            UPDATE budgets
            SET lead_guid=?, estimated_amount=?, discount=?, final_amount=?, status=?, organization_guid=?
            WHERE budget_guid=?
        ");
        
        $organization_guid = $input['organization_guid'] ?? null;

        if (!$stmt) {
            jsonOut(["success" => false, "error" => "DB prepare failed: " . $conn->error], 500);
        }

        $stmt->bind_param("sdddsss", $lead_guid, $estimated_amount, $discount, $final_amount, $status, $organization_guid, $budget_guid);

        if ($stmt->execute()) {
            jsonOut(["success" => true, "message" => "Budget updated successfully"]);
        }
        else {
            jsonOut(["success" => false, "error" => $stmt->error], 500);
        }
    }
    catch (Exception $e) {
        jsonOut(["success" => false, "error" => $e->getMessage()], 500);
    }
}

// ==============================
// ROUTE: DELETE (soft delete)
// ==============================
if ($method === 'DELETE') {
    $input = json_decode(file_get_contents("php://input"), true);
    $budget_guid = $input['budget_guid'] ?? null;

    if (!$budget_guid) {
        jsonOut(["success" => false, "error" => "budget_guid is required"]);
    }

    try {
        $stmt = $conn->prepare("UPDATE budgets SET is_active = 0 WHERE budget_guid = ?");

        if (!$stmt) {
            jsonOut(["success" => false, "error" => "DB prepare failed: " . $conn->error], 500);
        }

        $stmt->bind_param("s", $budget_guid);

        if ($stmt->execute()) {
            jsonOut(["success" => true, "message" => "Budget deleted successfully"]);
        }
        else {
            jsonOut(["success" => false, "error" => $stmt->error], 500);
        }
    }
    catch (Exception $e) {
        jsonOut(["success" => false, "error" => $e->getMessage()], 500);
    }
}

jsonOut(["success" => false, "message" => "Method not allowed"], 405);