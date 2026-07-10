<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST");
header("Access-Control-Allow-Headers: Content-Type");

require_once 'config.php';

$method = $_SERVER['REQUEST_METHOD'];

/*
--------------------------------
GET USER PROFILE
--------------------------------
Example:
user_profile.php?user_guid=xxx
*/
if ($method === "GET") {

    $user_guid = $_GET['user_guid'] ?? '';

    if (!$user_guid) {
        echo json_encode([
            "success" => false,
            "message" => "User GUID required"
        ]);
        exit;
    }

   $stmt = $conn->prepare("SELECT user_guid,name,email, last_login,created_at FROM users WHERE user_guid=?");
    $stmt->bind_param("s", $user_guid);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        $user = $result->fetch_assoc();

        echo json_encode([
            "success" => true,
            "data" => $user
        ]);
    } else {
        echo json_encode([
            "success" => false,
            "message" => "User not found"
        ]);
    }
}

/*
--------------------------------
UPDATE USER PROFILE
--------------------------------
*/
if ($method === "POST") {

    $data = json_decode(file_get_contents("php://input"), true);

    $user_guid = $data['user_guid'] ?? '';
    $name      = $data['name'] ?? '';
    $email     = $data['email'] ?? '';

    if (!$user_guid || !$name || !$email) {
        echo json_encode([
            "success" => false,
            "message" => "Missing required fields"
        ]);
        exit;
    }

    $stmt = $conn->prepare("UPDATE users SET name=?, email=? WHERE user_guid=?");
    $stmt->bind_param("sss", $name, $email, $user_guid);

    if ($stmt->execute()) {

        echo json_encode([
            "success" => true,
            "message" => "Profile updated successfully"
        ]);

    } else {

        echo json_encode([
            "success" => false,
            "message" => "Update failed"
        ]);
    }
}

$conn->close();
?>