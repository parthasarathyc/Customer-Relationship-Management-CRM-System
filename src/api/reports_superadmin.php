<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . "/config.php";
require_once __DIR__ . "/vendor/autoload.php";

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

// Verify Token
$allHeaders = getallheaders();
$authHeader = $allHeaders['Authorization'] ?? $allHeaders['authorization'] ?? '';
$token = "";

if (preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
    $token = $matches[1];
}

if (!$token) {
    http_response_code(401);
    echo json_encode(["success" => false, "error" => "Unauthorized"]);
    exit;
}

try {
    $decoded = JWT::decode($token, new Key($jwt_secret, $jwt_algorithm));
    if (strcasecmp($decoded->role, "Super Admin") !== 0 && strcasecmp($decoded->role, "Admin") !== 0) {
        http_response_code(403);
        echo json_encode(["success" => false, "error" => "Access denied. System Admin only."]);
        exit;
    }
} catch (Exception $e) {
    http_response_code(401);
    echo json_encode(["success" => false, "error" => "Invalid token"]);
    exit;
}

// 1. Role Scoping
$is_super_admin = (strcasecmp($decoded->role, "Super Admin") === 0);
$admin_guid = $conn->real_escape_string($decoded->user_guid);

$joinClause = "";
$whereClause = "1=1";
$distJoinUser = "";

$admin_filter = isset($_GET['adminId']) ? $conn->real_escape_string($_GET['adminId']) : '';
$user_filter = isset($_GET['userId']) ? $conn->real_escape_string($_GET['userId']) : '';
$range_filter = isset($_GET['range']) ? $conn->real_escape_string($_GET['range']) : 'All Time';

if (!$is_super_admin) {
    // Force tenant isolation
    $joinClause = "
        JOIN organizations o ON b.organization_guid = o.organization_guid
        JOIN users u ON o.user_guid = u.user_guid
    ";
    $distJoinUser = "JOIN users u ON o.user_guid = u.user_guid";
    $whereClause = "u.admin_guid = '$admin_guid'";
} else {
    // Super Admins join by default to permit filtering
    $joinClause = "
        JOIN organizations o ON b.organization_guid = o.organization_guid
        JOIN users u ON o.user_guid = u.user_guid
    ";
    $distJoinUser = "JOIN users u ON o.user_guid = u.user_guid";
    
    if ($admin_filter) {
        $whereClause .= " AND u.admin_guid = '$admin_filter'";
    }
}

if ($user_filter) {
    $whereClause .= " AND u.user_guid = '$user_filter'";
}

if ($range_filter === 'Today') {
    $whereClause .= " AND DATE(b.created_at) = CURDATE()";
} elseif ($range_filter === 'Month') {
    $whereClause .= " AND MONTH(b.created_at) = MONTH(CURDATE()) AND YEAR(b.created_at) = YEAR(CURDATE())";
} elseif ($range_filter === 'Year') {
    $whereClause .= " AND YEAR(b.created_at) = YEAR(CURDATE())";
}

// 1. Fetch Summary data (from budgets)
// Total Revenue
$res_paid = $conn->query("
    SELECT COALESCE(SUM(b.final_amount),0) 
    FROM budgets b
    $joinClause
    WHERE b.status IN ('Approved','Paid') AND $whereClause
");
$totalRevenue = $res_paid->fetch_row()[0];

// Pending Collections
$res_pending = $conn->query("
    SELECT COALESCE(SUM(b.final_amount),0) 
    FROM budgets b
    $joinClause
    WHERE b.status = 'Pending' AND $whereClause
");
$pendingCollections = $res_pending->fetch_row()[0];

// Total Admins (Role 0 and 1 from super_admin table)
if ($is_super_admin) {
    $res_admins = $conn->query("
        SELECT COUNT(*) 
        FROM super_admin
        WHERE (role = 0 OR role = 1) AND is_active = 1
    ");
    $totalAdmins = $res_admins->fetch_row()[0];
} else {
    $totalAdmins = 1; // Admin sees their own tenant count
}

// Active Projects = Total Budgets (real projects)
$res_projects = $conn->query("
    SELECT COUNT(*) 
    FROM budgets b
    $joinClause
    WHERE b.is_active = 1 AND $whereClause
");
$activeProjects = $res_projects->fetch_row()[0];

// 2. Revenue Distribution (By Organization)
$distribution = [];
$res_dist = $conn->query("
    SELECT o.company_name, 
           COALESCE(SUM(b.final_amount),0) as value 
    FROM budgets b
    JOIN organizations o ON b.organization_guid = o.organization_guid
    $distJoinUser
    WHERE b.status IN ('Approved','Paid') AND $whereClause
    GROUP BY o.organization_guid
");
if ($res_dist) {
    while ($row = $res_dist->fetch_assoc()) {
        $distribution[] = ["name" => $row['company_name'], "value" => (float) $row['value']];
    }
}

// 3. Revenue Trend (Weekly)
$trend = [];
$res_trend = $conn->query("
    SELECT 
        DATE_FORMAT(b.created_at, '%b %d') as day_name,
        COALESCE(SUM(b.final_amount),0) as total
    FROM budgets b
    $joinClause
    WHERE b.status IN ('Approved','Paid') AND $whereClause
    GROUP BY DATE(b.created_at)
    ORDER BY DATE(b.created_at)
");
if ($res_trend) {
    while ($row = $res_trend->fetch_assoc()) {
        $trend[] = ["name" => $row['day_name'], "value" => (float) $row['total']];
    }
}

// 4. Admin Performance
$performance = [];
$res_perf = $conn->query("
    SELECT 
        u.name,
        COUNT(b.budget_guid) as clients,
        COALESCE(SUM(b.final_amount),0) as revenue
    FROM budgets b
    JOIN organizations o ON b.organization_guid = o.organization_guid
    JOIN users u ON o.user_guid = u.user_guid
    WHERE b.status IN ('Approved','Paid') AND $whereClause
    GROUP BY u.user_guid
");
if ($res_perf) {
    while ($row = $res_perf->fetch_assoc()) {
        $performance[] = [
            "name" => $row['name'],
            "clients" => (int) $row['clients'],
            "revenue" => (float) $row['revenue'],
            "target" => rand(85, 115) . "%" // Mock target for now
        ];
    }
}
$currentYear = date("Y");
$currentMonth = date("F");
// Structured response
$reports = [

[
    "year" => $currentYear,
    "month" => $currentMonth,
        "summary" => [
            "totalRevenue" => "₹" . number_format($totalRevenue),
            "totalAdmins" => $totalAdmins,
            "pendingCollections" => "₹" . number_format($pendingCollections),
            "activeProjects" => $activeProjects
        ],
        "revenueDistribution" => !empty($distribution) ? $distribution : [],
        "revenueTrend" => !empty($trend) ? $trend : [],
        "performance" => $performance
    ]
];

// Append filter dropdown choices for Super Admin
$availableAdmins = [];

if ($is_super_admin) {
    $adminRes = $conn->query("SELECT super_admin_guid as id, full_name as name FROM super_admin WHERE role = 1 AND is_active = 1");
    if($adminRes) {
        while ($r = $adminRes->fetch_assoc()) $availableAdmins[] = $r;
    }
}

echo json_encode([
    "success" => true,
    "availableYears" => ["2026", "2025"],
    "availableMonths" => ["January", "February", "March", "April", "May", "June"],
    "availableAdmins" => $availableAdmins,
    "reports" => $reports
]);
?>