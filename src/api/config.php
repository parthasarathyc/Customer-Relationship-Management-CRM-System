<?php
// CORS HEADERS
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

$host = "localhost";
$user = "root";
$password = "";
$dbname = "crm";

//$host = "localhost";
// $user = "u831820240_clientcrm";
// $password = "Elc@150901";
// $dbname = "u831820240_clientcrm";

$jwt_secret = "hotalmanagement_150901";
$jwt_algorithm = "HS256";

$conn = new mysqli($host, $user, $password, $dbname);

if ($conn->connect_error) {
    die(json_encode(["status" => "error", "message" => "DB Connection Failed"]));
}

?>