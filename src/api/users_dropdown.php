<?php

error_reporting(E_ALL);
ini_set('display_errors', 1);

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization, Organization-Guid");
header("Access-Control-Allow-Methods: GET, OPTIONS");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . "/config.php";
require_once __DIR__ . "/middleware.php";

/* ===============================
   GET ORGANIZATION GUID
================================ */

function getOrganizationGuid()
{
    $headers = getallheaders();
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
    echo json_encode([
        "success" => false,
        "message" => "Organization-Guid header missing"
    ]);
    exit;
}

/* ===============================
   VALIDATE TOKEN
================================ */

$token = getBearerToken();
$validation = validateJWTAndGetGuid($token);

if (!$validation['success']) {
    http_response_code(401);
    echo json_encode([
        "success" => false,
        "message" => "Invalid token"
    ]);
    exit;
}

/* ===============================
   FETCH USERS BY ORGANIZATION
================================ */

$stmt = $conn->prepare("
    SELECT u.user_guid, u.name, r.role_name AS role
    FROM users u
    LEFT JOIN roles r ON u.role_guid = r.role_guid
    WHERE u.is_active = 1
      AND u.organization_guid = ?
    ORDER BY u.name
");

$stmt->bind_param("s", $organization_guid);
$stmt->execute();

$result = $stmt->get_result();

$data = [];

while ($row = $result->fetch_assoc()) {
    $data[] = $row;
}

$stmt->close();
$conn->close();

echo json_encode([
    "success" => true,
    "data" => $data
]);
