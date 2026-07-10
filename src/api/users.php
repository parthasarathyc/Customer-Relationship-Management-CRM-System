<?php
ob_start(); // Catch any accidental output

/* ============================================
   FIX 1: CORS HEADERS (CRITICAL)
============================================ */

header("Content-Type: application/json; charset=UTF-8");

header("Access-Control-Allow-Origin: *");

header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");

/* FIX: add Organization-Guid */
header("Access-Control-Allow-Headers: Content-Type, Authorization, Organization-Guid");


/* ============================================
   FIX 2: PREFLIGHT EXIT
============================================ */

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS')
{
    http_response_code(200);
    exit;
}



/* ============================================
   REQUIRE
============================================ */

require_once __DIR__ . "/config.php";
require_once __DIR__ . "/vendor/autoload.php";

use Firebase\JWT\JWT;
use Firebase\JWT\Key;



/* ============================================
   FIX 3: SAFE TOKEN EXTRACTION
============================================ */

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

function getBearerToken()
{
    $headers = get_safe_headers();
    foreach ($headers as $key => $value)
    {
        if (strtolower($key) === 'authorization')
        {
            if (preg_match('/Bearer\s(\S+)/', $value, $matches))
            {
                return $matches[1];
            }
        }
    }
    return null;
}



/* ============================================
   VERIFY TOKEN
============================================ */

$token = getBearerToken();


if (!$token)
{

    http_response_code(401);

    echo json_encode([

        "success"=>false,

        "error"=>"Token missing"

    ]);

    exit;

}



try
{
    if (class_exists('Firebase\JWT\Key')) {
        $decoded = JWT::decode($token, new Key($jwt_secret, $jwt_algorithm));
    } else {
        // Fallback for older php-jwt versions
        // In some older versions, the 2nd arg is the key (string)
        $decoded = JWT::decode($token, $jwt_secret, array($jwt_algorithm));
    }
}
catch(Exception $e)
{

    http_response_code(401);

    echo json_encode([

        "success"=>false,

        "error"=>"Invalid Token"

    ]);

    exit;

}



/* ============================================
   FIX 4: ORGANIZATION HEADER SAFE
============================================ */

function getOrganizationGuid()
{
    $headers = get_safe_headers();
    foreach($headers as $key=>$value)
    {
        if(strtolower($key)=="organization-guid")
        {
            return $value;
        }
    }
    return null;
}


$organization_guid=getOrganizationGuid();



/* ============================================
   ROLE CHECK
============================================ */

if (!isset($decoded->role_level) || $decoded->role_level > 2) {
    http_response_code(403);
    echo json_encode([
        "success" => false,
        "error" => "Only Admin and Super Admin allowed"
    ]);
    exit;
}



/* ============================================
   METHOD SWITCH
============================================ */

$method=$_SERVER['REQUEST_METHOD'];



switch($method)
{

case "GET":

try {
    handleGet($conn,$decoded,$organization_guid);
} catch (Throwable $e) {
    ob_clean();
    echo json_encode([
        "success" => false,
        "error" => "PHP Fatal Error: " . $e->getMessage(),
        "file" => $e->getFile(),
        "line" => $e->getLine()
    ]);
    exit;
}

break;


case "POST":

handleUpdate($conn,$decoded);

break;


case "PUT":

handleUpdate($conn,$decoded);

break;


case "DELETE":

handleDelete($conn,$decoded);

break;


default:

http_response_code(405);

echo json_encode([

"success"=>false,

"error"=>"Method not allowed"

]);

break;

}





/* ============================================
   GET USERS
============================================ */

function handleGet($conn, $decoded, $organization_guid)
{

    $is_super_admin = isset($decoded->role_level) && $decoded->role_level === 0;
    $is_system_admin = isset($decoded->role_level) && $decoded->role_level <= 1;
    $logged_admin_guid = $decoded->admin_guid ?? $decoded->user_guid;

    $stmt = null;

    if ($is_system_admin && !$organization_guid) {
        $input_sa_guid = $_GET['super_admin_guid'] ?? null;

        if ($is_super_admin && !$input_sa_guid) {
            // Super Admin sees everything globally
            $stmt = $conn->prepare("
                SELECT u.*, r.role_name, sa.full_name AS admin_name
                FROM users u
                LEFT JOIN roles r ON u.role_guid = r.role_guid
                LEFT JOIN super_admin sa ON u.admin_guid = sa.super_admin_guid COLLATE utf8mb4_general_ci
                ORDER BY u.id DESC
            ");
        } else {
            // System Admin or specific Admin view
            $target_guid = $input_sa_guid ?? $logged_admin_guid;
            $stmt = $conn->prepare("
                SELECT u.*, r.role_name, sa.full_name AS admin_name
                FROM users u
                LEFT JOIN roles r ON u.role_guid = r.role_guid
                LEFT JOIN super_admin sa ON u.admin_guid = sa.super_admin_guid COLLATE utf8mb4_general_ci
                WHERE u.admin_guid = ?
                ORDER BY u.id DESC
            ");
            $stmt->bind_param("s", $target_guid);
        }
    } else {
        // Restricted to own organization
        $stmt = $conn->prepare("
            SELECT u.*, r.role_name, sa.full_name AS admin_name
            FROM users u
            LEFT JOIN roles r ON u.role_guid = r.role_guid
            LEFT JOIN super_admin sa ON u.admin_guid = sa.super_admin_guid COLLATE utf8mb4_general_ci
            WHERE u.organization_guid = ?
            ORDER BY u.id DESC
        ");
        $stmt->bind_param("s", $organization_guid);
    }

    if (!$stmt) {
        echo json_encode(["success" => false, "error" => "Internal SQL Error: " . $conn->error]);
        exit;
    }

    $stmt->execute();
    $result = $stmt->get_result();
    $data = [];

    while ($row = $result->fetch_assoc()) {
        $data[] = $row;
    }

    ob_clean(); // Discard any warnings/garbage before outputting JSON
    echo json_encode([
        "success" => true,
        "data" => $data
    ]);
}



/* ============================================
   UPDATE USER
============================================ */

function handleUpdate($conn,$decoded)
{


$input=json_decode(file_get_contents("php://input"),true);


$user_guid=$input['user_guid']??null;


if(!$user_guid)
{

http_response_code(400);

echo json_encode([

"success"=>false,

"error"=>"User GUID missing"

]);

return;

}



$stmt=$conn->prepare("

UPDATE users

SET name=?,

email=?,status=?, is_active=?

WHERE user_guid=?

");

$status = $input['is_active'] == 1 ? "Active" : "Inactive";
$stmt->bind_param(
"sssis",
$input['name'],
$input['email'],
$status,
$input['is_active'],
$user_guid
);


$stmt->execute();


echo json_encode([

"success"=>true,

"message"=>"Updated"

]);


}




/* ============================================
   DELETE USER
============================================ */

function handleDelete($conn,$decoded)
{


$input=json_decode(file_get_contents("php://input"),true);


$user_guid=$input['user_guid']??null;


if(!$user_guid)
{

http_response_code(400);

echo json_encode([

"success"=>false,

"error"=>"User GUID missing"

]);

return;

}



$stmt=$conn->prepare("

DELETE FROM users

WHERE user_guid=?

");


$stmt->bind_param("s",$user_guid);


$stmt->execute();


echo json_encode([

"success"=>true,

"message"=>"Deleted"

]);


}

?>
