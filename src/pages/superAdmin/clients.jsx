import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  TablePagination,
  TextField,
  InputAdornment,
  Card,
  Avatar,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  MenuItem,
  CircularProgress,
  Tooltip,
  Divider,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import {
  Search as SearchIcon,
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  Close as CloseIcon,
  CloudUpload as CloudUploadIcon,
  Description as FileIcon,
  Business as BusinessIcon,
  Person as PersonIcon,
  AdminPanelSettings as AdminIcon,
  CalendarToday as CalendarIcon,
} from "@mui/icons-material";

import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";

import LoadingSpinner from "../../components/LoadingSpinner";
import PageContainer from "../../components/PageContainer";
import DataTableCard from "../../components/DataTableCard";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import SuperAdminFilter from "../../components/SuperAdminFilter";

import apiEndpoints from "../../apiconfig";
import { useSnackbar } from "../../context/SnackbarContext";

// ─── helpers ────────────────────────────────────────────────────────────
const getStatusColor = (status) => {
  switch ((status || "").toLowerCase()) {
    case "approved": return "success";
    case "rejected": return "error";
    case "active":   return "success";
    case "inactive": return "warning";
    default:         return "warning";
  }
};

// ─── Small info card used in view dialog ──────────────────────────────
const InfoCard = ({ label, value, fullWidth }) => (
  <Box
    sx={{
      p: 2,
      borderRadius: "12px",
      bgcolor: "white",
      border: "1px solid #e2e8f0",
      gridColumn: fullWidth ? "1 / -1" : undefined,
    }}
  >
    <Typography variant="caption" color="text.secondary" fontWeight={600}>
      {label}
    </Typography>
    <Typography fontWeight={600} mt={0.3} sx={{ wordBreak: "break-all" }}>
      {value || "—"}
    </Typography>
  </Box>
);

// ═══════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════
const SuperAdminClients = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const { showSnackbar } = useSnackbar();
  const fileInputRef = useRef(null);
  const token = sessionStorage.getItem("token");

  // ── table state ──
  const [clients, setClients]         = useState([]);
  const [loading, setLoading]         = useState(true);
  const [page, setPage]               = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // ── role-based ──
  const [myRole, setMyRole] = useState(null); // 0 = full access, 1 = restricted
  const [myGuid, setMyGuid] = useState(""); // logged-in super admin's guid

  const [superAdmins, setSuperAdmins] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [leads, setLeads] = useState([]);

  // ── filters ──
  const [filters, setFilters] = useState({ admin_guid: "", user_guid: "", organization_guid: "" });

  // ── modal state ──
  const [modalOpen, setModalOpen]       = useState(false);
  const [modalMode, setModalMode]       = useState("add"); // add | edit
  const [saving, setSaving]             = useState(false);

  // ── view dialog ──
  const [viewOpen, setViewOpen]         = useState(false);
  const [viewClient, setViewClient]     = useState(null);

  // ── delete dialog ──
  const [deleteOpen, setDeleteOpen]     = useState(false);
  const [clientToDelete, setClientToDelete] = useState(null);

  // ── form state ──
  const emptyForm = {
    super_admin_guid:  "",
    admin_guid:        "",
    organization_guid: "",
    lead_guid:         "",
    lead_name:         "", // for fallback display
    start_date:        dayjs(),
    status:            "pending",
    contract_file:     null,
    // edit only:
    client_guid:       "",
  };
  const [form, setForm]     = useState(emptyForm);
  const formRef = React.useRef(emptyForm); // sync ref to read latest form
  const [errors, setErrors] = useState({});

  // Keep ref in sync whenever form changes
  const updateForm = (updater) => {
    setForm((prev) => {
      const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
      formRef.current = next;
      return next;
    });
  };

  const API = apiEndpoints.superClients;
  const authHeaders = { Authorization: `Bearer ${token}` };

  // ════════════════════════════════════════
  // FETCH ALL CLIENTS
  // ════════════════════════════════════════
  const fetchClients = async (currentFilters = filters) => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (currentFilters.admin_guid) queryParams.append("admin_guid", currentFilters.admin_guid);
      if (currentFilters.user_guid) queryParams.append("user_guid", currentFilters.user_guid);
      if (currentFilters.organization_guid) queryParams.append("org_guid", currentFilters.organization_guid);

      const url = queryParams.toString() ? `${apiEndpoints.superClients}?${queryParams.toString()}` : apiEndpoints.superClients;
      const res  = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setClients(data.data || []);
      else showSnackbar(data.error || "Failed to fetch clients", "error");
    } catch (err) {
      console.error(err);
      showSnackbar("Error loading clients", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
    fetchClients(newFilters);
  };

  // ════════════════════════════════════════
  // FETCH MY ROLE (logged-in super admin's role & guid)
  // ════════════════════════════════════════
  const fetchMyRole = async () => {
    try {
      const res  = await fetch(`${apiEndpoints.superClients}?action=my_role`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setMyRole(data.role);
        setMyGuid(data.super_admin_guid || "");
      }
    } catch (err) {
      console.error("Error fetching my role:", err);
    }
  };

  // ════════════════════════════════════════
  // FETCH SUPER ADMINS (from super_admin table)
  // ════════════════════════════════════════
  const fetchSuperAdmins = async () => {
    try {
      const res  = await fetch(`${apiEndpoints.superClients}?action=super_admins`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setSuperAdmins(data.data || []);
    } catch (err) {
      console.error("Error fetching super admins:", err);
    }
  };

  // ════════════════════════════════════════
  // FETCH ADMINS filtered by super_admin_guid
  // ════════════════════════════════════════
  const fetchAdmins = async (super_admin_guid, skipClear = false) => {
    if (!skipClear) {
      setAdmins([]);
      setOrgs([]);
      setLeads([]);
      setForm((prev) => ({ ...prev, admin_guid: "", organization_guid: "", lead_guid: "" }));
    }
    if (!super_admin_guid) return;
    try {
      const res  = await fetch(
        `${apiEndpoints.superClients}?action=admins&super_admin_guid=${super_admin_guid}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (data.success) setAdmins(data.data || []);
    } catch (err) {
      console.error("Error fetching admins:", err);
    }
  };

  // ════════════════════════════════════════
  // FETCH ORGS by admin
  // ════════════════════════════════════════
  const fetchOrgs = async (admin_guid, skipClear = false) => {
    if (!skipClear) {
      setOrgs([]);
      setLeads([]);
      setForm((prev) => ({ ...prev, organization_guid: "", lead_guid: "" }));
    }
    if (!admin_guid) return;
    try {
      const res  = await fetch(
        `${apiEndpoints.superClients}?action=orgs&admin_guid=${admin_guid}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (data.success) setOrgs(data.data || []);
    } catch (err) {
      console.error("Error fetching orgs:", err);
    }
  };

  // ════════════════════════════════════════
  // FETCH LEADS by org
  // ════════════════════════════════════════
  const fetchLeads = async (org_guid, skipClear = false, client_guid = "") => {
    if (!skipClear) {
      setLeads([]);
      setForm((prev) => ({ ...prev, lead_guid: "" }));
    }
    if (!org_guid) return;
    try {
      const url = client_guid 
        ? `${apiEndpoints.superClients}?action=leads&org_guid=${org_guid}&client_guid=${client_guid}`
        : `${apiEndpoints.superClients}?action=leads&org_guid=${org_guid}`;
        
      const res  = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setLeads(data.data || []);
    } catch (err) {
      console.error("Error fetching leads:", err);
    }
  };

  useEffect(() => {
    fetchClients();
    fetchMyRole();
  }, []);

  // ════════════════════════════════════════
  // OPEN MODAL
  // ════════════════════════════════════════
  const openAdd = () => {
    setErrors({});
    setAdmins([]);
    setOrgs([]);
    setLeads([]);
    setModalMode("add");

    if (myRole === 1) {
      // Role 1: skip admin dropdown, auto-set own guid and fetch users
      updateForm({ ...emptyForm, super_admin_guid: myGuid });
      setSuperAdmins([]);
      fetchAdmins(myGuid);
    } else {
      // Role 0: show all dropdowns
      updateForm(emptyForm);
      fetchSuperAdmins();
    }

    setModalOpen(true);
  };

  const openEdit = (client) => {
    updateForm({
      super_admin_guid:  client.super_admin_guid  || "",
      admin_guid:        client.admin_guid        || "",
      organization_guid: client.organization_guid || "",
      lead_guid:         client.lead_guid         || "",
      lead_name:         client.client_name       || "",
      start_date:        client.start_date ? dayjs(client.start_date) : dayjs(),
      status:            client.status            || "pending",
      contract_file:     client.contract_file     || null,
      client_guid:       client.client_guid,
    });
    setErrors({});
    
    // Pre-populate leads with current lead to avoid blank display during fetch
    setLeads([{
      lead_guid: client.lead_guid,
      client_name: client.client_name,
      company: client.company,
      taken_count: 0 // It's our own lead, so it's not "taken" by someone else
    }]);

    // Fetch hierarchical lookups for Edit mode
    if (myRole === 0) {
      fetchSuperAdmins();
      if (client.super_admin_guid) fetchAdmins(client.super_admin_guid, true);
    } else {
      fetchAdmins(myGuid, true);
    }
    
    if (client.admin_guid) fetchOrgs(client.admin_guid, true);
    if (client.organization_guid) fetchLeads(client.organization_guid, true, client.client_guid);
    
    setModalMode("edit");
    setModalOpen(true);
  };

  // ════════════════════════════════════════
  // FORM CHANGE HANDLERS
  // ════════════════════════════════════════
  const handleFormChange = (e) => {
    const { name, value } = e.target;
    updateForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));

    if (name === "super_admin_guid")  fetchAdmins(value);
    if (name === "admin_guid")        fetchOrgs(value);
    if (name === "organization_guid") fetchLeads(value, false, formRef.current.client_guid);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrors((p) => ({ ...p, contract_file: "File must be under 5MB" }));
      return;
    }
    const allowed = ["application/pdf", "image/png", "image/jpeg"];
    if (!allowed.includes(file.type)) {
      setErrors((p) => ({ ...p, contract_file: "Only PDF, PNG or JPG allowed" }));
      return;
    }
    setForm((prev) => ({ ...prev, contract_file: file }));
    setErrors((p) => ({ ...p, contract_file: "" }));
  };

  // ════════════════════════════════════════
  // VALIDATE
  // ════════════════════════════════════════
  const validate = () => {
    const newErrors = {};
    if (modalMode === "add") {
      if (myRole === 0 && !form.super_admin_guid) newErrors.super_admin_guid = "Please select an Admin";
      if (!form.admin_guid)        newErrors.admin_guid        = "Please select a user";
      if (!form.organization_guid) newErrors.organization_guid = "Please select an organization";
      if (!form.lead_guid)         newErrors.lead_guid         = "Please select a lead";
    }
    if (!form.start_date) newErrors.start_date = "Start date is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // ════════════════════════════════════════
  // SAVE (create / update)
  // ════════════════════════════════════════
  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);

    const fd = new FormData();
    fd.append("organization_guid", form.organization_guid);
    fd.append("lead_guid",         form.lead_guid);
    fd.append("start_date",        form.start_date?.format("YYYY-MM-DD"));
    fd.append("status",            form.status);
    if (form.contract_file instanceof File) {
      fd.append("contract_file", form.contract_file);
    }
    if (modalMode === "edit") {
      fd.append("client_guid", form.client_guid);
    }

    try {
      const res  = await fetch(apiEndpoints.superClients, {
        method:  "POST",
        headers: { Authorization: `Bearer ${token}` },
        body:    fd,
      });
      const data = await res.json();
      if (data.success) {
        showSnackbar(
          modalMode === "add" ? "Client created successfully" : "Client updated successfully",
          "success"
        );
        setModalOpen(false);
        fetchClients();
      } else {
        showSnackbar(data.message || "Operation failed", "error");
      }
    } catch (err) {
      console.error(err);
      showSnackbar("Error saving client", "error");
    } finally {
      setSaving(false);
    }
  };

  // ════════════════════════════════════════
  // DELETE
  // ════════════════════════════════════════
  const handleDelete = async () => {
    if (!clientToDelete) return;
    try {
      const res  = await fetch(apiEndpoints.superClients, {
        method:  "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization:  `Bearer ${token}`,
        },
        body: JSON.stringify({ client_guid: clientToDelete }),
      });
      const data = await res.json();
      if (data.success) {
        showSnackbar("Client deleted successfully", "success");
        fetchClients();
      } else {
        showSnackbar(data.message || "Delete failed", "error");
      }
    } catch (err) {
      console.error(err);
      showSnackbar("Error deleting client", "error");
    } finally {
      setDeleteOpen(false);
      setClientToDelete(null);
    }
  };

  // ════════════════════════════════════════
  // FILTER + PAGINATION
  // ════════════════════════════════════════
  const filtered = clients;

  const getFileName = () => {
    if (!form.contract_file) return "";
    if (form.contract_file instanceof File) return form.contract_file.name;
    return form.contract_file.split("/").pop();
  };

  if (!clients) return null;

  // ════════════════════════════════════════
  // RENDER
  // ════════════════════════════════════════
  return (
    <PageContainer
      title="All Clients"
      subtitle={`Manage clients across all organizations — ${clients.length} total`}
      action={
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openAdd}
          sx={{ backgroundColor: "#3e2929" }}
        >
          Add Client
        </Button>
      }
    >

      {/* Hierarchical Filter */}
      <SuperAdminFilter
        apiRoot={API}
        onFilterChange={handleFilterChange}
      />

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8, bgcolor: "white", borderRadius: "12px", border: "1px solid #e2e8f0", mb: 2 }}>
          <CircularProgress />
        </Box>
      ) : (
        <DataTableCard>
          <TableContainer sx={{ overflowX: "auto" }}>
            <Table>
              <TableHead sx={{ bgcolor: "grey.50" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Client Name</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Company</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Organization</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Admin</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Start Date</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} align="center">Actions</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {filtered
                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                .map((client) => (
                  <TableRow key={client.client_guid} hover>
                    <TableCell>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                        <Avatar
                          sx={{
                            width: 32, height: 32,
                            bgcolor: "#3e2929",
                            fontSize: "0.8rem", fontWeight: 700,
                          }}
                        >
                          {client.client_name?.charAt(0)?.toUpperCase() || "?"}
                        </Avatar>
                        <Typography variant="body2" fontWeight={500}>
                          {client.client_name || "—"}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ color: "text.secondary" }}>{client.email || "—"}</TableCell>
                    <TableCell>{client.company || "—"}</TableCell>
                    <TableCell>
                      <Chip
                        label={client.org_name || "Unknown"}
                        size="small"
                        variant="outlined"
                        sx={{ borderRadius: "6px", fontWeight: 500 }}
                      />
                    </TableCell>
                    <TableCell sx={{ color: "text.secondary", fontSize: "0.82rem" }}>
                      {client.admin_name || "—"}
                    </TableCell>
                    <TableCell>
                      {client.start_date
                        ? new Date(client.start_date).toLocaleDateString()
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={client.status || "pending"}
                        color={getStatusColor(client.status)}
                        size="small"
                        sx={{ fontWeight: 600, textTransform: "capitalize" }}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Box sx={{ display: "flex", justifyContent: "center", gap: 0.5 }}>
                        <Tooltip title="View">
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => {
                              setViewClient(client);
                              setViewOpen(true);
                            }}
                          >
                            <ViewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit">
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => openEdit(client)}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => {
                              setClientToDelete(client.client_guid);
                              setDeleteOpen(true);
                            }}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}

              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 8 }}>
                    <Typography color="text.secondary">No clients found.</Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          rowsPerPageOptions={[5, 10, 25, 50]}
          component="div"
          count={filtered.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
        />
      </DataTableCard>
      )}

      {/* ══════════════════════════════════════
          ADD / EDIT MODAL
      ══════════════════════════════════════ */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: "16px", m: isMobile ? 1 : 2 } }}
      >
        <DialogTitle
          sx={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            pb: 1,
          }}
        >
          <Typography fontWeight={700} fontSize="1.1rem">
            {modalMode === "add" ? "Add New Client" : "Edit Client"}
          </Typography>
          <IconButton onClick={() => setModalOpen(false)} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <Divider />

        <DialogContent sx={{ 
            bgcolor: "#f8fafc", 
            p: { xs: 2.5, sm: 4 },
            overflowX: "hidden",
            "& .MuiTextField-root, & .MuiInputBase-root": { 
                width: "100%", 
                maxWidth: "100%", 
                boxSizing: "border-box" 
            },
            "& .MuiSelect-select, & .MuiInputBase-input": { 
                overflow: "hidden", 
                textOverflow: "ellipsis", 
                whiteSpace: "nowrap",
                width: "100%",
                boxSizing: "border-box"
            }
        }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" },
              gap: 2.5,
              minWidth: 0,
            }}
          >

            {/* ── Admin dropdown (role 0) ── */}
            {myRole === 0 && (
              <Box
                sx={{
                  p: 2, border: "1px solid",
                  borderColor: errors.super_admin_guid ? "error.main" : "divider",
                  borderRadius: "12px", bgcolor: "white",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                  <AdminIcon fontSize="small" color={errors.super_admin_guid ? "error" : "primary"} />
                  <Typography variant="caption" fontWeight={600} color={errors.super_admin_guid ? "error" : "text.secondary"}>
                    SELECT ADMIN
                  </Typography>
                </Box>
                <TextField
                  select fullWidth size="small"
                  name="super_admin_guid"
                  value={form.super_admin_guid}
                  onChange={handleFormChange}
                  error={!!errors.super_admin_guid}
                  helperText={errors.super_admin_guid}
                >
                  <MenuItem value="">— Select Admin —</MenuItem>
                  {superAdmins.map((sa) => (
                    <MenuItem key={sa.super_admin_guid} value={sa.super_admin_guid}>
                      {sa.full_name} ({sa.email})
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
            )}

            {/* ── Admin User dropdown (filtered by super admin) ── */}
            <Box
              sx={{
                p: 2, border: "1px solid",
                borderColor: errors.admin_guid ? "error.main" : "divider",
                borderRadius: "12px", bgcolor: "white",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                <PersonIcon fontSize="small" color={errors.admin_guid ? "error" : "primary"} />
                <Typography variant="caption" fontWeight={600} color={errors.admin_guid ? "error" : "text.secondary"}>
                  SELECT USER (OWNER)
                </Typography>
              </Box>
              <TextField
                select fullWidth size="small"
                name="admin_guid"
                value={form.admin_guid}
                onChange={handleFormChange}
                disabled={myRole === 0 && !form.super_admin_guid}
                error={!!errors.admin_guid}
                helperText={errors.admin_guid || (myRole === 0 && !form.super_admin_guid ? "Select an Admin first" : "")}
              >
                <MenuItem value="">— Select User —</MenuItem>
                {admins.map((a) => (
                  <MenuItem key={a.user_guid} value={a.user_guid}>
                    {a.name} ({a.email})
                  </MenuItem>
                ))}
              </TextField>
            </Box>

            {/* ── Organization dropdown ── */}
            <Box
              sx={{
                p: 2, border: "1px solid",
                borderColor: errors.organization_guid ? "error.main" : "divider",
                borderRadius: "12px", bgcolor: "white",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                <BusinessIcon fontSize="small" color={errors.organization_guid ? "error" : "primary"} />
                <Typography variant="caption" fontWeight={600} color={errors.organization_guid ? "error" : "text.secondary"}>
                  SELECT ORGANIZATION
                </Typography>
              </Box>
              <TextField
                select fullWidth size="small"
                name="organization_guid"
                value={form.organization_guid}
                onChange={handleFormChange}
                disabled={!form.admin_guid}
                error={!!errors.organization_guid}
                helperText={errors.organization_guid || (!form.admin_guid ? "Select a user first" : "")}
              >
                <MenuItem value="">— Select Organization —</MenuItem>
                {orgs.map((o) => (
                  <MenuItem key={o.organization_guid} value={o.organization_guid}>
                    {o.org_name}
                  </MenuItem>
                ))}
              </TextField>
            </Box>

            {/* ── Lead dropdown ── */}
            <Box
              sx={{
                p: 2, border: "1px solid",
                borderColor: errors.lead_guid ? "error.main" : "divider",
                borderRadius: "12px", bgcolor: "white",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                <PersonIcon fontSize="small" color={errors.lead_guid ? "error" : "primary"} />
                <Typography variant="caption" fontWeight={600} color={errors.lead_guid ? "error" : "text.secondary"}>
                  SELECT LEAD
                </Typography>
              </Box>
              <TextField
                select fullWidth size="small"
                name="lead_guid"
                value={form.lead_guid}
                onChange={handleFormChange}
                disabled={!form.organization_guid}
                error={!!errors.lead_guid}
                helperText={errors.lead_guid || (!form.organization_guid ? "Select an organization first" : "")}
              >
                {leads.length === 0 && form.organization_guid ? (
                  <MenuItem value="" disabled>
                    Leads are currently not available
                  </MenuItem>
                ) : (
                  [
                    <MenuItem key="empty" value="">— Select Lead —</MenuItem>,
                    // If current lead is not in the fetched list, show it anyway so it's not blank
                    ...(form.lead_guid && !leads.find(l => l.lead_guid === form.lead_guid) ? [
                      <MenuItem key="current" value={form.lead_guid}>
                        {form.lead_name || "Current Lead"}
                      </MenuItem>
                    ] : []),
                    ...leads.map((l) => (
                      <MenuItem 
                        key={l.lead_guid} 
                        value={l.lead_guid}
                        disabled={parseInt(l.taken_count) > 0}
                      >
                        {l.client_name || l.name} {l.company ? `(${l.company})` : ""}
                        {parseInt(l.taken_count) > 0 ? " (Already Client)" : ""}
                      </MenuItem>
                    )),
                  ]
                )}
              </TextField>
            </Box>

            {/* ── Start Date ── */}
            <Box
              sx={{
                p: 2, border: "1px solid",
                borderColor: errors.start_date ? "error.main" : "divider",
                borderRadius: "12px", bgcolor: "white",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                <CalendarIcon fontSize="small" color={errors.start_date ? "error" : "primary"} />
                <Typography variant="caption" fontWeight={600} color={errors.start_date ? "error" : "text.secondary"}>
                  CONTRACT START DATE
                </Typography>
              </Box>
              <LocalizationProvider dateAdapter={AdapterDayjs}>
                <DatePicker
                  value={form.start_date}
                  onChange={(val) => setForm((p) => ({ ...p, start_date: val }))}
                  slotProps={{
                    textField: {
                      fullWidth: true, size: "small",
                      error: !!errors.start_date,
                      helperText: errors.start_date,
                    },
                  }}
                />
              </LocalizationProvider>
            </Box>
            
            {/* ── Status ── */}
            <Box
              sx={{
                p: 2, border: "1px solid divider",
                borderRadius: "12px", bgcolor: "white",
              }}
            >
              <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 1, display: "block" }}>
                STATUS
              </Typography>
              <TextField
                select fullWidth size="small"
                name="status"
                value={form.status}
                onChange={handleFormChange}
              >
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="approved">Approved</MenuItem>
                <MenuItem value="rejected">Rejected</MenuItem>
              </TextField>
            </Box>

            {/* ── File Upload (full width) ── */}
            <Box
              onClick={() => fileInputRef.current?.click()}
              sx={{
                p: 2, border: "1px dashed",
                borderColor: errors.contract_file ? "error.main" : "#c0c9d6",
                borderRadius: "12px", bgcolor: "white",
                cursor: "pointer", gridColumn: "1 / -1",
                "&:hover": { borderColor: "primary.main", bgcolor: "#fafbff" },
                transition: "all 0.2s",
              }}
            >
              <input hidden type="file" ref={fileInputRef} onChange={handleFileChange} />
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <CloudUploadIcon color="primary" />
                <Box>
                  <Typography variant="body2" fontWeight={600}>
                    {form.contract_file ? getFileName() : "Upload Contract File"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {form.contract_file
                      ? "Click to change file"
                      : "PDF, PNG or JPG — max 5MB"}
                  </Typography>
                </Box>
              </Box>
              {errors.contract_file && (
                <Typography variant="caption" color="error" mt={0.5} display="block">
                  {errors.contract_file}
                </Typography>
              )}
            </Box>

          </Box>
        </DialogContent>

        <DialogActions sx={{ p: 3, flexDirection: { xs: "column", sm: "row" }, gap: 1.5 }}>
          <Button onClick={() => setModalOpen(false)} variant="outlined" fullWidth={isMobile}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saving}
            sx={{ backgroundColor: "#3e2929", minWidth: 120, width: { xs: "100%", sm: "auto" } }}
          >
            {saving
              ? <CircularProgress size={20} color="inherit" />
              : modalMode === "add" ? "Create Client" : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ══════════════════════════════════════
          VIEW DIALOG
      ══════════════════════════════════════ */}
      <Dialog
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: "16px", overflow: "hidden", display: "flex", flexDirection: "column" } }}
      >
        {viewClient && (
          <>
            {/* Header */}
            <Box
              sx={{
                background: "linear-gradient(135deg, #5D4037 0%, #3e2929 100%)",
                color: "white", p: 4,
                display: "flex", flexDirection: "column", alignItems: "center",
                position: "relative", flexShrink: 0
              }}
            >
              <IconButton
                onClick={() => setViewOpen(false)}
                sx={{ position: "absolute", top: 12, right: 12, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}
              >
                <CloseIcon />
              </IconButton>
              <IconButton
                onClick={() => { setViewOpen(false); openEdit(viewClient); }}
                sx={{ position: "absolute", top: 12, right: 56, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}
              >
                <EditIcon fontSize="small" />
              </IconButton>
              <Avatar
                sx={{ width: 70, height: 70, bgcolor: "white", color: "#3e2929", fontSize: "2rem", fontWeight: 800, mb: 1.5 }}
              >
                {viewClient.client_name?.charAt(0)}
              </Avatar>
              <Typography variant="h6" fontWeight={700} color="inherit">{viewClient.client_name}</Typography>
              <Chip
                label={viewClient.status || "pending"}
                sx={{ mt: 1.5, bgcolor: "rgba(255,255,255,0.2)", color: "white", fontWeight: 600, textTransform: "capitalize" }}
              />
            </Box>

            {/* Details */}
            <DialogContent sx={{ p: 0, bgcolor: "#f8fafc" }}>
            <Box
              sx={{
                p: 3,
                display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2,
              }}
            >
              <InfoCard label="EMAIL"         value={viewClient.email} />
              <InfoCard label="PHONE"         value={viewClient.phone} />
              <InfoCard label="ORGANIZATION"  value={viewClient.org_name} />
              <InfoCard label="ADMIN"         value={viewClient.admin_name} />
              <InfoCard label="START DATE"    value={viewClient.start_date ? new Date(viewClient.start_date).toLocaleDateString() : "—"} />
              <InfoCard label="CREATED AT"    value={viewClient.created_at ? new Date(viewClient.created_at).toLocaleDateString() : "—"} />
              {viewClient.contract_file && (
                <Box
                  sx={{
                    p: 2, borderRadius: "12px", bgcolor: "white",
                    border: "1px solid #e2e8f0", gridColumn: "1 / -1",
                    display: "flex", alignItems: "center", gap: 2,
                  }}
                >
                  <Box sx={{ width: 40, height: 40, borderRadius: 1.5, bgcolor: "#FEE2E2", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <FileIcon sx={{ color: "#DC2626" }} />
                  </Box>
                  <Typography fontWeight={600} sx={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {viewClient.contract_file.split("/").pop()}
                  </Typography>
                </Box>
              )}
            </Box>
            </DialogContent>

            <Box sx={{ p: 2, borderTop: "1px solid #e2e8f0", flexShrink: 0, bgcolor: "white" }}>
              <Button fullWidth variant="contained" sx={{ backgroundColor: "#3e2929", borderRadius: "8px" }} onClick={() => setViewOpen(false)}>
                Close
              </Button>
            </Box>
          </>
        )}
      </Dialog>

      {/* ══════════════════════════════════════
          DELETE CONFIRMATION
      ══════════════════════════════════════ */}
      <ConfirmationDialog
        open={deleteOpen}
        title="Delete Client?"
        content="Are you sure you want to delete this client? This action cannot be undone."
        onConfirm={handleDelete}
        onCancel={() => { setDeleteOpen(false); setClientToDelete(null); }}
        confirmText="Delete"
        severity="error"
      />
    </PageContainer>
  );
};

export default SuperAdminClients;
