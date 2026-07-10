import React, { useState, useEffect } from "react";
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
} from "@mui/material";
import {
    Search as SearchIcon,
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Visibility as ViewIcon,
    Close as CloseIcon,
    Business as BusinessIcon,
    Person as PersonIcon,
    AdminPanelSettings as AdminIcon,
    CheckCircle as CheckCircleIcon,
    Category as CategoryIcon,
    Event as EventIcon,
    AccessTime as TimeIcon,
    AssignmentInd as AssignedIcon,
    AssignmentTurnedIn as StatusIcon,
    Notes as NotesIcon,
} from "@mui/icons-material";

import LoadingSpinner from "../../components/LoadingSpinner";
import PageContainer from "../../components/PageContainer";
import DataTableCard from "../../components/DataTableCard";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import SuperAdminFilter from "../../components/SuperAdminFilter";

import apiEndpoints from "../../apiconfig";
import { useSnackbar } from "../../context/SnackbarContext";

// ─── helpers ──────
const getStatusChipColor = (status) => {
    switch (status) {
        case "Completed": return "success";
        case "Pending": return "warning";
        case "Missed": return "error";
        case "Scheduled": return "primary";
        default: return "default";
    }
};

const TYPE_OPTIONS = ["Call", "Email", "Meeting"];
const STATUS_OPTIONS = ["Pending", "Completed", "Missed", "Scheduled"];

const InfoCard = ({ label, value, fullWidth }) => (
    <Box sx={{ p: 2, borderRadius: "12px", bgcolor: "white", border: "1px solid #e2e8f0", gridColumn: fullWidth ? "1 / -1" : undefined }}>
        <Typography variant="caption" color="text.secondary" fontWeight={600}>{label}</Typography>
        <Typography fontWeight={600} mt={0.3} sx={{ wordBreak: "break-all" }}>{value || "—"}</Typography>
    </Box>
);

const FieldCard = ({ label, icon, error, children }) => (
    <Box sx={{ 
        p: 2, 
        border: "1px solid", 
        borderColor: error ? "error.main" : "divider", 
        borderRadius: "12px", 
        bgcolor: "white",
        minWidth: 0,
        width: "100%",
        boxSizing: "border-box",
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
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, minWidth: 0 }}>
            {React.cloneElement(icon, { fontSize: "small", color: error ? "error" : "primary", sx: { flexShrink: 0 } })}
            <Typography variant="caption" fontWeight={600} color={error ? "error" : "text.secondary"} sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {label}
            </Typography>
        </Box>
        <Box sx={{ minWidth: 0, width: "100%", boxSizing: "border-box" }}>
            {children}
        </Box>
    </Box>
);

// ═══════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════
const SuperAdminFollowups = () => {
    const { showSnackbar } = useSnackbar();
    const token = sessionStorage.getItem("token");

    const [myRole, setMyRole] = useState(null);
    const [myGuid, setMyGuid] = useState("");

    const [superAdmins, setSuperAdmins] = useState([]);
    const [admins, setAdmins] = useState([]);
    const [orgs, setOrgs] = useState([]);
    const [leads, setLeads] = useState([]);
    const [orgLeads, setOrgLeads] = useState([]);
    const [usersInOrg, setUsersInOrg] = useState([]);

    // ── table ──
    const [followups, setFollowups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    // ── filters ──
    const [filters, setFilters] = useState({ admin_guid: "", user_guid: "", organization_guid: "" });

    // ── modal ──
    const [modalOpen, setModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState("add");
    const [saving, setSaving] = useState(false);

    // ── view ──
    const [viewOpen, setViewOpen] = useState(false);
    const [viewFollowup, setViewFollowup] = useState(null);

    // ── delete ──
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [followupToDelete, setFollowupToDelete] = useState(null);

    // ── form ──
    const emptyForm = {
        super_admin_guid: "", admin_guid: "", organization_guid: "",
        lead_id: "", type: "Call",
        date: new Date().toISOString().split("T")[0],
        time: "", status: "Pending", assigned_to: "", outcome: "",
        followup_guid: "",
    };
    const [form, setForm] = useState(emptyForm);
    const [errors, setErrors] = useState({});

    const API = apiEndpoints.superFollowups;
    const authHeaders = { Authorization: `Bearer ${token}` };

    // ════════════════════ FETCHERS ════════════════════

    const fetchFollowups = async (currentFilters = filters) => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (currentFilters.admin_guid) queryParams.append("admin_guid", currentFilters.admin_guid);
            if (currentFilters.user_guid) queryParams.append("user_guid", currentFilters.user_guid);
            if (currentFilters.organization_guid) queryParams.append("org_guid", currentFilters.organization_guid);

            const url = queryParams.toString() ? `${API}?${queryParams.toString()}` : API;
            const res = await fetch(url, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setFollowups(data.data || []);
            else showSnackbar(data.error || "Failed to fetch followups", "error");
        } catch (err) { console.error(err); showSnackbar("Error loading followups", "error"); }
        finally { setLoading(false); }
    };

    const handleFilterChange = (newFilters) => {
        setFilters(newFilters);
        fetchFollowups(newFilters);
    };

    const fetchMyRole = async () => {
        try {
            const res = await fetch(`${API}?action=my_role`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) { setMyRole(data.role); setMyGuid(data.super_admin_guid || ""); }
        } catch (err) { console.error(err); }
    };

    const fetchSuperAdmins = async () => {
        try {
            const res = await fetch(`${API}?action=super_admins`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setSuperAdmins(data.data || []);
        } catch (err) { console.error(err); }
    };

    const fetchAdmins = async (sa_guid, skipClear = false) => {
        if (!skipClear) {
            setAdmins([]); setOrgs([]); setOrgLeads([]); setUsersInOrg([]);
            setForm(p => ({ ...p, admin_guid: "", organization_guid: "", lead_id: "", assigned_to: "" }));
        }
        if (!sa_guid) return;
        try {
            const res = await fetch(`${API}?action=admins&super_admin_guid=${sa_guid}`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setAdmins(data.data || []);
        } catch (err) { console.error(err); }
    };

    const fetchOrgs = async (admin_guid, skipClear = false) => {
        if (!skipClear) {
            setOrgs([]); setOrgLeads([]); setUsersInOrg([]);
            setForm(p => ({ ...p, organization_guid: "", lead_id: "", assigned_to: "" }));
        }
        if (!admin_guid) return;
        try {
            const res = await fetch(`${API}?action=orgs&admin_guid=${admin_guid}`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setOrgs(data.data || []);
        } catch (err) { console.error(err); }
    };

    const fetchOrgData = async (org_guid, skipClear = false) => {
        if (!skipClear) {
            setOrgLeads([]); setUsersInOrg([]);
            setForm(p => ({ ...p, lead_id: "", assigned_to: "" }));
        }
        if (!org_guid) return;
        try {
            const [leadsRes, usersRes] = await Promise.all([
                fetch(`${API}?action=leads&org_guid=${org_guid}`, { headers: authHeaders }),
                fetch(`${API}?action=users_in_org&org_guid=${org_guid}`, { headers: authHeaders }),
            ]);
            const leadsData = await leadsRes.json();
            const usersData = await usersRes.json();
            if (leadsData.success) setOrgLeads(leadsData.data || []);
            if (usersData.success) setUsersInOrg(usersData.data || []);
        } catch (err) { console.error(err); }
    };

    useEffect(() => { fetchFollowups(); fetchMyRole(); }, []);

    // ════════════════════ MODAL OPENERS ════════════════════

    const openAdd = () => {
        setErrors({}); setAdmins([]); setOrgs([]); setOrgLeads([]); setUsersInOrg([]);
        setModalMode("add");
        if (myRole === 1) {
            setForm({ ...emptyForm, super_admin_guid: myGuid });
            fetchAdmins(myGuid);
        } else {
            setForm(emptyForm);
            fetchSuperAdmins();
        }
        setModalOpen(true);
    };

    const openEdit = (f) => {
        setForm({
            super_admin_guid: f.super_admin_guid || "", 
            admin_guid: f.admin_guid || "",
            organization_guid: f.organization_guid || "",
            lead_id: f.lead_guid || "", type: f.type || "Call",
            date: f.date || "", time: f.time || "",
            status: f.status || "Pending", assigned_to: f.assigned_to_guid || "",
            outcome: f.outcome || "", followup_guid: f.followup_guid || "",
        });
        setErrors({});

        // Pre-populate orgLeads with current lead to avoid blank display during fetch
        setOrgLeads([{
            lead_guid: f.lead_guid,
            client_name: f.lead_name || "Loading..."
        }]);
        
        // Hierarchical fetech for lookups
        if (myRole === 0) {
            fetchSuperAdmins();
            if (f.super_admin_guid) fetchAdmins(f.super_admin_guid, true);
        } else {
            fetchAdmins(myGuid, true);
        }

        if (f.admin_guid) fetchOrgs(f.admin_guid, true);
        if (f.organization_guid) fetchOrgData(f.organization_guid, true);

        setModalMode("edit");
        setModalOpen(true);
    };

    // ════════════════════ FORM HANDLERS ════════════════════

    const handleFormChange = (e) => {
        const { name, value } = e.target;
        setForm(p => ({ ...p, [name]: value }));
        setErrors(p => ({ ...p, [name]: "" }));
        if (name === "super_admin_guid") fetchAdmins(value);
        if (name === "admin_guid") fetchOrgs(value);
        if (name === "organization_guid") fetchOrgData(value);
    };

    const validate = () => {
        const e = {};
        if (modalMode === "add") {
            if (myRole === 0 && !form.super_admin_guid) e.super_admin_guid = "Please select an Admin";
            if (!form.admin_guid) e.admin_guid = "Please select a user";
            if (!form.organization_guid) e.organization_guid = "Please select an organization";
        }
        if (!form.lead_id) e.lead_id = "Lead is required";
        if (!form.date) e.date = "Date is required";
        if (!form.time) e.time = "Time is required";
        if (!form.assigned_to) e.assigned_to = "Assigned user is required";
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    // ════════════════════ SAVE ════════════════════

    const handleSave = async () => {
        if (!validate()) return;
        setSaving(true);
        const body = {
            organization_guid: form.organization_guid,
            lead_id: form.lead_id, type: form.type,
            date: form.date, time: form.time,
            status: form.status, assigned_to: form.assigned_to,
            outcome: form.outcome,
        };
        if (modalMode === "edit") body.followup_guid = form.followup_guid;

        try {
            const res = await fetch(API, {
                method: modalMode === "add" ? "POST" : "PUT",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (data.success) {
                showSnackbar(modalMode === "add" ? "Followup created successfully" : "Followup updated successfully", "success");
                setModalOpen(false); fetchFollowups();
            } else { showSnackbar(data.error || "Operation failed", "error"); }
        } catch (err) { console.error(err); showSnackbar("Error saving followup", "error"); }
        finally { setSaving(false); }
    };

    // ════════════════════ DELETE ════════════════════

    const handleDelete = async () => {
        if (!followupToDelete) return;
        try {
            const res = await fetch(`${API}?action=delete`, {
                method: "POST",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({ followup_guid: followupToDelete, action: "delete" }),
            });
            const data = await res.json();
            if (data.success) { showSnackbar("Followup deleted successfully", "success"); fetchFollowups(); }
            else showSnackbar(data.error || "Delete failed", "error");
        } catch (err) { console.error(err); showSnackbar("Error deleting followup", "error"); }
        finally { setDeleteOpen(false); setFollowupToDelete(null); }
    };

    // ════════════════════ MARK COMPLETE ════════════════════

    const handleMarkComplete = async (f) => {
        try {
            const res = await fetch(API, {
                method: "PUT",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({
                    followup_guid: f.followup_guid,
                    lead_id: f.lead_guid, type: f.type,
                    date: f.date, time: f.time,
                    status: "Completed", assigned_to: f.assigned_to_guid,
                    outcome: f.outcome,
                    organization_guid: f.organization_guid,
                }),
            });
            const data = await res.json();
            if (data.success) { showSnackbar("Marked as completed", "success"); fetchFollowups(); }
            else showSnackbar(data.error || "Failed", "error");
        } catch (err) { console.error(err); showSnackbar("Error", "error"); }
    };

    // ════════════════════ FILTER ════════════════════

    const filtered = followups.filter((f) => {
        const q = searchQuery.toLowerCase();
        return (
            f.lead_name?.toLowerCase().includes(q) ||
            f.type?.toLowerCase().includes(q) ||
            f.status?.toLowerCase().includes(q) ||
            f.assigned_to_name?.toLowerCase().includes(q) ||
            f.org_name?.toLowerCase().includes(q) ||
            f.outcome?.toLowerCase().includes(q) ||
            f.date?.includes(q)
        );
    });

    // ════════════════════ RENDER ════════════════════

    return (
        <PageContainer
            title="All Followups"
            subtitle={`Manage followups across all organizations — ${followups.length} total`}
            action={
                <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd} sx={{ backgroundColor: "#3e2929" }}>
                    New Follow-up
                </Button>
            }
        >
            {/* Hierarchical Filter */}
            <SuperAdminFilter 
              apiRoot={API} 
              onFilterChange={handleFilterChange} 
            />
            {/* Table */}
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
                                <TableCell sx={{ fontWeight: 600 }}>Lead Name</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Type</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Date</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Time</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Status</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Assigned To</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Organization</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Outcome</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {followups
                                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                                .map((f) => (
                                    <TableRow key={f.followup_guid || f.id} hover>
                                        <TableCell>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                                                <Avatar sx={{ width: 32, height: 32, bgcolor: "#3e2929", fontSize: "0.8rem", fontWeight: 700 }}>
                                                    {f.lead_name?.charAt(0)?.toUpperCase() || "?"}
                                                </Avatar>
                                                <Typography variant="body2" fontWeight={500}>{f.lead_name || "—"}</Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell align="center">{f.type || "—"}</TableCell>
                                        <TableCell align="center">{f.date || "—"}</TableCell>
                                        <TableCell align="center">{f.time || "—"}</TableCell>
                                        <TableCell align="center">
                                            <Chip label={f.status || "Pending"} color={getStatusChipColor(f.status)} size="small"
                                                sx={{ fontWeight: 600, borderRadius: "6px", fontSize: "0.75rem", minWidth: 90 }} />
                                        </TableCell>
                                        <TableCell align="center">{f.assigned_to_name || "—"}</TableCell>
                                        <TableCell>
                                            <Chip label={f.org_name || "Unknown"} size="small" variant="outlined" sx={{ borderRadius: "6px", fontWeight: 500 }} />
                                        </TableCell>
                                        <TableCell sx={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {f.outcome || "—"}
                                        </TableCell>
                                        <TableCell align="center">
                                            <Box sx={{ display: "flex", justifyContent: "center", gap: 0.5 }}>
                                                <Tooltip title="View">
                                                    <IconButton size="small" color="primary" onClick={() => { setViewFollowup(f); setViewOpen(true); }}>
                                                        <ViewIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Edit">
                                                    <IconButton size="small" color="primary" onClick={() => openEdit(f)}>
                                                        <EditIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                {f.status !== "Completed" && (
                                                    <Tooltip title="Mark Complete">
                                                        <IconButton size="small" color="success" onClick={() => handleMarkComplete(f)}>
                                                            <CheckCircleIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                )}
                                                <Tooltip title="Delete">
                                                    <IconButton size="small" color="error" onClick={() => { setFollowupToDelete(f.followup_guid); setDeleteOpen(true); }}>
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            {followups.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                                        <Typography color="text.secondary">No followups found.</Typography>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
                <TablePagination
                    rowsPerPageOptions={[5, 10, 25, 50]}
                    component="div" count={followups.length} rowsPerPage={rowsPerPage} page={page}
                    onPageChange={(_, p) => setPage(p)}
                    onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
                />
            </DataTableCard>
            )}

            {/* ═══ ADD / EDIT MODAL ═══ */}
            <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: "16px" } }}>
                <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", pb: 1 }}>
                    <Typography fontWeight={700} fontSize="1.1rem">
                        {modalMode === "add" ? "New Follow-up" : "Edit Follow-up"}
                    </Typography>
                    <IconButton onClick={() => setModalOpen(false)} size="small"><CloseIcon /></IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ bgcolor: "#f8fafc", pt: 3, overflowX: "hidden" }}>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: 2.5, minWidth: 0 }}>

                        {/* ── Admin (role 0 only) ── */}
                        {myRole === 0 && (
                            <FieldCard label="SELECT ADMIN" icon={<AdminIcon />} error={errors.super_admin_guid}>
                                <TextField select fullWidth size="small" name="super_admin_guid" value={form.super_admin_guid}
                                    onChange={handleFormChange} error={!!errors.super_admin_guid} helperText={errors.super_admin_guid}>
                                    <MenuItem value="">— Select Admin —</MenuItem>
                                    {superAdmins.map(sa => <MenuItem key={sa.super_admin_guid} value={sa.super_admin_guid}>{sa.full_name} ({sa.email})</MenuItem>)}
                                </TextField>
                            </FieldCard>
                        )}

                        {/* ── User (Owner) ── */}
                        <FieldCard label="SELECT USER (OWNER)" icon={<PersonIcon />} error={errors.admin_guid}>
                            <TextField select fullWidth size="small" name="admin_guid" value={form.admin_guid}
                                onChange={handleFormChange} disabled={myRole === 0 && !form.super_admin_guid}
                                error={!!errors.admin_guid}
                                helperText={errors.admin_guid || (myRole === 0 && !form.super_admin_guid ? "Select an Admin first" : "")}>
                                <MenuItem value="">— Select User —</MenuItem>
                                {admins.map(a => <MenuItem key={a.user_guid} value={a.user_guid}>{a.name} ({a.email})</MenuItem>)}
                            </TextField>
                        </FieldCard>

                        {/* ── Organization ── */}
                        <FieldCard label="SELECT ORGANIZATION" icon={<BusinessIcon />} error={errors.organization_guid}>
                            <TextField select fullWidth size="small" name="organization_guid" value={form.organization_guid}
                                onChange={handleFormChange} disabled={!form.admin_guid}
                                error={!!errors.organization_guid}
                                helperText={errors.organization_guid || (!form.admin_guid ? "Select a user first" : "")}>
                                <MenuItem value="">— Select Organization —</MenuItem>
                                {orgs.map(o => <MenuItem key={o.organization_guid} value={o.organization_guid}>{o.org_name}</MenuItem>)}
                            </TextField>
                        </FieldCard>

                        {/* spacer for grid alignment when role=1 odd dropdowns */}
                        {myRole === 1 && <Box />}

                        <Divider sx={{ gridColumn: "1 / -1", my: 0.5 }} />

                        {/* ── Lead ── */}
                        <FieldCard label="LEAD" icon={<PersonIcon />} error={errors.lead_id}>
                            <TextField select fullWidth size="small" name="lead_id" value={form.lead_id}
                                onChange={handleFormChange}
                                disabled={!form.organization_guid}
                                error={!!errors.lead_id}
                                helperText={errors.lead_id || (!form.organization_guid ? "Select an organization first" : "")}>
                                {orgLeads.length === 0 ? (
                                    <MenuItem value="" disabled>No leads available</MenuItem>
                                ) : [
                                    <MenuItem key="empty" value="">— Select Lead —</MenuItem>,
                                    ...orgLeads.map(l => <MenuItem key={l.lead_guid} value={l.lead_guid}>{l.client_name}</MenuItem>),
                                ]}
                            </TextField>
                        </FieldCard>

                        {/* ── Type ── */}
                        <FieldCard label="TYPE" icon={<CategoryIcon />}>
                            <TextField select fullWidth size="small" name="type" value={form.type}
                                onChange={handleFormChange}>
                                {TYPE_OPTIONS.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                            </TextField>
                        </FieldCard>

                        {/* ── Date ── */}
                        <FieldCard label="DATE" icon={<EventIcon />} error={errors.date}>
                            <TextField type="date" fullWidth size="small" name="date" value={form.date}
                                onChange={handleFormChange} error={!!errors.date} helperText={errors.date}
                                InputLabelProps={{ shrink: true }} />
                        </FieldCard>

                        {/* ── Time ── */}
                        <FieldCard label="TIME" icon={<TimeIcon />} error={errors.time}>
                            <TextField type="time" fullWidth size="small" name="time" value={form.time}
                                onChange={handleFormChange} error={!!errors.time} helperText={errors.time} />
                        </FieldCard>

                        {/* ── Assigned To ── */}
                        <FieldCard label="ASSIGNED TO" icon={<AssignedIcon />} error={errors.assigned_to}>
                            <TextField select fullWidth size="small" name="assigned_to" value={form.assigned_to}
                                onChange={handleFormChange}
                                disabled={!form.organization_guid}
                                error={!!errors.assigned_to}
                                helperText={errors.assigned_to || (!form.organization_guid ? "Select an organization first" : "")}>
                                {usersInOrg.length === 0 ? (
                                    <MenuItem value="" disabled>No users available</MenuItem>
                                ) : [
                                    <MenuItem key="empty" value="">— Select User —</MenuItem>,
                                    ...usersInOrg.map(u => <MenuItem key={u.user_guid} value={u.user_guid}>{u.name}</MenuItem>),
                                ]}
                            </TextField>
                        </FieldCard>

                        {/* ── Status ── */}
                        <FieldCard label="STATUS" icon={<StatusIcon />}>
                            <TextField select fullWidth size="small" name="status" value={form.status}
                                onChange={handleFormChange}>
                                {STATUS_OPTIONS.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                            </TextField>
                        </FieldCard>

                        {/* ── Outcome ── */}
                        <Box sx={{ gridColumn: "1 / -1" }}>
                            <FieldCard label="OUTCOME / NOTES" icon={<NotesIcon />}>
                                <TextField fullWidth size="small" name="outcome" value={form.outcome}
                                    onChange={handleFormChange} placeholder="Enter notes..." multiline rows={3} />
                            </FieldCard>
                        </Box>

                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setModalOpen(false)} variant="outlined">Cancel</Button>
                    <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ backgroundColor: "#3e2929", minWidth: 120 }}>
                        {saving ? <CircularProgress size={20} color="inherit" /> : modalMode === "add" ? "Create Follow-up" : "Save Changes"}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ═══ VIEW DIALOG ═══ */}
            <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: "16px", overflow: "hidden", display: "flex", flexDirection: "column" } }}>
                {viewFollowup && (
                    <>
                        <Box sx={{ background: "linear-gradient(135deg, #5D4037 0%, #3e2929 100%)", color: "white", p: 4, display: "flex", flexDirection: "column", alignItems: "center", position: "relative", flexShrink: 0 }}>
                            <IconButton onClick={() => setViewOpen(false)} sx={{ position: "absolute", top: 12, right: 12, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><CloseIcon /></IconButton>
                            <IconButton onClick={() => { setViewOpen(false); openEdit(viewFollowup); }} sx={{ position: "absolute", top: 12, right: 56, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><EditIcon fontSize="small" /></IconButton>
                            <Avatar sx={{ width: 70, height: 70, bgcolor: "white", color: "#3e2929", fontSize: "2rem", fontWeight: 800, mb: 1.5 }}>
                                {viewFollowup.lead_name?.charAt(0)}
                            </Avatar>
                            <Typography variant="h6" fontWeight={700}>{viewFollowup.lead_name}</Typography>
                            <Typography variant="body2" sx={{ opacity: 0.85 }}>{viewFollowup.type} — {viewFollowup.date}</Typography>
                            <Chip label={viewFollowup.status || "Pending"} sx={{ mt: 1.5, bgcolor: "rgba(255,255,255,0.2)", color: "white", fontWeight: 600 }} />
                        </Box>
                        <DialogContent sx={{ p: 0, bgcolor: "#f8fafc" }}>
                            <Box sx={{ p: 3, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
                                <InfoCard label="DATE" value={viewFollowup.date} />
                                <InfoCard label="TIME" value={viewFollowup.time} />
                                <InfoCard label="TYPE" value={viewFollowup.type} />
                                <InfoCard label="ASSIGNED TO" value={viewFollowup.assigned_to_name} />
                                <InfoCard label="ORGANIZATION" value={viewFollowup.org_name} />
                                <InfoCard label="STATUS" value={viewFollowup.status} />
                                {viewFollowup.outcome && <InfoCard label="OUTCOME" value={viewFollowup.outcome} fullWidth />}
                            </Box>
                        </DialogContent>
                        <Box sx={{ p: 2, borderTop: "1px solid #e2e8f0", flexShrink: 0, bgcolor: "white" }}>
                            <Button fullWidth variant="contained" sx={{ backgroundColor: "#3e2929", borderRadius: "8px" }} onClick={() => setViewOpen(false)}>Close</Button>
                        </Box>
                    </>
                )}
            </Dialog>

            {/* ═══ DELETE ═══ */}
            <ConfirmationDialog
                open={deleteOpen}
                title="Delete Follow-up?"
                content="Are you sure you want to delete this follow-up? This action cannot be undone."
                onConfirm={handleDelete}
                onCancel={() => { setDeleteOpen(false); setFollowupToDelete(null); }}
                confirmText="Delete"
                severity="error"
            />
        </PageContainer>
    );
};

export default SuperAdminFollowups;
