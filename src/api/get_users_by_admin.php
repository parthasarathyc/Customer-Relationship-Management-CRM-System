<?php
// CORS Headers
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization, Organization-Guid");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . "/config.php";
require_once __DIR__ . "/middleware.php";

$token = getBearerToken();
$validation = validateJWTAndGetGuid($token);

if (!$validation['success']) {
    http_response_code(401);
    echo json_encode(["success" => false, "message" => "Invalid token"]);
    exit;
}

$decoded = $validation['data'];
$is_super_admin = (strcasecmp($decoded->role, "Super Admin") === 0);

if (!$is_super_admin) {
    http_response_code(403);
    echo json_encode(["success" => false, "message" => "Forbidden: Super Admin access required"]);
    exit;
}

$admin_id = isset($_GET['adminId']) ? $conn->real_escape_string($_GET['adminId']) : null;

if (!$admin_id) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "adminId query parameter is required"]);
    exit;
}

// Fetch only active users mapped to the requested admin
$sql = "
    SELECT u.user_guid as id, u.name 
    FROM users u 
    LEFT JOIN roles r ON u.role_guid = r.role_guid 
    WHERE LOWER(r.role_name) = 'user' 
      AND u.is_active = 1 
      AND u.status = 'Active' 
      AND u.admin_guid = ?
    ORDER BY u.name ASC
";

if($stmt = $conn->prepare($sql)) {
    $stmt->bind_param("s", $admin_id);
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
} else {
    echo json_encode([
        "success" => false,
        "error" => "Internal SQL Error"
    ]);
    $conn->close();
}
?>
