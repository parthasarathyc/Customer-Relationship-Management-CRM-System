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
// NOTE: Do NOT call ob_end_clean() here — keep buffer open to trap any stray output

// Helper: discard any stray buffered output, then send clean JSON
function jsonOut($data, $code = 200)
{
    http_response_code($code);
    if (ob_get_level() > 0)
        ob_clean(); // discard any PHP warnings/HTML in buffer
    echo json_encode($data);
    exit();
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

function generateGuid()
{
    $data = random_bytes(16);
    $data[6] = chr(ord($data[6]) & 0x0f | 0x40);
    $data[8] = chr(ord($data[8]) & 0x3f | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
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

// ==============================
// SYSTEM ADMIN ROLE CHECK
// ==============================
if (strcasecmp($decoded->role, "Super Admin") !== 0 && strcasecmp($decoded->role, "Admin") !== 0) {
    jsonOut(["success" => false, "error" => "Access denied. System Admin only."], 403);
}

$method = $_SERVER['REQUEST_METHOD'];

// ==============================
// ROUTE: GET
// ==============================
if ($method === 'GET') {
    $action = $_GET['action'] ?? 'employees';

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

    // ── super_admins (role=1) ──
    if ($action === 'super_admins') {
        $result = $conn->query("
            SELECT super_admin_guid, full_name, username, email
            FROM super_admin
            WHERE role = 1
            ORDER BY full_name
        ");
        $data = [];
        while ($row = $result->fetch_assoc())
            $data[] = $row;
        jsonOut(["success" => true, "data" => $data]);
    }

    // ── admins (users with Admin role) filtered by super_admin_guid ──
    if ($action === 'admins') {
        $sa_guid = $_GET['super_admin_guid'] ?? null;
        if ($sa_guid) {
            $stmt = $conn->prepare("
                SELECT u.user_guid, u.name, u.email
                FROM users u
                JOIN roles r ON u.role_guid = r.role_guid
                WHERE LOWER(r.role_name) = 'user' AND u.admin_guid = ?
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
                WHERE LOWER(r.role_name) = 'user'
                ORDER BY u.name
            ");
        }
        $data = [];
        while ($row = $result->fetch_assoc())
            $data[] = $row;
        jsonOut(["success" => true, "data" => $data]);
    }

    // ── orgs by admin ──
    if ($action === 'orgs') {
        $admin_guid = $_GET['admin_guid'] ?? null;
        if (!$admin_guid) {
            jsonOut(["success" => false, "error" => "admin_guid required"]);
        }
        $stmt = $conn->prepare("
            SELECT organization_guid, company_name AS org_name
            FROM organizations
            WHERE user_guid = ?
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

    // ── roles: priority → organization_guid (exact) → all orgs under admin → global ──
    if ($action === 'roles') {
        $org_guid = $_GET['organization_guid'] ?? null;
        $admin_guid = $_GET['admin_guid'] ?? null;
        $data = [];

        if ($org_guid) {
            // ── BEST MATCH: fetch roles for the specific selected organization ──
            $stmt = $conn->prepare("
                SELECT role_guid, role_name
                FROM roles
                WHERE organization_guid = ? AND LOWER(role_name) != 'user'
                ORDER BY role_name
            ");
            $stmt->bind_param("s", $org_guid);
            $stmt->execute();
            $result = $stmt->get_result();
            if ($result) {
                while ($row = $result->fetch_assoc())
                    $data[] = $row;
            }
        }

        if (empty($data) && $admin_guid) {
            // ── FALLBACK 1: all roles from all orgs belonging to this admin ──
            $stmt = $conn->prepare("
                SELECT DISTINCT r.role_guid, r.role_name
                FROM roles r
                JOIN organizations o ON r.organization_guid = o.organization_guid
                WHERE o.user_guid = ? AND LOWER(r.role_name) != 'user'
                ORDER BY r.role_name
            ");
            $stmt->bind_param("s", $admin_guid);
            $stmt->execute();
            $result = $stmt->get_result();
            if ($result) {
                while ($row = $result->fetch_assoc())
                    $data[] = $row;
            }
        }

        if (empty($data) && $admin_guid) {
            // ── FALLBACK 2: roles already assigned to users under this admin ──
            $stmt = $conn->prepare("
                SELECT DISTINCT r.role_guid, r.role_name
                FROM users u
                JOIN roles r ON u.role_guid = r.role_guid
                WHERE u.admin_guid = ? AND LOWER(r.role_name) != 'user'
                ORDER BY r.role_name
            ");
            $stmt->bind_param("s", $admin_guid);
            $stmt->execute();
            $result = $stmt->get_result();
            if ($result) {
                while ($row = $result->fetch_assoc())
                    $data[] = $row;
            }
        }

        if (empty($data) && !$org_guid && !$admin_guid) {
            // ── GLOBAL fallback: no filter provided ──
            $result = $conn->query("SELECT role_guid, role_name FROM roles WHERE LOWER(role_name) != 'user' ORDER BY role_name");
            if ($result) {
                while ($row = $result->fetch_assoc())
                    $data[] = $row;
            }
        }

        jsonOut(["success" => true, "data" => $data]);
    }

    // ── default: ALL employees (users) across all orgs ──
    $org_guid = $_GET['org_guid'] ?? null;

    if ($org_guid) {
        $stmt = $conn->prepare("
            SELECT
                u.user_guid,
                u.name,
                u.email,
                u.status,
                u.is_active,
                u.role_guid,
                u.organization_guid,
                r.role_name,
                o.company_name AS org_name
            FROM users u
            LEFT JOIN roles r ON u.role_guid = r.role_guid
            LEFT JOIN organizations o ON u.organization_guid = o.organization_guid
            WHERE u.organization_guid = ? AND LOWER(r.role_name) != 'user'
            ORDER BY u.name
        ");
        $stmt->bind_param("s", $org_guid);
        $stmt->execute();
        $result = $stmt->get_result();
    }
    $admin_guid_filter = $_GET['admin_guid'] ?? null;
    $user_guid_filter = $_GET['user_guid'] ?? null;
    $org_guid_filter = $_GET['org_guid'] ?? null;

    $my_role_name = $decoded->role ?? '';
    $my_guid = $decoded->user_guid;

    $query = "
        SELECT
            u.id, u.user_guid, u.name, u.email, u.status, u.is_active,
            u.role_guid, u.organization_guid,
            r.role_name,
            o.company_name AS org_name,
            u_owner.admin_guid AS super_admin_guid, u_owner.user_guid AS admin_guid_owner
        FROM users u
        LEFT JOIN roles r ON u.role_guid = r.role_guid
        LEFT JOIN organizations o ON u.organization_guid = o.organization_guid
        LEFT JOIN users u_owner ON o.user_guid = u_owner.user_guid
        WHERE (r.role_name IS NULL OR LOWER(r.role_name) != 'user')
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
        $query .= " AND u.organization_guid = ? ";
        $params[] = $org_guid_filter;
        $types .= "s";
    }

    $query .= " ORDER BY u.id DESC ";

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
    jsonOut(["success" => true, "data" => $data]);
}

// ==============================
// ROUTE: POST (create employee)
// ==============================
if ($method === 'POST') {
    $input = json_decode(file_get_contents("php://input"), true);

    $organization_guid = $input['organization_guid'] ?? null;
    $name = $input['name'] ?? null;
    $email = $input['email'] ?? null;
    $password = $input['password'] ?? 'Password@123';
    $role_guid = $input['role_guid'] ?? null;
    $status = $input['status'] ?? 'Active';
    $admin_guid = $input['admin_guid'] ?? null;

    if (!$organization_guid || !$name || !$email) {
        jsonOut(["success" => false, "error" => "organization_guid, name, and email are required"]);
    }

    try {
        // Check duplicate email across ALL users (active + inactive)
        $check = $conn->prepare("SELECT user_guid FROM users WHERE email = ? LIMIT 1");
        $check->bind_param("s", $email);
        $check->execute();
        if ($check->get_result()->num_rows > 0) {
            jsonOut(["success" => false, "error" => "Email already exists. Please use a different email."]);
        }
        $check->close();

        $user_guid = generateGuid();
        $hashed_password = password_hash($password, PASSWORD_BCRYPT);
        $is_active = ($status === 'Active') ? 1 : 0;

        $stmt = $conn->prepare("
            INSERT INTO users (user_guid, name, email, password, role_guid, organization_guid, admin_guid, status, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");

        if (!$stmt) {
            jsonOut(["success" => false, "error" => "DB prepare failed: " . $conn->error], 500);
        }

        $stmt->bind_param("ssssssssi",
            $user_guid, $name, $email, $hashed_password,
            $role_guid, $organization_guid, $admin_guid, $status, $is_active
        );

        if ($stmt->execute()) {
            jsonOut(["success" => true, "message" => "Employee created successfully", "user_guid" => $user_guid]);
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
// ROUTE: PUT (update employee)
// ==============================
if ($method === 'PUT') {
    $input = json_decode(file_get_contents("php://input"), true);

    $user_guid = $input['user_guid'] ?? null;
    $name = $input['name'] ?? null;
    $email = $input['email'] ?? null;
    $role_guid = $input['role_guid'] ?? null;
    $status = $input['status'] ?? 'Active';

    if (!$user_guid) {
        jsonOut(["success" => false, "error" => "user_guid is required"]);
    }

    try {
        $is_active = ($status === 'Active') ? 1 : 0;

        $stmt = $conn->prepare("
            UPDATE users SET name=?, email=?, role_guid=?, status=?, is_active=?, organization_guid=?, admin_guid=?
            WHERE user_guid=?
        ");
        
        $organization_guid = $input['organization_guid'] ?? null;
        $admin_guid = $input['admin_guid'] ?? null;

        if (!$stmt) {
            jsonOut(["success" => false, "error" => "DB prepare failed: " . $conn->error], 500);
        }

        $stmt->bind_param("ssssisss", $name, $email, $role_guid, $status, $is_active, $organization_guid, $admin_guid, $user_guid);

        if ($stmt->execute()) {
            jsonOut(["success" => true, "message" => "Employee updated successfully"]);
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
    $user_guid = $input['user_guid'] ?? null;

    if (!$user_guid) {
        jsonOut(["success" => false, "error" => "user_guid is required"]);
    }

    try {
        $stmt = $conn->prepare("UPDATE users SET is_active = 0, status = 'Inactive' WHERE user_guid = ?");

        if (!$stmt) {
            jsonOut(["success" => false, "error" => "DB prepare failed: " . $conn->error], 500);
        }

        $stmt->bind_param("s", $user_guid);

        if ($stmt->execute()) {
            jsonOut(["success" => true, "message" => "Employee deleted successfully"]);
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