<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS");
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
    return sprintf(
        '%04x%04x-%04x-%04x-%04x-%04x%04x%04x',
        mt_rand(0, 0xffff), mt_rand(0, 0xffff),
        mt_rand(0, 0xffff),
        mt_rand(0, 0x0fff) | 0x4000,
        mt_rand(0, 0x3fff) | 0x8000,
        mt_rand(0, 0xffff), mt_rand(0, 0xffff), mt_rand(0, 0xffff)
    );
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
    $action = $_GET['action'] ?? 'clients';

    // GET /super_clients.php?action=my_role
    // Returns the logged-in super admin's role value and guid
    if ($action === 'my_role') {
        $my_guid = $decoded->user_guid;
        $stmt = $conn->prepare("SELECT role, super_admin_guid FROM super_admin WHERE super_admin_guid = ? LIMIT 1");
        $stmt->bind_param("s", $my_guid);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        if ($row) {
            echo json_encode(["success" => true, "role" => (int)$row['role'], "super_admin_guid" => $row['super_admin_guid']]);
        }
        else {
            echo json_encode(["success" => true, "role" => 0, "super_admin_guid" => $my_guid]);
        }
        exit();
    }

    // GET /super_clients.php?action=super_admins
    // Returns all System Admins (Super Admin and Admin) from the super_admin table
    if ($action === 'super_admins') {
        $result = $conn->query("
            SELECT super_admin_guid, full_name, username, email, role
            FROM super_admin
            WHERE is_active = 1
              AND role = 1
            ORDER BY full_name
        ");
        $super_admins = [];
        while ($row = $result->fetch_assoc())
            $super_admins[] = $row;
        echo json_encode(["success" => true, "data" => $super_admins]);
        exit();
    }

    // GET /super_clients.php?action=admins[&super_admin_guid=xxx]
    // Returns users from users table who belong to this system admin.
    if ($action === 'admins') {
        $super_admin_guid = $_GET['super_admin_guid'] ?? null;
        if ($super_admin_guid) {
            $stmt = $conn->prepare("
                SELECT u.user_guid, u.name, u.email
                FROM users u
                JOIN roles r ON u.role_guid = r.role_guid
                WHERE u.is_active = 1
                  AND u.admin_guid = ?
                  AND LOWER(r.role_name) = 'user'
                ORDER BY u.name
            ");
            $stmt->bind_param("s", $super_admin_guid);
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
        $admins = [];
        while ($row = $result->fetch_assoc())
            $admins[] = $row;
        echo json_encode(["success" => true, "data" => $admins]);
        exit();
    }

    // GET /super_clients.php?action=orgs&admin_guid=xxx
    // Returns organizations belonging to a specific admin
    if ($action === 'orgs') {
        $admin_guid = $_GET['admin_guid'] ?? null;
        if (!$admin_guid) {
            echo json_encode(["success" => false, "error" => "admin_guid required"]);
            exit();
        }
        $stmt = $conn->prepare("
            SELECT organization_guid, company_name as org_name
            FROM organizations
            WHERE user_guid = ? AND is_active = 1
            ORDER BY company_name
        ");
        $stmt->bind_param("s", $admin_guid);
        $stmt->execute();
        $result = $stmt->get_result();
        $orgs = [];
        while ($row = $result->fetch_assoc())
            $orgs[] = $row;
        echo json_encode(["success" => true, "data" => $orgs]);
        exit();
    }

    // GET /super_clients.php?action=leads&org_guid=xxx
    // Returns leads for a given organization (available for client creation)
    if ($action === 'leads') {
        $org_guid = $_GET['org_guid'] ?? null;
        if (!$org_guid) {
            echo json_encode(["success" => false, "error" => "org_guid required"]);
            exit();
        }
        
        $client_guid = $_GET['client_guid'] ?? '';

        // Fetch all active leads for this organization
        // We also check if the lead is already a client (assigned to a DIFFERENT client record)
        $stmt = $conn->prepare("
            SELECT l.lead_guid, l.client_name, l.email, l.phone, l.company,
                   (SELECT COUNT(*) FROM clients c 
                    WHERE c.lead_guid = l.lead_guid 
                      AND c.is_active = 1 
                      AND c.organization_guid = ? 
                      AND c.client_guid != ?) as taken_count
            FROM leads l
            WHERE l.organization_guid = ? AND l.is_active = 1
            ORDER BY l.client_name
        ");
        $stmt->bind_param("sss", $org_guid, $client_guid, $org_guid);
        $stmt->execute();
        $result = $stmt->get_result();
        $leads = [];
        while ($row = $result->fetch_assoc())
            $leads[] = $row;
        echo json_encode(["success" => true, "data" => $leads]);
        exit();
    }

    // GET /super_clients.php  (default) — all clients across all orgs
    $admin_guid_filter = $_GET['admin_guid'] ?? null;
    $user_guid_filter = $_GET['user_guid'] ?? null;
    $org_guid_filter = $_GET['org_guid'] ?? null;

    $my_role_name = $decoded->role ?? '';
    $my_guid = $decoded->user_guid;

    $query = "
        SELECT
            c.client_guid, c.start_date, c.status, c.contract_file, c.created_at,
            c.organization_guid, c.lead_guid,
            l.client_name, l.email, l.phone, l.company,
            o.company_name AS org_name,
            u_owner.name AS admin_name, u_owner.admin_guid AS super_admin_guid, u_owner.user_guid AS admin_guid
        FROM clients c
        JOIN leads l ON c.lead_guid = l.lead_guid
        LEFT JOIN organizations o ON c.organization_guid = o.organization_guid
        LEFT JOIN users u_owner ON o.user_guid = u_owner.user_guid
        WHERE c.is_active = 1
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
        $query .= " AND c.organization_guid = ? ";
        $params[] = $org_guid_filter;
        $types .= "s";
    }

    $query .= " ORDER BY c.created_at DESC ";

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
// ROUTE: POST (create or update)
// ==============================
if ($method === 'POST') {
    $client_guid = $_POST['client_guid'] ?? null;
    $lead_guid = $_POST['lead_guid'] ?? null;
    $org_guid = $_POST['organization_guid'] ?? null;
    $start_date = $_POST['start_date'] ?? null;
    $status = $_POST['status'] ?? 'pending';

    // --- UPDATE ---
    if ($client_guid) {
        $query = "UPDATE clients SET start_date = ?, status = ?, organization_guid = ?, lead_guid = ? WHERE client_guid = ?";
        $params = [$start_date, $status, $org_guid, $lead_guid, $client_guid];
        $types = "sssss";

        if (isset($_FILES['contract_file']) && $_FILES['contract_file']['error'] === 0) {
            $uploadDir = __DIR__ . "/uploads/contracts/";
            if (!is_dir($uploadDir))
                mkdir($uploadDir, 0777, true);
            $fileName = time() . "_" . preg_replace("/[^a-zA-Z0-9\._-]/", "", $_FILES["contract_file"]["name"]);
            $targetFile = $uploadDir . $fileName;
            if (move_uploaded_file($_FILES["contract_file"]["tmp_name"], $targetFile)) {
                $contract_path = "uploads/contracts/" . $fileName;
                $query = "UPDATE clients SET start_date = ?, status = ?, contract_file = ?, organization_guid = ?, lead_guid = ? WHERE client_guid = ?";
                $params = [$start_date, $status, $contract_path, $org_guid, $lead_guid, $client_guid];
                $types = "ssssss";
            }
        }

        $stmt = $conn->prepare($query);
        $stmt->bind_param($types, ...$params);
        $stmt->execute();
        echo json_encode(["success" => true, "message" => "Client updated successfully"]);
        exit();
    }

    // --- CREATE ---
    if (!$lead_guid || !$org_guid || !$start_date) {
        echo json_encode(["success" => false, "message" => "lead_guid, organization_guid and start_date are required"]);
        exit();
    }

    // Duplicate check
    $check = $conn->prepare("SELECT client_guid FROM clients WHERE lead_guid = ? AND organization_guid = ? AND is_active = 1");
    $check->bind_param("ss", $lead_guid, $org_guid);
    $check->execute();
    if ($check->get_result()->num_rows > 0) {
        echo json_encode(["success" => false, "message" => "A client already exists for this lead in this organization"]);
        exit();
    }

    $new_client_guid = generateGuid();
    $contract_path = null;

    if (isset($_FILES['contract_file']) && $_FILES['contract_file']['error'] === 0) {
        $uploadDir = __DIR__ . "/uploads/contracts/";
        if (!is_dir($uploadDir))
            mkdir($uploadDir, 0777, true);
        $fileName = time() . "_" . preg_replace("/[^a-zA-Z0-9\._-]/", "", $_FILES["contract_file"]["name"]);
        $targetFile = $uploadDir . $fileName;
        if (move_uploaded_file($_FILES["contract_file"]["tmp_name"], $targetFile)) {
            $contract_path = "uploads/contracts/" . $fileName;
        }
    }

    $stmt = $conn->prepare("INSERT INTO clients (client_guid, organization_guid, lead_guid, contract_file, start_date, status) VALUES (?, ?, ?, ?, ?, ?)");
    $stmt->bind_param("ssssss", $new_client_guid, $org_guid, $lead_guid, $contract_path, $start_date, $status);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Client created successfully", "client_guid" => $new_client_guid]);
    }
    else {
        echo json_encode(["success" => false, "message" => "Failed to create client"]);
    }
    exit();
}

// ==============================
// ROUTE: DELETE (soft delete)
// ==============================
if ($method === 'DELETE') {
    $data = json_decode(file_get_contents("php://input"), true);
    $client_guid = $data['client_guid'] ?? null;

    if (!$client_guid) {
        echo json_encode(["success" => false, "message" => "client_guid required"]);
        exit();
    }

    $stmt = $conn->prepare("UPDATE clients SET is_active = 0 WHERE client_guid = ?");
    $stmt->bind_param("s", $client_guid);
    $stmt->execute();
    echo json_encode(["success" => true, "message" => "Client deleted successfully"]);
    exit();
}

http_response_code(405);
echo json_encode(["success" => false, "message" => "Method not allowed"]);