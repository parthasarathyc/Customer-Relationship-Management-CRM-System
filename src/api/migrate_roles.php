<?php
require_once "config.php";

// 1. Rename 'Admin' to 'User' in roles table
$sql1 = "UPDATE roles SET role_name = 'User' WHERE role_name = 'Admin'";
if ($conn->query($sql1)) {
    echo "Roles updated: Admin -> User\n";
} else {
    echo "Error updating roles: " . $conn->error . "\n";
}

// 2. Add role_level column to super_admin table if not exists
$sql2 = "ALTER TABLE super_admin ADD COLUMN role_level INT DEFAULT 1";
if ($conn->query($sql2)) {
    echo "Added role_level to super_admin table\n";
} else {
    // Column might already exist
    echo "role_level might already exist in super_admin\n";
}

// 3. Update existing super_admin to role_level 1 (Admin)
$sql3 = "UPDATE super_admin SET role_level = 1";
if ($conn->query($sql3)) {
    echo "Existing super admins set to Role 1 (Admin)\n";
}

// 4. Add a new Super Admin (Role 0)
// Check if it already exists
$new_sa_email = "superadmin_level0@crm.com";
$check = $conn->query("SELECT * FROM super_admin WHERE email = '$new_sa_email'");
if ($check->num_rows === 0) {
    $guid = vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex(random_bytes(16)), 4));
    $pass = password_hash('SuperAdmin@123', PASSWORD_DEFAULT);
    $sql4 = "INSERT INTO super_admin (super_admin_guid, username, email, password, full_name, role_level) 
             VALUES ('$guid', 'superadmin0', '$new_sa_email', '$pass', 'Top Level Super Admin', 0)";
    if ($conn->query($sql4)) {
        echo "New Super Admin (Role 0) created: $new_sa_email / SuperAdmin@123\n";
    } else {
        echo "Error creating new Super Admin: " . $conn->error . "\n";
    }
} else {
    echo "New Super Admin already exists\n";
}

$conn->close();
?>
