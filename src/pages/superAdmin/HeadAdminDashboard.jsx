import React, { useState, useMemo, useRef, useEffect } from "react";

import {
  Box,
  Grid,
  Typography,
  Card,
  CardContent,
  useTheme,
  TablePagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Avatar,
  Button,
} from "@mui/material";
import {
  SupervisedUserCircle as UserIcon,
  PersonOff as InactiveIcon,
  Delete as DeleteIcon,
  TrendingUp as TrendingUpIcon,
  AccessTime as AccessTimeIcon,
  NotificationsActive as AlertIcon,
  SystemUpdateAlt as SystemIcon,
} from "@mui/icons-material";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import adminUsersData from "../../data/adminUsers.json";
import adminActivitiesData from "../../data/adminActivities.json";
import systemSummaryData from "../../data/systemSummary.json";
import apiEndpoints from "../../apiconfig";
import SummaryCards from "../../components/SummaryCards";

const HeadAdminDashboard = () => {
  const theme = useTheme();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [activityPage, setActivityPage] = useState(0);
  const [activityRowsPerPage] = useState(3);
  const [filterStatus, setFilterStatus] = useState("All");
  const tableRef = useRef(null);
  const [loading, setLoading] = useState(true);

  const [admins, setAdmins] = useState([]);
  const [activities, setActivities] = useState([]);
  const [systemSummary, setSystemSummary] = useState({
    systemHealth: "100%",
    activeSessions: 0,
    totalLoginsToday: 0,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const user = JSON.parse(sessionStorage.getItem("crm_user"));
        if (!user || !user.token) return;

        const response = await fetch(`${apiEndpoints.superDashboard}`, {
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        });
        const data = await response.json();
        if (data.success) {
          setAdmins(data.admins || []);
          setActivities(data.activities || []);
          setSystemSummary(
            data.systemSummary || {
              systemHealth: "100%",
              activeSessions: 0,
              totalLoginsToday: 0,
            },
          );
        }
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const scrollToTable = () => {
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Calculate Statistics
  const totalAdmins = admins.filter((a) => !a.isDeleted).length;
  const activeAdmins = admins.filter(
    (a) => a.status === "Active" && !a.isDeleted,
  ).length;
  const inactiveAdmins = admins.filter(
    (a) => a.status === "Inactive" && !a.isDeleted,
  ).length;
  const adminStatusData = [
    { name: "Active", value: activeAdmins },
    { name: "Inactive", value: inactiveAdmins },
  ];

  const STATUS_COLORS = [
    theme.palette.success.main,
    theme.palette.warning.main,
  ];

  // Filter Logic
  const filteredAdmins = admins.filter((admin) => {
    if (filterStatus === "All") return !admin.isDeleted;
    if (filterStatus === "Deleted") return admin.isDeleted;
    if (filterStatus === "Today") {
      if (!admin.lastLogin) return false;
      const today = new Date().toLocaleDateString();
      const loginDate = new Date(admin.lastLogin).toLocaleDateString();
      return today === loginDate && !admin.isDeleted;
    }
    return admin.status === filterStatus && !admin.isDeleted;
  });

  // Pagination Logic
  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  // Chart Data Preparation
  const adminGrowthData = useMemo(() => {
    const data = {};
    admins.forEach((admin) => {
      const date = new Date(admin.createdDate).toLocaleString("default", {
        month: "short",
      });
      data[date] = (data[date] || 0) + 1;
    });
    return Object.keys(data).map((date) => ({
      name: date,
      admins: data[date],
    }));
  }, [admins]);

  // Last Login Logic
  const lastLoginAdmin = useMemo(() => {
    const sorted = [...admins].sort(
      (a, b) => new Date(b.lastLogin || 0) - new Date(a.lastLogin || 0),
    );
    return sorted[0];
  }, [admins]);

  // Long Inactive Admins (> 1 week)
  const longInactiveAdmins = useMemo(() => {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    return admins.filter(
      (a) => a.lastLogin && new Date(a.lastLogin) < oneWeekAgo && !a.isDeleted,
    );
  }, [admins]);

  // Styled Components for consistent look
  // const StatCard = ({
  //   title,
  //   value,
  //   icon,
  //   color,
  //   onClick,
  //   isSelected,
  //   subtitle,
  // }) => (
  //   <Card
  //     onClick={onClick}
  //     elevation={0}
  //     sx={{
  //       height: "100%",
  //       cursor: "pointer",
  //       transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
  //       border: isSelected ? `2px solid ${color}` : "1px solid #e2e8f0",
  //       borderRadius: { xs: "16px", md: "20px" },
  //       boxShadow: isSelected ? `0 8px 24px ${color}30` : "none",
  //       bgcolor: "#fff",
  //       "&:hover": {
  //         transform: "translateY(-4px)",
  //         boxShadow: `0 12px 32px ${color}20`,
  //         borderColor: color,
  //       },
  //     }}
  //   >
  //     <CardContent
  //       sx={{
  //         p: { xs: 2, md: 2.5 },
  //         "&:last-child": { pb: { xs: 2, md: 2.5 } },
  //       }}
  //     >
  //       <Box
  //         sx={{
  //           display: "flex",
  //           justifyContent: "space-between",
  //           alignItems: "flex-start",
  //         }}
  //       >
  //         <Box sx={{ minWidth: 0 }}>
  //           <Typography
  //             variant="body2"
  //             sx={{
  //               color: "#64748b",
  //               fontWeight: 600,
  //               mb: 0.5,
  //               fontSize: "0.8rem",
  //             }}
  //           >
  //             {title}
  //           </Typography>
  //           <Typography
  //             variant="h4"
  //             sx={{
  //               fontWeight: 800,
  //               color: "#1e293b",
  //               fontSize: { xs: "1.5rem", md: "1.75rem" },
  //               lineHeight: 1.2,
  //             }}
  //           >
  //             {value}
  //           </Typography>
  //           {subtitle && (
  //             <Typography
  //               variant="caption"
  //               sx={{ color: "#94a3b8", mt: 0.5, display: "block" }}
  //             >
  //               {subtitle}
  //             </Typography>
  //           )}
  //         </Box>
  //         <Box
  //           sx={{
  //             p: 1.2,
  //             borderRadius: "12px",
  //             bgcolor: `${color}15`,
  //             color: color,
  //             display: "flex",
  //             flexShrink: 0,
  //           }}
  //         >
  //           {icon}
  //         </Box>
  //       </Box>
  //     </CardContent>
  //   </Card>
  // );

  if (loading) {
    return <Box sx={{ p: 4 }}>Loading...</Box>;
  }

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, minHeight: "calc(100dvh - 96px)" }}>
      {/* Header Section */}
      <Box sx={{ mb: 5 }}>
        <Typography
          variant="h4"
          sx={{
            fontWeight: 800,
            color: "#1e293b",
            mb: 1,
            letterSpacing: "-0.02em",
            fontSize: { xs: "1.5rem", md: "2rem" },
          }}
        >
          System Management Dashboard
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Overview of system users and platform health
        </Typography>
      </Box>

      {/* KPI Cards */}
      <SummaryCards
        items={[
          {
            title: "Total Users",
            value: totalAdmins,
            icon: <UserIcon />,
            color: theme.palette.primary.main,
            onClick: () => {
              setFilterStatus("All");
              scrollToTable();
            },
          },
          {
            title: "Active Users",
            value: activeAdmins,
            icon: <TrendingUpIcon />,
            color: theme.palette.success.main,
            onClick: () => {
              setFilterStatus("Active");
              scrollToTable();
            },
          },
          {
            title: "Inactive Users",
            value: inactiveAdmins,
            icon: <InactiveIcon />,
            color: theme.palette.warning.main,
            onClick: () => {
              setFilterStatus("Inactive");
              scrollToTable();
            },
          },
          // {
          //   title: "Deleted Admins",
          //   value: deletedAdmins,
          //   icon: <DeleteIcon />,
          //   color: theme.palette.error.main,
          //   onClick: () => {
          //     setFilterStatus("Deleted");
          //     scrollToTable();
          //   },
          // },
          {
            title: "Last Login",
            value: lastLoginAdmin?.name || "N/A",
            icon: <AccessTimeIcon />,
            color: theme.palette.info.main,
            onClick: () => {
              setFilterStatus("Today");
              scrollToTable();
            },
          },
        ]}
      />

      {/* Charts Section */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
          gap: 3,
          mb: 5,
        }}
      >
        {/* Admin Growth Trend */}
        <Card
          elevation={0}
          sx={{
            borderRadius: { xs: "16px", md: "24px" },
            border: "1px solid #e2e8f0",
            height: "100%",
          }}
        >
          <CardContent sx={{ p: { xs: 2, md: 3 } }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
              User Growth Trend
            </Typography>
            <Box sx={{ height: 300, width: "100%" }}>
              {adminGrowthData.length > 0 ? (
                <ResponsiveContainer>
                  <AreaChart data={adminGrowthData}>
                    <defs>
                      <linearGradient
                        id="colorAdmins"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#3b82f6"
                          stopOpacity={0.2}
                        />
                        <stop
                          offset="95%"
                          stopColor="#3b82f6"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e2e8f0"
                    />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b" }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b" }}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "none",
                        boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="admins"
                      stroke="#3b82f6"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorAdmins)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <Box
                  sx={{
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#94a3b8",
                    textAlign: "center",
                  }}
                >
                  <Typography fontWeight={500}>
                    No admin growth data found
                  </Typography>
                </Box>
              )}
            </Box>
          </CardContent>
        </Card>
        {/* Admin Status Distribution */}
        <Card
          elevation={0}
          sx={{
            borderRadius: { xs: "16px", md: "24px" },
            border: "1px solid #e2e8f0",
            height: "100%",
          }}
        >
          <CardContent sx={{ p: { xs: 2, md: 3 } }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
              User Status Distribution
            </Typography>

            <Box
              sx={{
                height: 300,
                width: "100%",
                display: "flex",
                flexDirection: { xs: "column", md: "row" },
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
              }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={adminStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {adminStatusData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={STATUS_COLORS[index % STATUS_COLORS.length]}
                      />
                    ))}
                  </Pie>

                  <RechartsTooltip />
                </PieChart>
              </ResponsiveContainer>
              <Box
                sx={{
                  display: "flex",
                  flexDirection: { xs: "row", md: "column" },
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 1.5,
                  flexWrap: "wrap",
                }}
              >
                {adminStatusData.map((item, index) => (
                  <Chip
                    key={item.name}
                    label={`${item.name}: ${item.value}`}
                    sx={{
                      bgcolor: STATUS_COLORS[index],
                      color: "#fff",
                      fontWeight: 600,
                    }}
                  />
                ))}
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Admin Management Section */}
      <Card
        ref={tableRef}
        elevation={0}
        sx={{
          mb: 5,
          borderRadius: { xs: "16px", md: "24px" },
          boxShadow: "0 6px 24px rgba(0,0,0,0.06)",
          border: "1px solid rgba(241, 245, 249, 0.5)",
          overflow: "hidden",
          p: { xs: 1.5, sm: 2, md: 3 },
          bgcolor: "#fff",
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 2,
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {filterStatus === "Today"
              ? "Today's Logins"
              : filterStatus === "Deleted"
                ? "Deleted Users"
                : "User Directory"}
          </Typography>
          <Chip
            label={`${filteredAdmins.length} Records`}
            size="small"
            sx={{ fontWeight: 600 }}
          />
        </Box>
        <Box
          sx={{
            borderRadius: { xs: "12px", md: "16px" },
            overflow: "hidden",
            border: "1px solid #f1f5f9",
          }}
        >
          <TableContainer>
            <Table>
              <TableHead sx={{ bgcolor: "#f8fafc" }}>
                <TableRow>
                  {/* <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>
                    Admin ID
                  </TableCell> */}
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>
                    Name
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>
                    Email
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>
                    Role
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>
                    Created Date
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>
                    Status
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredAdmins
                  .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                  .map((admin) => (
                    <TableRow
                      key={admin.id}
                      hover
                      sx={{
                        "&:last-child td, &:last-child th": { border: 0 },
                        transition: "background-color 0.2s",
                      }}
                    >
                      {/* <TableCell
                        sx={{ fontWeight: 500, color: "text.primary" }}
                      >
                        {admin.id}
                      </TableCell> */}
                      <TableCell>
                        <Box
                          sx={{ display: "flex", alignItems: "center", gap: 2 }}
                        >
                          <Avatar
                            sx={{
                              width: 32,
                              height: 32,
                              bgcolor: theme.palette.primary.light,
                              fontSize: "0.875rem",
                            }}
                          >
                            {admin.name.charAt(0)}
                          </Avatar>
                          <Typography variant="body2" fontWeight={500}>
                            {admin.name}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>{admin.email}</TableCell>
                      <TableCell>
                        <Chip
                          label={admin.role}
                          size="small"
                          variant="outlined"
                          sx={{ borderRadius: "6px" }}
                        />
                      </TableCell>
                      <TableCell>
                        {new Date(admin.createdDate).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={admin.isDeleted ? "Deleted" : admin.status}
                          size="small"
                          sx={{
                            fontWeight: 600,
                            borderRadius: "6px",
                            bgcolor: admin.isDeleted
                              ? `${theme.palette.error.main}15`
                              : admin.status === "Active"
                                ? `${theme.palette.success.main}15`
                                : `${theme.palette.warning.main}15`,
                            color: admin.isDeleted
                              ? theme.palette.error.dark
                              : admin.status === "Active"
                                ? theme.palette.success.dark
                                : theme.palette.warning.dark,
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                {filteredAdmins.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 8 }}>
                      <Typography color="text.secondary">
                        No admins found for current filter.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={filteredAdmins.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </Card>

      {/* Monitoring Section */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
          gap: 3,
          mb: 5,
        }}
      >
        {/* System Summary Card */}
        <Card
          elevation={0}
          sx={{
            borderRadius: { xs: "16px", md: "24px" },
            border: "1px solid #e2e8f0",
            height: "100%",
            bgcolor: "#1e293b",
            color: "white",
          }}
        >
          <CardContent sx={{ p: 3 }}>
            <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
              <SystemIcon sx={{ mr: 2, fontSize: 28, opacity: 0.8 }} />
              <Typography variant="h6" sx={{ fontWeight: 700, color: "white" }}>
                System Summary
              </Typography>
            </Box>

            <Box sx={{ mb: 4, mt: 1 }}>
              <Typography
                variant="caption"
                sx={{
                  opacity: 0.7,
                  textTransform: "uppercase",
                  letterSpacing: "1px",
                }}
              >
                System Health
              </Typography>
              <Typography
                variant="h4"
                sx={{ fontWeight: 700, color: "#4ade80" }}
              >
                {systemSummary.systemHealth}
              </Typography>
            </Box>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 3,
              }}
            >
              <Box>
                <Typography
                  variant="caption"
                  sx={{
                    opacity: 0.7,
                    textTransform: "uppercase",
                    letterSpacing: "1px",
                  }}
                >
                  Active Sessions
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 600 }}>
                  {systemSummary.activeSessions}
                </Typography>
              </Box>
              <Box>
                <Typography
                  variant="caption"
                  sx={{
                    opacity: 0.7,
                    textTransform: "uppercase",
                    letterSpacing: "1px",
                  }}
                >
                  Logins Today
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 600 }}>
                  {systemSummary.totalLoginsToday}
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>

        {/* Activity Feed */}
        <Card
          elevation={0}
          sx={{
            borderRadius: { xs: "16px", md: "24px" },
            border: "1px solid #e2e8f0",
            height: "100%",
          }}
        >
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Recent Activities
            </Typography>
            {activities.length > 0 ? (
              <>
                {activities
                  .slice(
                    activityPage * activityRowsPerPage,
                    activityPage * activityRowsPerPage + activityRowsPerPage,
                  )
                  .map((activity, index) => (
                    <Box
                      key={index}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 2,
                        py: 1.5,
                        borderBottom:
                          index < activityRowsPerPage - 1
                            ? "1px solid #f1f5f9"
                            : "none",
                      }}
                    >
                      <Avatar
                        sx={{
                          width: 36,
                          height: 36,
                          fontSize: "0.875rem",
                          bgcolor: theme.palette.primary.light,
                        }}
                      >
                        {activity.adminName
                          ? activity.adminName.charAt(0)
                          : "?"}
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={500} noWrap>
                          {activity.action}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {activity.adminName} • {activity.raw_time}
                        </Typography>
                      </Box>
                    </Box>
                  ))}
                <TablePagination
                  component="div"
                  count={activities.length}
                  rowsPerPage={activityRowsPerPage}
                  page={activityPage}
                  onPageChange={(e, newPage) => setActivityPage(newPage)}
                  rowsPerPageOptions={[]}
                  sx={{
                    borderTop: "1px solid #f1f5f9",
                    ".MuiTablePagination-toolbar": {
                      minHeight: "48px",
                      px: 1,
                    },
                    ".MuiTablePagination-selectLabel, .MuiInputBase-root": {
                      display: "none",
                    },
                  }}
                />
              </>
            ) : (
              <Typography
                color="text.secondary"
                sx={{ py: 4, textAlign: "center" }}
              >
                No recent activities.
              </Typography>
            )}
          </CardContent>
        </Card>
      </Box>

      {/* Inactive Admin Warning */}
      {/* {longInactiveAdmins.length > 0 && (
        <Card
          elevation={0}
          sx={{
            borderRadius: { xs: "16px", md: "24px" },
            border: `1px solid ${theme.palette.warning.light}`,
            bgcolor: `${theme.palette.warning.main}08`,
          }}
        >
          <CardContent sx={{ p: 3 }}>
            <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
              <AlertIcon
                sx={{
                  mr: 2,
                  color: theme.palette.warning.main,
                  fontSize: 28,
                }}
              />
              <Typography
                variant="h6"
                sx={{ fontWeight: 700, color: theme.palette.warning.dark }}
              >
                Inactive Admin Warning
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              The following admins haven't logged in for over a week:
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {longInactiveAdmins.map((admin) => (
                <Chip
                  key={admin.id}
                  label={`${admin.name} (${new Date(admin.lastLogin).toLocaleDateString()})`}
                  size="small"
                  sx={{
                    fontWeight: 500,
                    bgcolor: `${theme.palette.warning.main}15`,
                    color: theme.palette.warning.dark,
                    borderRadius: "8px",
                  }}
                />
              ))}
            </Box>
          </CardContent>
        </Card>
      )} */}
    </Box>
  );
};

export default HeadAdminDashboard;
