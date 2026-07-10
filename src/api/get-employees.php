<?php
// Standalone configuration to avoid 401/CORS issues
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Database Connection
require_once __DIR__ . "/config.php";


// Function to safely extract headers across different environments
function get_safe_headers() {
    if (function_exists('getallheaders')) return getallheaders();
    $headers = [];
    foreach ($_SERVER as $name => $value) {
        if (substr($name, 0, 5) == 'HTTP_') {
            $headers[str_replace(' ', '-', ucwords(strtolower(str_replace('_', ' ', substr($name, 5)))))] = $value;
        }
    }
    return $headers;
}

function getOrganizationGuid() {
    $headers = get_safe_headers();
    foreach ($headers as $key => $value) {
        if (strtolower($key) === 'organization-guid') {
            return $value;
        }
    }
    return null;
}

$organization_guid = getOrganizationGuid();

if (!$organization_guid) {
    http_response_code(400);
    echo json_encode(["success" => false, "error" => "Organization-Guid header missing"]);
    exit;
}

// Fetch active users linked to the explicit tenant
$sql = "
    SELECT u.user_guid AS guid, u.user_guid AS employee_guid, u.name AS employee_name, u.email, u.phone, r.role_name AS role
    FROM users u
    LEFT JOIN roles r ON u.role_guid = r.role_guid
    WHERE u.status = 'Active' AND u.is_active = 1 AND u.organization_guid = ?
    ORDER BY u.name ASC
";

$stmt = $conn->prepare($sql);
$stmt->bind_param("s", $organization_guid);
$stmt->execute();
$result = $stmt->get_result();

$employees = [];

if ($result && $result->num_rows > 0) {
    while($row = $result->fetch_assoc()) {
        $employees[] = $row;
    }
}

echo json_encode(["success" => true, "data" => $employees]);

$conn->close();
?>
