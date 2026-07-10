import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  Skeleton,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import {
  TrendingUp as TrendingUpIcon,
  People as PeopleIcon,
  CurrencyRupee as RupeeIcon,
  Business as BusinessIcon,
} from "@mui/icons-material";
import {
  PieChart,
  Pie,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  BarChart,
  Bar,
} from "recharts";
import SummaryCards from "../components/SummaryCards";
//import dashboardData from '../data/dashboard.json'
import LoadingSpinner from "../components/LoadingSpinner";
import apiEndpoints from "../apiconfig";

const COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#f43f5e",
  "#8b5cf6",
  "#06b6d4",
];

const Dashboard = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const navigate = useNavigate();
  const followUpsRef = useRef(null);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);

  /*useEffect(() => {
        window.scrollTo(0, 0);
        // Simulate loading data from JSON
        const timer = setTimeout(() => {
            setData(dashboardData)
            setLoading(false)
        }, 600)
        return () => clearTimeout(timer)
    }, [])*/

  const scrollToFollowUps = () => {
    followUpsRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleChangePage = (_, newPage) => setPage(newPage);

  const handleChangeRowsPerPage = (e) => {
    setRowsPerPage(parseInt(e.target.value, 10));
    setPage(0);
  };

  // Icon mapping function
  const getIcon = (iconName) => {
    const iconStyle = { fontSize: { xs: 24, sm: 28, md: 32 } };
    const icons = {
      People: <PeopleIcon sx={iconStyle} />,
      TrendingUp: <TrendingUpIcon sx={iconStyle} />,
      CurrencyRupee: <RupeeIcon sx={iconStyle} />,
      Business: <BusinessIcon sx={iconStyle} />,
    };
    return icons[iconName] || <PeopleIcon sx={iconStyle} />;
  };

  const kpiUiConfig = {
    total_leads: {
      title: "Total Leads",
      icon: "People",
      bgColor: "#eaf2ff",
      color: "#3b82f6",
    },
    followups: {
      title: "Follow-ups Today",
      icon: "TrendingUp",
      bgColor: "#eaf8ef",
      color: "#10b981",
    },
    revenue: {
      title: "Total Revenue",
      icon: "CurrencyRupee",
      bgColor: "#fff8e8",
      color: "#f59e0b",
    },
    organizations: {
      title: "Total Organizations",
      icon: "Business",
      bgColor: "#f3ecff",
      color: "#8b5cf6",
    },
  };

  const preferredKpiOrder = [
    "total_leads",
    "followups",
    "revenue",
    "organizations",
  ];
  const rawKpis = data?.kpis || [];
  const kpiMap = new Map(rawKpis.map((kpi) => [kpi.id, kpi]));
  const orderedKpis = [
    ...preferredKpiOrder.map((id) => kpiMap.get(id)).filter(Boolean),
    ...rawKpis.filter((kpi) => !preferredKpiOrder.includes(kpi.id)),
  ];

  const formatKpiValue = (kpi) => {
    if (kpi.id === "revenue") {
      if (typeof kpi.value === "number" && Number.isFinite(kpi.value)) {
        return new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: "INR",
          maximumFractionDigits: 0,
        }).format(kpi.value);
      }

      const raw = String(kpi.value ?? "");
      const cleaned = raw.replace(/[\u20B9$,]/g, "").trim();
      const amount = Number(cleaned);

      if (!Number.isFinite(amount)) {
        return raw.replace(/\$/g, "\u20B9");
      }

      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(amount);
    }
    return typeof kpi.value === "string"
      ? kpi.value.replace(/\$/g, "\u20B9")
      : kpi.value;
  };

  const kpiCards = orderedKpis.map((kpi) => {
    const ui = kpiUiConfig[kpi.id] || {};
    return {
      ...kpi,
      title: ui.title || kpi.title,
      value: formatKpiValue(kpi),
      icon: getIcon(ui.icon || kpi.icon),
      bgColor: ui.bgColor || "#eaf2ff",
      color: ui.color || "#3b82f6",
      onClick: kpi.link
        ? () => navigate(kpi.link)
        : kpi.scrollTo === "followUps"
          ? scrollToFollowUps
          : undefined,
    };
  });

  const getStatusColor = (status) => {
    if (status === "Completed") return "success";
    if (status === "Scheduled") return "primary";
    if (status === "Pending") return "warning";
    return "default";
  };

  const normalizeToken = (rawToken) => {
    if (!rawToken) return "";

    let cleanToken = String(rawToken).trim();

    if (cleanToken.startsWith("{") && cleanToken.endsWith("}")) {
      try {
        const parsed = JSON.parse(cleanToken);
        cleanToken = parsed?.token || parsed?.access_token || parsed?.jwt || "";
      } catch {
        return "";
      }
    }

    cleanToken = String(cleanToken)
      .trim()
      .replace(/^['"]+|['"]+$/g, "")
      .trim();
    while (/^bearer\s+/i.test(cleanToken)) {
      cleanToken = cleanToken.replace(/^bearer\s+/i, "").trim();
    }

    if (!cleanToken || cleanToken === "null" || cleanToken === "undefined")
      return "";
    return cleanToken;
  };

  const token = normalizeToken(sessionStorage.getItem("token"));

  // âœ… ADDED: get organization guid from dropdown
  const organizationGuid = sessionStorage.getItem("organization_guid") || "";

  // âœ… GET organization_guid from sessionStorage
  const getOrganizationGuid = () => {
    return sessionStorage.getItem("organization_guid") || "";
  };

  useEffect(() => {
    // âœ… MAIN FETCH FUNCTION
    const fetchDashboard = async () => {
      try {
        setLoading(true);

        const orgGuid = getOrganizationGuid();

        if (!orgGuid) {
          setData({
            kpis: [],
            leads_by_status: [],
            revenue_chart: [],
            today_followups_table: [],
          });

          setLoading(false);
          return;
        }

        const res = await fetch(apiEndpoints.dashboard, {
          method: "GET",

          headers: {
            "Content-Type": "application/json",

            ...(token && {
              Authorization: `Bearer ${token}`,
            }),

            // âœ… send organization guid
            "Organization-Guid": orgGuid,
          },
        });

        const payload = await res.json();

        if (res.ok && payload?.success) {
          setData(payload.data);
        } else {
          console.error("Dashboard failed", payload);

          setData(null);
        }
      } catch (err) {
        console.error("Dashboard error:", err);

        setData(null);
      } finally {
        setLoading(false);
      }
    };

    // âœ… CALL FIRST TIME
    fetchDashboard();

    // âœ… HANDLE DROPDOWN CHANGE EVENT
    const handleOrganizationChanged = () => {
      fetchDashboard();
    };

    window.addEventListener("organizationChanged", handleOrganizationChanged);

    // âœ… CLEANUP
    return () => {
      window.removeEventListener(
        "organizationChanged",
        handleOrganizationChanged,
      );
    };
  }, [token]); // âœ… ONLY token dependency

  return (
    <Box
      sx={{
        p: { xs: 2, md: 4, lg: 5 },
        position: "relative",
        minHeight: "calc(100dvh - 96px)",
        display: loading && !data ? "flex" : "block",
        flexDirection: "column",
        justifyContent: loading && !data ? "center" : "flex-start",
        alignItems: loading && !data ? "center" : "stretch",
      }}
    >
      {loading && !data ? (
        <LoadingSpinner
          loading={true}
          mode="centered"
          message="Gathering insights..."
        />
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {/* Header */}
          <Box>
            <Box sx={{ mb: 1 }}>
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 700,
                  fontSize: { xs: "1.5rem", sm: "1.75rem", md: "2rem" },
                  mb: 0.5,
                  color: "#1e293b",
                }}
              >
                Dashboard
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: "#64748b",
                  fontSize: "0.95rem",
                }}
              >
                Welcome back! Here's what's happening with your business today.
              </Typography>
            </Box>
          </Box>

          {/* KPI CARDS */}
          {loading ? (
            <SummaryCards
              items={Array.from({ length: 4 }).map((_, i) => ({
                title: "Loading...",
                value: "—",
                icon: <PeopleIcon />,
                color: "#cbd5e1",
                bgColor: "#f1f5f9",
              }))}
            />
          ) : (
            <SummaryCards items={kpiCards} />
          )}

          {/* CHARTS SECTION */}
          <Grid container spacing={3}>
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
                    Leads by Status
                  </Typography>
                  <Box
                    sx={{
                      flexGrow: 1,
                      height: 300,
                      minHeight: 300,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {!data ? (
                      <Skeleton variant="circular" width={200} height={200} />
                    ) : data.leads_by_status?.length === 0 ? (
                      <Box
                        sx={{
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#94a3b8",
                          textAlign: "center",
                        }}
                      >
                        <Typography variant="body1" fontWeight={600}>
                          No data available
                        </Typography>
                        <Typography variant="body2">
                          Leads status data will appear here.
                        </Typography>
                      </Box>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={data.leads_by_status}
                            dataKey="count"
                            nameKey="status"
                            cx="50%"
                            cy="50%"
                            innerRadius={isMobile ? 50 : 60}
                            outerRadius={isMobile ? 70 : 90}
                            paddingAngle={4}
                            cornerRadius={4}
                          >
                            {data.leads_by_status.map((_, i) => (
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
                            height={isMobile ? undefined : 36}
                            iconType="circle"
                            wrapperStyle={
                              isMobile ? { paddingTop: "20px" } : undefined
                            }
                          />
                        </PieChart>
                      </ResponsiveContainer>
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
                    Revenue Overview
                  </Typography>
                  <Box sx={{ flexGrow: 1, height: 300, minHeight: 300 }}>
                    {!data ? (
                      <Skeleton variant="rectangular" height="100%" />
                    ) : data.revenue_chart?.length === 0 ? (
                      <Box
                        sx={{
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#94a3b8",
                          textAlign: "center",
                        }}
                      >
                        <Typography variant="body1" fontWeight={600}>
                          No revenue data
                        </Typography>
                        <Typography variant="body2">
                          Revenue trends will appear here.
                        </Typography>
                      </Box>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={data.revenue_chart}
                          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#f1f5f9"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="month"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#94a3b8", fontSize: 12 }}
                            dy={10}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#94a3b8", fontSize: 12 }}
                          />
                          <Tooltip
                            contentStyle={{
                              borderRadius: "12px",
                              border: "none",
                              boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                            }}
                            cursor={{
                              stroke: "#cbd5e1",
                              strokeWidth: 1,
                              strokeDasharray: "4 4",
                            }}
                          />
                          <Legend
                            verticalAlign="top"
                            align="right"
                            height={36}
                          />
                          <Line
                            type="monotone"
                            dataKey="revenue"
                            stroke="#3b82f6"
                            strokeWidth={3}
                            dot={{ r: 5 }}
                            activeDot={{ r: 6, strokeWidth: 0 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* FOLLOW-UPS TABLE */}
          </Grid>
          <Box ref={followUpsRef}>
            <Card
              elevation={0}
              sx={{
                border: "1px solid rgba(241, 245, 249, 0.5)",
                borderRadius: { xs: "16px", md: "24px" },
                overflow: "hidden",
                boxShadow: "0 6px 24px rgba(0,0,0,0.06)",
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
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 700,
                    color: "#1e293b",
                    fontSize: { xs: "1rem", md: "1.25rem" },
                  }}
                >
                  Follow-ups Today
                </Typography>
                <Chip
                  label={`${data?.today_followups_table?.length || 0} Pending`}
                  size="small"
                  color="primary"
                  sx={{ fontWeight: 600, borderRadius: "6px" }}
                />
              </Box>

              <Box
                sx={{
                  borderRadius: { xs: "12px", md: "16px" },
                  overflow: "hidden",
                  border: "1px solid #f1f5f9",
                }}
              >
                <TableContainer sx={{ overflowX: "auto" }}>
                  <Table size={isMobile ? "small" : "medium"}>
                    <TableHead sx={{ bgcolor: "#f8fafc" }}>
                      <TableRow>
                        <TableCell
                          sx={{
                            fontWeight: 600,
                            fontSize: "0.875rem",
                            color: "#64748b",
                            py: 2,
                          }}
                        >
                          LEAD NAME
                        </TableCell>
                        <TableCell
                          sx={{
                            fontWeight: 600,
                            fontSize: "0.875rem",
                            color: "#64748b",
                            py: 2,
                          }}
                        >
                          PHONE
                        </TableCell>
                        <TableCell
                          sx={{
                            fontWeight: 600,
                            fontSize: "0.875rem",
                            color: "#64748b",
                            py: 2,
                          }}
                        >
                          STATUS
                        </TableCell>
                        <TableCell
                          sx={{
                            fontWeight: 600,
                            fontSize: "0.875rem",
                            color: "#64748b",
                            py: 2,
                          }}
                        >
                          DATE
                        </TableCell>
                        <TableCell
                          sx={{
                            fontWeight: 600,
                            fontSize: "0.875rem",
                            color: "#64748b",
                            py: 2,
                          }}
                        >
                          ASSIGNED
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {loading || !data ? (
                        Array.from({ length: 5 }).map((_, i) => (
                          <TableRow key={i}>
                            <TableCell colSpan={5}>
                              <Skeleton />
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (data.today_followups_table || []).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                            <Typography
                              variant="body1"
                              color="text.secondary"
                              fontWeight={600}
                            >
                              No follow-ups found
                            </Typography>
                            <Typography
                              variant="body2"
                              color="text.disabled"
                              sx={{ mt: 0.5 }}
                            >
                              There are no follow-ups scheduled for today.
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        (data.today_followups_table || [])
                          .slice(
                            page * rowsPerPage,
                            page * rowsPerPage + rowsPerPage,
                          )
                          .map((row, i) => (
                            <TableRow
                              key={i}
                              hover
                              sx={{
                                "&:last-child td": { border: 0 },
                                transition: "background-color 0.2s",
                              }}
                            >
                              <>
                                <TableCell
                                  sx={{ fontWeight: 600, color: "#334155" }}
                                >
                                  {row.client_name}
                                </TableCell>
                                <TableCell sx={{ color: "#64748b" }}>
                                  {row.phone}
                                </TableCell>
                                <TableCell>
                                  <Chip
                                    size="small"
                                    label={row.status}
                                    color={getStatusColor(row.status)}
                                    sx={{
                                      fontWeight: 600,
                                      borderRadius: "6px",
                                      fontSize: "0.75rem",
                                      minWidth: "85px",
                                      justifyContent: "center",
                                    }}
                                  />
                                </TableCell>
                                <TableCell sx={{ color: "#64748b" }}>
                                  {row.date}
                                </TableCell>
                                <TableCell sx={{ color: "#64748b" }}>
                                  {row.assigned_to}
                                </TableCell>
                              </>
                            </TableRow>
                          ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>

              <TablePagination
                rowsPerPageOptions={[5, 10, 25]}
                component="div"
                count={data?.today_followups_table?.length || 0}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={handleChangePage}
                onRowsPerPageChange={handleChangeRowsPerPage}
              />
            </Card>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default Dashboard;
