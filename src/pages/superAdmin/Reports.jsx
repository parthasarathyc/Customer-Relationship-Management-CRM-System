import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Button,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  useTheme,
  Card,
  CardContent,
  alpha,
  Divider,
  Grid,
  Skeleton,
  useMediaQuery,
  MenuItem,
  TablePagination,
} from "@mui/material";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";
import {
  Search as SearchIcon,
  Download as DownloadIcon,
  FilterList as FilterIcon,
  TrendingUp as TrendingUpIcon,
  Group as GroupIcon,
  AccountBalanceWallet as WalletIcon,
  Assignment as ProjectIcon,
  AdminPanelSettings as AdminIcon,
  Person as PersonIcon,
  RestartAlt as ResetIcon,
  CheckCircle as ApplyIcon,
  CalendarMonth as CalendarIcon,
} from "@mui/icons-material";

// Reusable components
import PageContainer from "../../components/PageContainer";
import DataTableCard from "../../components/DataTableCard";
import SummaryCards from "../../components/SummaryCards";
import LoadingSpinner from "../../components/LoadingSpinner";
import apiEndpoints from "../../apiconfig";

const Reports = () => {
  const theme = useTheme();

  const crmUser = JSON.parse(sessionStorage.getItem("crm_user") || "{}");
  const isSuperAdmin =
    crmUser?.role_level === 0 ||
    String(crmUser?.role).toLowerCase() === "super admin";

  const [loading, setLoading] = useState(true);
  const [tempFilter, setTempFilter] = useState({
    adminId: "",
    userId: "",
    range: "All Time",
  });
  const [dropdownUsers, setDropdownUsers] = useState([]);
  const [allData, setAllData] = useState(null);
  const [activeData, setActiveData] = useState(null);
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const COLORS = ["#00C49F", "#3b82f6", "#FFBB28", "#FF8042", "#8b5cf6"];
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };
  const fetchReports = async (filters) => {
    try {
      setLoading(true);
      const user = JSON.parse(sessionStorage.getItem("crm_user"));
      if (!user || !user.token) {
        setLoading(false);
        return;
      }

      const params = new URLSearchParams();
      if (isSuperAdmin) {
        if (filters.adminId) params.append("adminId", filters.adminId);
        if (filters.userId) params.append("userId", filters.userId);
        if (filters.range) params.append("range", filters.range);
      }

      const url = `${apiEndpoints.reportsSuperAdmin}?${params.toString()}`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      if (!response.ok) {
        setAllData(null);
        setActiveData(null);
        return;
      }

      const data = await response.json();
      if (data.success && data.reports) {
        setAllData(data);
        setActiveData(data.reports[0] || null);
      } else {
        setAllData(null);
        setActiveData(null);
      }
    } catch (error) {
      console.error("Error fetching reports:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports(tempFilter);
    // eslint-disable-next-line
  }, []);

  const handleApplyFilters = () => {
    fetchReports(tempFilter);
  };

  const handleResetFilters = () => {
    const defaultFilters = {
      adminId: "",
      userId: "",
      range: "All Time",
    };
    setTempFilter(defaultFilters);
    setDropdownUsers([]);
    fetchReports(defaultFilters);
  };

  if (loading) return <LoadingSpinner loading={true} mode="centered" />;
  const noData = !activeData;

  const revenueDistribution = activeData?.revenueDistribution || [];
  const validDistribution = revenueDistribution.filter(
    (d) => Number(d.value) > 0,
  );
  const revenueTrend = activeData?.revenueTrend || [];
  const performance = activeData?.performance || [];

  const summaryItems = noData
    ? []
    : [
        {
          title: "Total Revenue",
          value: activeData.summary.totalRevenue,
          icon: <TrendingUpIcon />,
          color: "#f59e0b",
        },
        {
          title: "Total Admins",
          value: activeData.summary.totalAdmins,
          icon: <GroupIcon />,
          color: "#3b82f6",
        },
        {
          title: "Pending Collections",
          value: activeData.summary.pendingCollections,
          icon: <WalletIcon />,
          color: "#8b5cf6",
        },
        {
          title: "Active Projects",
          value: activeData.summary.activeProjects || "0",
          icon: <ProjectIcon />,
          color: "#10b981",
        },
      ];

  return (
    <PageContainer
      title="Reports & Analytics"
      subtitle="Side-by-side performance insights and visualization."
      action={
        <Button
          variant="contained"
          startIcon={<DownloadIcon />}
          sx={{ borderRadius: "10px", backgroundColor: "#3e2929" }}
        >
          Download Report
        </Button>
      }
    >
      <SummaryCards items={summaryItems} />

      {isSuperAdmin && (
        <Paper
          sx={{
            p: 1.5,
            mb: 4,
            borderRadius: "12px",
            border: "1px solid #e2e8f0",
            backgroundColor: "#fff",
            position: "relative",
            zIndex: 2,
          }}
          elevation={0}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              alignItems: { xs: "stretch", md: "center" },
              gap: 2,
            }}
          >
            {/* Compact Title Icon */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                minWidth: "fit-content",
              }}
            >
              <FilterIcon color="primary" fontSize="small" />
              <Typography
                variant="body2"
                fontWeight={700}
                color="text.secondary"
                sx={{ whiteSpace: "nowrap" }}
              >
                FILTERS
              </Typography>
            </Box>

            <Divider
              orientation="vertical"
              flexItem
              sx={{ display: { xs: "none", md: "block" } }}
            />

            {/* Filters and Buttons Row */}
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 2,
                flexGrow: 1,
              }}
            >
              {/* Admin Dropdown */}
              <Box sx={{ minWidth: 200, flex: 1 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Admin"
                  value={tempFilter.adminId}
                  InputProps={{
                    startAdornment: (
                      <AdminIcon
                        fontSize="inherit"
                        sx={{ mr: 1, color: "text.secondary" }}
                      />
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: "8px" } }}
                  onChange={async (e) => {
                    const newAdminId = e.target.value;
                    setTempFilter({
                      ...tempFilter,
                      adminId: newAdminId,
                      userId: "",
                    });

                    if (!newAdminId) {
                      setDropdownUsers([]);
                      return;
                    }

                    try {
                      const user = JSON.parse(sessionStorage.getItem("crm_user"));
                      const res = await fetch(
                        `${apiEndpoints.getUsersByAdmin}?adminId=${newAdminId}`,
                        {
                          headers: { Authorization: `Bearer ${user.token}` },
                        },
                      );
                      const dt = await res.json();
                      if (dt.success) {
                        setDropdownUsers(dt.data || []);
                      } else {
                        setDropdownUsers([]);
                      }
                    } catch (err) {
                      setDropdownUsers([]);
                    }
                  }}
                >
                  <MenuItem value="">All Admins</MenuItem>
                  {allData?.availableAdmins?.map((a) => (
                    <MenuItem key={a.id} value={a.id}>
                      {a.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>

              {/* User Dropdown */}
              <Box sx={{ minWidth: 200, flex: 1 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="User"
                  value={tempFilter.userId}
                  disabled={!tempFilter.adminId}
                  InputProps={{
                    startAdornment: (
                      <PersonIcon
                        fontSize="inherit"
                        sx={{ mr: 1, color: "text.secondary" }}
                      />
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: "8px" } }}
                  onChange={(e) =>
                    setTempFilter({ ...tempFilter, userId: e.target.value })
                  }
                >
                  <MenuItem value="">All Users</MenuItem>
                  {dropdownUsers.map((u) => (
                    <MenuItem key={u.id} value={u.id}>
                      {u.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>

              {/* Time Range Dropdown */}
              <Box sx={{ minWidth: 200, flex: 1 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Time Range"
                  value={tempFilter.range}
                  InputProps={{
                    startAdornment: (
                      <CalendarIcon
                        fontSize="inherit"
                        sx={{ mr: 1, color: "text.secondary" }}
                      />
                    ),
                  }}
                  sx={{ "& .MuiOutlinedInput-root": { borderRadius: "8px" } }}
                  onChange={(e) =>
                    setTempFilter({ ...tempFilter, range: e.target.value })
                  }
                >
                  <MenuItem value="All Time">All Time</MenuItem>
                  <MenuItem value="Today">Today</MenuItem>
                  <MenuItem value="Month">This Month</MenuItem>
                  <MenuItem value="Year">This Year</MenuItem>
                </TextField>
              </Box>

              {/* Buttons Group */}
              <Box sx={{ display: "flex", gap: 1, ml: { md: "auto" } }}>
                <Button
                  size="small"
                  variant="outlined"
                  color="secondary"
                  onClick={handleResetFilters}
                  startIcon={<ResetIcon />}
                  sx={{
                    borderRadius: "8px",
                    textTransform: "none",
                    fontWeight: 600,
                    height: 40,
                  }}
                >
                  Reset
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  onClick={handleApplyFilters}
                  startIcon={<ApplyIcon />}
                  sx={{
                    borderRadius: "8px",
                    textTransform: "none",
                    fontWeight: 600,
                    height: 40,
                    px: 3,
                    backgroundColor: "#3e2929",
                    "&:hover": { backgroundColor: "#2d1e1e" },
                  }}
                >
                  Apply
                </Button>
              </Box>
            </Box>
          </Box>
        </Paper>
      )}

      {/* --- CHARTS SECTION: FULL WIDTH ROW --- */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {/* Leads by Status */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card
            elevation={0}
            sx={{
              height: "100%",
              border: "1px solid #e2e8f0",
              borderRadius: 3,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <CardContent
              sx={{
                p: 3,
                flexGrow: 1,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <Typography
                variant="h6"
                sx={{ fontWeight: 700, mb: 2, color: "#1e293b" }}
              >
                Revenue Distribution (By Org)
              </Typography>
              <Box
                sx={{
                  flexGrow: 1,
                  height: { xs: 300, sm: 400 },
                  minHeight: { xs: 300, sm: 400 },
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {validDistribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={validDistribution}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={isMobile ? 50 : 80}
                        outerRadius={isMobile ? 90 : 120}
                        paddingAngle={4}
                        cornerRadius={4}
                      >
                        {validDistribution.map((_, i) => (
                          <Cell
                            key={i}
                            fill={COLORS[i % COLORS.length]}
                            stroke="none"
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "none",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                        }}
                      />
                      <Legend
                        verticalAlign="bottom"
                        height={70}
                        iconType="circle"
                        wrapperStyle={{
                          paddingTop: "20px",
                          fontSize: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <Box
                    sx={{
                      height: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      textAlign: "center",
                      color: "#94a3b8",
                    }}
                  >
                    <Typography fontWeight={400}>
                      No revenue data available
                    </Typography>
                  </Box>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Revenue Overview */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card
            elevation={0}
            sx={{
              height: "100%",
              border: "1px solid #e2e8f0",
              borderRadius: 3,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <CardContent
              sx={{
                p: 3,
                flexGrow: 1,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <Typography
                variant="h6"
                sx={{ fontWeight: 700, mb: 2, color: "#1e293b" }}
              >
                Revenue Trend (Weekly)
              </Typography>
              <Box
                sx={{
                  flexGrow: 1,
                  height: { xs: 300, sm: 400 },
                  minHeight: { xs: 300, sm: 400 },
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={revenueTrend || []}
                    margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#f1f5f9"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#94a3b8", fontSize: 14 }}
                      dy={10}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#94a3b8", fontSize: 14 }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "none",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#3b82f6"
                      strokeWidth={4}
                      fill={alpha("#3b82f6", 0.15)}
                      dot={{ r: 0 }}
                      activeDot={{ r: 8, strokeWidth: 0 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Performance Table */}
      <DataTableCard>
        <Box sx={{ p: 3 }}>
          <Typography variant="h6" fontWeight={700}>
            Admin Performance Metric Details
          </Typography>
        </Box>
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table sx={{ minWidth: { xs: 600, md: "100%" } }}>
            <TableHead sx={{ bgcolor: "#f8fafc" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Admin Name</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>
                  Clients Onboarded
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Total Revenue</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>
                  Target Achievement
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(performance || [])
                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                .map((row, idx) => (
                  <TableRow key={idx} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{row.name}</TableCell>
                    <TableCell>{row.clients}</TableCell>
                    <TableCell>₹{row.revenue.toLocaleString()}</TableCell>
                    <TableCell sx={{ color: "success.main", fontWeight: 700 }}>
                      {row.target}
                    </TableCell>
                  </TableRow>
                ))}
              {(performance || []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} align="center" sx={{ py: 6 }}>
                    <Typography color="text.secondary">
                      No perfomance data found
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={(performance || []).length}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
          rowsPerPageOptions={[5, 10, 25, 50]}
          sx={{
            borderTop: "1px solid #f1f5f9",
          }}
        />
      </DataTableCard>
    </PageContainer>
  );
};

export default Reports;
