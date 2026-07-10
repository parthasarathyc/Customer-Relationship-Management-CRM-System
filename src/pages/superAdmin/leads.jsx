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
    Business as BusinessIcon,
    Person as PersonIcon,
    AdminPanelSettings as AdminIcon,
    Email as EmailIcon,
    Phone as PhoneIcon,
    Notes as NotesIcon,
    Source as SourceIcon,
    AssignmentTurnedIn as StatusIcon,
    AssignmentInd as AssignedIcon,
} from "@mui/icons-material";

import LoadingSpinner from "../../components/LoadingSpinner";
import PageContainer from "../../components/PageContainer";
import DataTableCard from "../../components/DataTableCard";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import SuperAdminFilter from "../../components/SuperAdminFilter";

import apiEndpoints from "../../apiconfig";
import { useSnackbar } from "../../context/SnackbarContext";

// ─── helpers ──────
const getStatusColor = (status) => {
    const colors = {
        New: "info", Contacted: "primary", Qualified: "success",
        "Proposal Sent": "warning", Negotiation: "secondary", "Closed Won": "success",
    };
    return colors[status] || "default";
};

const STATUS_OPTIONS = ["New", "Contacted", "Qualified", "Proposal Sent", "Negotiation", "Closed Won"];
const SOURCE_OPTIONS = ["Website", "Referral", "Social Media", "Cold Call", "Email Campaign", "Other"];

const InfoCard = ({ label, value, fullWidth }) => (
    <Box sx={{ p: 2, borderRadius: "12px", bgcolor: "white", border: "1px solid #e2e8f0", gridColumn: fullWidth ? "1 / -1" : undefined }}>
        <Typography variant="caption" color="text.secondary" fontWeight={600}>{label}</Typography>
        <Typography fontWeight={600} mt={0.3} sx={{ wordBreak: "break-all" }}>{value || "—"}</Typography>
    </Box>
);

// ═══════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════
const SuperAdminLeads = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
    const { showSnackbar } = useSnackbar();
    const token = sessionStorage.getItem("token");

    const [myRole, setMyRole] = useState(null);
    const [myGuid, setMyGuid] = useState("");

    const [superAdmins, setSuperAdmins] = useState([]);
    const [admins, setAdmins] = useState([]);
    const [orgs, setOrgs] = useState([]);
    const [usersInOrg, setUsersInOrg] = useState([]);

    // ── table ──
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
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
    const [viewLead, setViewLead] = useState(null);

    // ── delete ──
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [leadToDelete, setLeadToDelete] = useState(null);

    // ── form ──
    const emptyForm = {
        super_admin_guid: "", admin_guid: "", organization_guid: "",
        client_name: "", phone: "", email: "", company: "",
        source: "Website", status: "New", assigned_to: "", remarks: "",
        id: null,
    };
    const [form, setForm] = useState(emptyForm);
    const [errors, setErrors] = useState({});

    const API = apiEndpoints.superLeads;
    const authHeaders = { Authorization: `Bearer ${token}` };

    // ════════════════════ FETCHERS ════════════════════

    const fetchLeads = async (currentFilters = filters) => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (currentFilters.admin_guid) queryParams.append("admin_guid", currentFilters.admin_guid);
            if (currentFilters.user_guid) queryParams.append("user_guid", currentFilters.user_guid);
            if (currentFilters.organization_guid) queryParams.append("org_guid", currentFilters.organization_guid);

            const url = queryParams.toString() ? `${API}?${queryParams.toString()}` : API;
            const res = await fetch(url, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setLeads(data.data || []);
            else showSnackbar(data.error || "Failed to fetch leads", "error");
        } catch (err) { console.error(err); showSnackbar("Error loading leads", "error"); }
        finally { setLoading(false); }
    };

    const handleFilterChange = (newFilters) => {
        setFilters(newFilters);
        fetchLeads(newFilters);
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
            setAdmins([]); setOrgs([]); setUsersInOrg([]);
            setForm(p => ({ ...p, admin_guid: "", organization_guid: "", assigned_to: "" }));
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
            setOrgs([]); setUsersInOrg([]);
            setForm(p => ({ ...p, organization_guid: "", assigned_to: "" }));
        }
        if (!admin_guid) return;
        try {
            const res = await fetch(`${API}?action=orgs&admin_guid=${admin_guid}`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setOrgs(data.data || []);
        } catch (err) { console.error(err); }
    };

    const fetchUsersInOrg = async (org_guid, skipClear = false) => {
        if (!skipClear) {
            setUsersInOrg([]);
            setForm(p => ({ ...p, assigned_to: "" }));
        }
        if (!org_guid) return;
        try {
            const res = await fetch(`${API}?action=users_in_org&org_guid=${org_guid}`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setUsersInOrg(data.data || []);
        } catch (err) { console.error(err); }
    };

    useEffect(() => { fetchLeads(); fetchMyRole(); }, []);

    // ════════════════════ MODAL OPENERS ════════════════════

    const openAdd = () => {
        setErrors({}); setAdmins([]); setOrgs([]); setUsersInOrg([]);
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

    const openEdit = (lead) => {
        setForm({
            super_admin_guid: lead.super_admin_guid || "", 
            admin_guid: lead.admin_guid || "",
            organization_guid: lead.organization_guid || "",
            client_name: lead.client_name || "", phone: lead.phone || "",
            email: lead.email || "", company: lead.company || "",
            source: lead.source || "Website", status: lead.status || "New",
            assigned_to: lead.assigned_to || "", remarks: lead.remarks || "",
            id: lead.id,
        });
        setErrors({});

        // Hierarchical fetech for lookups
        if (myRole === 0) {
            fetchSuperAdmins();
            if (lead.super_admin_guid) fetchAdmins(lead.super_admin_guid, true);
        } else {
            fetchAdmins(myGuid, true);
        }

        if (lead.admin_guid) fetchOrgs(lead.admin_guid, true);
        if (lead.organization_guid) fetchUsersInOrg(lead.organization_guid, true);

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
        if (name === "organization_guid") fetchUsersInOrg(value);
    };

    const validate = () => {
        const e = {};
        if (modalMode === "add") {
            if (myRole === 0 && !form.super_admin_guid) e.super_admin_guid = "Please select an Admin";
            if (!form.admin_guid) e.admin_guid = "Please select a user";
            if (!form.organization_guid) e.organization_guid = "Please select an organization";
        }
        if (!form.client_name) e.client_name = "Client name is required";
        if (!form.status) e.status = "Status is required";

        // Email validation
        if (!form.email) {
            e.email = "Email is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
            e.email = "Invalid email format";
        }

        // Phone validation
        if (!form.phone) {
            e.phone = "Phone is required";
        } else if (!/^[0-9+\s-]{10,15}$/.test(form.phone)) {
            e.phone = "Invalid phone number (10-15 digits)";
        }

        setErrors(e);
        return Object.keys(e).length === 0;
    };

    // ════════════════════ SAVE ════════════════════

    const handleSave = async () => {
        if (!validate()) return;
        setSaving(true);
        const body = {
            organization_guid: form.organization_guid,
            client_name: form.client_name, phone: form.phone, email: form.email,
            company: form.company, source: form.source, status: form.status,
            assigned_to: form.assigned_to, remarks: form.remarks,
        };
        if (modalMode === "edit") body.id = form.id;

        try {
            const res = await fetch(API, {
                method: modalMode === "add" ? "POST" : "PUT",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (data.success) {
                showSnackbar(modalMode === "add" ? "Lead created successfully" : "Lead updated successfully", "success");
                setModalOpen(false); fetchLeads();
            } else { showSnackbar(data.error || "Operation failed", "error"); }
        } catch (err) { console.error(err); showSnackbar("Error saving lead", "error"); }
        finally { setSaving(false); }
    };

    // ════════════════════ DELETE ════════════════════

    const handleDelete = async () => {
        if (!leadToDelete) return;
        try {
            const res = await fetch(API, {
                method: "DELETE",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({ id: leadToDelete }),
            });
            const data = await res.json();
            if (data.success) { showSnackbar("Lead deleted successfully", "success"); fetchLeads(); }
            else showSnackbar(data.error || "Delete failed", "error");
        } catch (err) { console.error(err); showSnackbar("Error deleting lead", "error"); }
        finally { setDeleteOpen(false); setLeadToDelete(null); }
    };

    // ════════════════════ FILTER ════════════════════

    const filtered = leads;

    // ════════════════════ RENDER ════════════════════

    return (
        <PageContainer
            title="All Leads"
            subtitle={`Manage leads across all organizations — ${leads.length} total`}
            action={
                <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd} sx={{ backgroundColor: "#3e2929" }}>
                    Add Lead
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
                                <TableCell sx={{ fontWeight: 600 }}>Client Name</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Phone</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Company</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Source</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Assigned To</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Organization</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filtered
                                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                                .map((lead) => (
                                    <TableRow key={lead.id} hover>
                                        <TableCell>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                                                <Avatar sx={{ width: 32, height: 32, bgcolor: "#3e2929", fontSize: "0.8rem", fontWeight: 700 }}>
                                                    {lead.client_name?.charAt(0)?.toUpperCase() || "?"}
                                                </Avatar>
                                                <Typography variant="body2" fontWeight={500}>{lead.client_name || "—"}</Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={{ color: "text.secondary" }}>{lead.email || "—"}</TableCell>
                                        <TableCell>{lead.phone || "—"}</TableCell>
                                        <TableCell>{lead.company || "—"}</TableCell>
                                        <TableCell>{lead.source || "—"}</TableCell>
                                        <TableCell><Chip label={lead.status || "New"} color={getStatusColor(lead.status)} size="small" sx={{ fontWeight: 600 }} /></TableCell>
                                        <TableCell sx={{ fontSize: "0.82rem" }}>{lead.assigned_name || "—"}</TableCell>
                                        <TableCell>
                                            <Chip label={lead.org_name || "Unknown"} size="small" variant="outlined" sx={{ borderRadius: "6px", fontWeight: 500 }} />
                                        </TableCell>
                                        <TableCell align="center">
                                            <Box sx={{ display: "flex", justifyContent: "center", gap: 0.5 }}>
                                                <Tooltip title="View">
                                                    <IconButton size="small" color="primary" onClick={() => { setViewLead(lead); setViewOpen(true); }}>
                                                        <ViewIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Edit">
                                                    <IconButton size="small" color="primary" onClick={() => openEdit(lead)}>
                                                        <EditIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Delete">
                                                    <IconButton size="small" color="error" onClick={() => { setLeadToDelete(lead.id); setDeleteOpen(true); }}>
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            {filtered.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                                        <Typography color="text.secondary">No leads found.</Typography>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
                <TablePagination
                    rowsPerPageOptions={[5, 10, 25, 50]}
                    component="div" count={filtered.length} rowsPerPage={rowsPerPage} page={page}
                    onPageChange={(_, p) => setPage(p)}
                    onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
                />
            </DataTableCard>
            )}

            {/* ═══ ADD / EDIT MODAL ═══ */}
            <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: "16px", m: isMobile ? 1 : 2 } }}>
                <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", pb: 1 }}>
                    <Typography fontWeight={700} fontSize="1.1rem">
                        {modalMode === "add" ? "Add New Lead" : "Edit Lead"}
                    </Typography>
                    <IconButton onClick={() => setModalOpen(false)} size="small"><CloseIcon /></IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ bgcolor: "#f8fafc", p: { xs: 2.5, sm: 4 }, overflowX: "hidden" }}>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: 2.5, minWidth: 0 }}>

                        {/* ── Admin (role 0 only) ── */}
                        {myRole === 0 && (
                            <DropdownCard label="SELECT ADMIN" icon={<AdminIcon />} error={errors.super_admin_guid}>
                                <TextField select fullWidth size="small" name="super_admin_guid" value={form.super_admin_guid}
                                    onChange={handleFormChange} error={!!errors.super_admin_guid} helperText={errors.super_admin_guid}>
                                    <MenuItem value="">— Select Admin —</MenuItem>
                                    {superAdmins.map(sa => <MenuItem key={sa.super_admin_guid} value={sa.super_admin_guid}>{sa.full_name} ({sa.email})</MenuItem>)}
                                </TextField>
                            </DropdownCard>
                        )}

                        {/* ── User (Owner) ── */}
                        <DropdownCard label="SELECT USER (OWNER)" icon={<PersonIcon />} error={errors.admin_guid}>
                            <TextField select fullWidth size="small" name="admin_guid" value={form.admin_guid}
                                onChange={handleFormChange} disabled={myRole === 0 && !form.super_admin_guid}
                                error={!!errors.admin_guid}
                                helperText={errors.admin_guid || (myRole === 0 && !form.super_admin_guid ? "Select an Admin first" : "")}>
                                <MenuItem value="">— Select User —</MenuItem>
                                {admins.map(a => <MenuItem key={a.user_guid} value={a.user_guid}>{a.name} ({a.email})</MenuItem>)}
                            </TextField>
                        </DropdownCard>

                        {/* ── Organization ── */}
                        <DropdownCard label="SELECT ORGANIZATION" icon={<BusinessIcon />} error={errors.organization_guid}>
                            <TextField select fullWidth size="small" name="organization_guid" value={form.organization_guid}
                                onChange={handleFormChange} disabled={!form.admin_guid}
                                error={!!errors.organization_guid}
                                helperText={errors.organization_guid || (!form.admin_guid ? "Select a user first" : "")}>
                                <MenuItem value="">— Select Organization —</MenuItem>
                                {orgs.map(o => <MenuItem key={o.organization_guid} value={o.organization_guid}>{o.org_name}</MenuItem>)}
                            </TextField>
                        </DropdownCard>

                        {/* spacer for grid alignment when role=1 (2 dropdowns → need filler) */}
                        {myRole === 1 && <Box />}

                        <Divider sx={{ gridColumn: "1 / -1", my: 0.5 }} />

                        {/* ── Client Name ── */}
                        <DropdownCard label="CLIENT NAME" icon={<PersonIcon />} error={errors.client_name}>
                            <TextField fullWidth size="small" name="client_name" value={form.client_name}
                                onChange={handleFormChange} placeholder="Enter client name"
                                error={!!errors.client_name} helperText={errors.client_name} />
                        </DropdownCard>

                        {/* ── Company ── */}
                        <DropdownCard label="COMPANY" icon={<BusinessIcon />}>
                            <TextField fullWidth size="small" name="company" value={form.company}
                                onChange={handleFormChange} placeholder="Enter company name" />
                        </DropdownCard>

                        {/* ── Email ── */}
                        <DropdownCard label="EMAIL" icon={<EmailIcon />} error={errors.email}>
                            <TextField fullWidth size="small" name="email" type="email" value={form.email}
                                onChange={handleFormChange} placeholder="Enter email"
                                error={!!errors.email} helperText={errors.email} />
                        </DropdownCard>

                        {/* ── Phone ── */}
                        <DropdownCard label="PHONE" icon={<PhoneIcon />} error={errors.phone}>
                            <TextField fullWidth size="small" name="phone" value={form.phone}
                                onChange={handleFormChange} placeholder="Enter phone number"
                                error={!!errors.phone} helperText={errors.phone} />
                        </DropdownCard>

                        {/* ── Status ── */}
                        <DropdownCard label="STATUS" icon={<StatusIcon />} error={errors.status}>
                            <TextField select fullWidth size="small" name="status" value={form.status}
                                onChange={handleFormChange} error={!!errors.status} helperText={errors.status}>
                                {STATUS_OPTIONS.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                            </TextField>
                        </DropdownCard>

                        {/* ── Source ── */}
                        <DropdownCard label="SOURCE" icon={<SourceIcon />}>
                            <TextField select fullWidth size="small" name="source" value={form.source}
                                onChange={handleFormChange}>
                                {SOURCE_OPTIONS.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                            </TextField>
                        </DropdownCard>

                        {/* ── Assigned To ── */}
                        <DropdownCard label="ASSIGN TO" icon={<AssignedIcon />}>
                            <TextField select fullWidth size="small" name="assigned_to" value={form.assigned_to}
                                onChange={handleFormChange}
                                disabled={!form.organization_guid}
                                helperText={!form.organization_guid ? "Select an organization first" : ""}>
                                {usersInOrg.length === 0 ? (
                                    <MenuItem value="" disabled>No users available</MenuItem>
                                ) : [
                                    <MenuItem key="empty" value="">— Select User —</MenuItem>,
                                    ...usersInOrg.map(u => <MenuItem key={u.user_guid} value={u.user_guid}>{u.name}</MenuItem>),
                                ]}
                            </TextField>
                        </DropdownCard>

                        {/* ── Remarks ── */}
                        <DropdownCard label="REMARKS" icon={<NotesIcon />}>
                            <TextField fullWidth size="small" name="remarks" value={form.remarks}
                                onChange={handleFormChange} placeholder="Enter remarks" />
                        </DropdownCard>

                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 3, flexDirection: { xs: "column", sm: "row" }, gap: 1.5 }}>
                    <Button onClick={() => setModalOpen(false)} variant="outlined" fullWidth={isMobile}>Cancel</Button>
                    <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ backgroundColor: "#3e2929", minWidth: 120, width: { xs: "100%", sm: "auto" } }}>
                        {saving ? <CircularProgress size={20} color="inherit" /> : modalMode === "add" ? "Create Lead" : "Save Changes"}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ═══ VIEW DIALOG ═══ */}
            <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: "16px", overflow: "hidden", display: "flex", flexDirection: "column" } }}>
                {viewLead && (
                    <>
                        <Box sx={{ background: "linear-gradient(135deg, #5D4037 0%, #3e2929 100%)", color: "white", p: 4, display: "flex", flexDirection: "column", alignItems: "center", position: "relative", flexShrink: 0 }}>
                            <IconButton onClick={() => setViewOpen(false)} sx={{ position: "absolute", top: 12, right: 12, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><CloseIcon /></IconButton>
                            <IconButton onClick={() => { setViewOpen(false); openEdit(viewLead); }} sx={{ position: "absolute", top: 12, right: 56, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><EditIcon fontSize="small" /></IconButton>
                            <Avatar sx={{ width: 70, height: 70, bgcolor: "white", color: "#3e2929", fontSize: "2rem", fontWeight: 800, mb: 1.5 }}>
                                {viewLead.client_name?.charAt(0)}
                            </Avatar>
                            <Typography variant="h6" fontWeight={700} color="inherit">{viewLead.client_name}</Typography>
                            <Chip label={viewLead.status || "New"} sx={{ mt: 1.5, bgcolor: "rgba(255,255,255,0.2)", color: "white", fontWeight: 600 }} />
                        </Box>
                        <DialogContent sx={{ p: 0, bgcolor: "#f8fafc" }}>
                            <Box sx={{ p: 3, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                                <InfoCard label="EMAIL" value={viewLead.email} />
                                <InfoCard label="PHONE" value={viewLead.phone} />
                                <InfoCard label="SOURCE" value={viewLead.source} />
                                <InfoCard label="ASSIGNED TO" value={viewLead.assigned_name} />
                                <InfoCard label="ORGANIZATION" value={viewLead.org_name} />
                                <InfoCard label="ADMIN" value={viewLead.admin_name} />
                                {viewLead.remarks && <InfoCard label="REMARKS" value={viewLead.remarks} fullWidth />}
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
                title="Delete Lead?"
                content="Are you sure you want to delete this lead? This action cannot be undone."
                onConfirm={handleDelete}
                onCancel={() => { setDeleteOpen(false); setLeadToDelete(null); }}
                confirmText="Delete"
                severity="error"
            />
        </PageContainer>
    );
};

// ─── Reusable card wrapper for form fields ──────
const DropdownCard = ({ label, icon, error, children }) => (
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

export default SuperAdminLeads;
