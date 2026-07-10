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
    LocalPhone as PhoneIcon,
    Map as MapIcon,
    Info as InfoIcon,
    Storefront as StorefrontIcon,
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
    switch ((status || "").toLowerCase()) {
        case "active": return "success";
        case "inactive": return "warning";
        default: return "default";
    }
};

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
const SuperAdminOrganizations = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
    const { showSnackbar } = useSnackbar();
    const token = sessionStorage.getItem("token");

    // ── role ──
    const [myRole, setMyRole] = useState(null);
    const [myGuid, setMyGuid] = useState("");

    // ── table ──
    const [organizations, setOrganizations] = useState([]);
    const [superAdmins, setSuperAdmins] = useState([]);
    const [admins, setAdmins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    // ── filters ──
    const [filters, setFilters] = useState({ admin_guid: "", user_guid: "" });

    // ── modal ──
    const [modalOpen, setModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState("add");
    const [saving, setSaving] = useState(false);

    // ── view ──
    const [viewOpen, setViewOpen] = useState(false);
    const [viewOrg, setViewOrg] = useState(null);

    // ── delete ──
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [orgToDelete, setOrgToDelete] = useState(null);

    // ── form ──
    const emptyForm = {
        super_admin_guid: "", admin_guid: "",
        company_name: "", email: "", phone_number: "", physical_address: "",
        status: "Active", organization_guid: "",
    };
    const [form, setForm] = useState(emptyForm);
    const [errors, setErrors] = useState({});

    const API = apiEndpoints.superOrganizations;
    const authHeaders = { Authorization: `Bearer ${token}` };

    // ════════════════════ FETCHERS ════════════════════

    const fetchOrganizations = async (currentFilters = filters) => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (currentFilters.admin_guid) queryParams.append("admin_guid", currentFilters.admin_guid);
            if (currentFilters.user_guid) queryParams.append("user_guid", currentFilters.user_guid);

            const url = queryParams.toString() ? `${API}?${queryParams.toString()}` : API;
            const res = await fetch(url, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setOrganizations(data.data || []);
            else showSnackbar(data.error || "Failed to fetch organizations", "error");
        } catch (err) { console.error(err); showSnackbar("Error loading organizations", "error"); }
        finally { setLoading(false); }
    };

    const handleFilterChange = (newFilters) => {
        setFilters(newFilters);
        fetchOrganizations(newFilters);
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
            setAdmins([]);
            setForm(p => ({ ...p, admin_guid: "" }));
        }
        if (!sa_guid) return;
        try {
            const res = await fetch(`${API}?action=admins&super_admin_guid=${sa_guid}`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setAdmins(data.data || []);
        } catch (err) { console.error(err); }
    };

    useEffect(() => { fetchOrganizations(); fetchMyRole(); }, []);

    // ════════════════════ MODAL OPENERS ════════════════════

    const openAdd = () => {
        setErrors({}); setAdmins([]);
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

    const openEdit = (org) => {
        const sa_guid = org.super_admin_guid || "";
        setForm({
            super_admin_guid: sa_guid, 
            admin_guid: org.user_guid || "",
            company_name: org.company_name || "", email: org.email || "",
            phone_number: org.phone_number || "", physical_address: org.physical_address || "",
            status: org.status || "Active", organization_guid: org.organization_guid,
        });
        setErrors({});
        
        if (myRole === 0) {
            fetchSuperAdmins();
            if (sa_guid) fetchAdmins(sa_guid, true);
        } else {
            fetchAdmins(myGuid, true);
        }
        
        setModalMode("edit");
        setModalOpen(true);
    };

    // ════════════════════ FORM HANDLERS ════════════════════

    const handleFormChange = (e) => {
        const { name, value } = e.target;
        // Phone: only digits, max 10
        if (name === "phone_number") {
            const digits = value.replace(/\D/g, "");
            if (digits.length <= 10) setForm(p => ({ ...p, phone_number: digits }));
            return;
        }
        setForm(p => ({ ...p, [name]: value }));
        setErrors(p => ({ ...p, [name]: "" }));
        if (name === "super_admin_guid") {
            setForm(p => ({ ...p, admin_guid: "" }));
            fetchAdmins(value);
        }
    };

    const validate = () => {
        const e = {};
        if (myRole === 0 && !form.super_admin_guid) e.super_admin_guid = "Please select an Admin";
        if (!form.admin_guid) e.admin_guid = "Please select a user";
        if (!form.company_name.trim()) e.company_name = "Company name is required";
        if (!form.email.trim()) {
            e.email = "Email is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
            e.email = "Enter a valid email";
        }
        if (!form.phone_number.trim()) {
            e.phone_number = "Phone number is required";
        } else if (!/^[0-9]{10}$/.test(form.phone_number.trim())) {
            e.phone_number = "Phone must be 10 digits";
        }
        if (!form.physical_address.trim()) e.physical_address = "Address is required";
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    // ════════════════════ SAVE ════════════════════

    const handleSave = async () => {
        if (!validate()) return;
        setSaving(true);
        const body = {
            company_name: form.company_name, email: form.email,
            phone_number: form.phone_number, physical_address: form.physical_address,
            status: form.status,
            user_guid: form.admin_guid,
        };
        if (modalMode === "edit") {
            body.organization_guid = form.organization_guid;
        }

        try {
            const res = await fetch(API, {
                method: modalMode === "add" ? "POST" : "PUT",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (data.success) {
                showSnackbar(modalMode === "add" ? "Organization created successfully" : "Organization updated successfully", "success");
                setModalOpen(false); fetchOrganizations();
            } else { showSnackbar(data.error || "Operation failed", "error"); }
        } catch (err) { console.error(err); showSnackbar("Error saving organization", "error"); }
        finally { setSaving(false); }
    };

    // ════════════════════ DELETE ════════════════════

    const handleDelete = async () => {
        if (!orgToDelete) return;
        try {
            const res = await fetch(API, {
                method: "DELETE",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({ organization_guid: orgToDelete }),
            });
            const data = await res.json();
            if (data.success) { showSnackbar("Organization deleted successfully", "success"); fetchOrganizations(); }
            else showSnackbar(data.error || "Delete failed", "error");
        } catch (err) { console.error(err); showSnackbar("Error deleting organization", "error"); }
        finally { setDeleteOpen(false); setOrgToDelete(null); }
    };

    // ════════════════════ FILTER ════════════════════

    const filtered = organizations;

    // ════════════════════ RENDER ════════════════════

    return (
        <PageContainer
            title="All Organizations"
            subtitle={`Manage organizations across all admins — ${organizations.length} total`}
            action={
                <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd} sx={{ backgroundColor: "#3e2929" }}>
                    Add Organization
                </Button>
            }
        >

            {/* Hierarchical Filter */}
            <SuperAdminFilter 
              apiRoot={API} 
              onFilterChange={handleFilterChange} 
              hideOrganization={true}
            />
            {/* Table */}
            {loading ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 8, bgcolor: "white", borderRadius: "12px", border: "1px solid #e2e8f0" }}>
                    <CircularProgress />
                </Box>
            ) : (
                <DataTableCard>
                <TableContainer sx={{ overflowX: "auto" }}>
                    <Table>
                        <TableHead sx={{ bgcolor: "grey.50" }}>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 600 }}>Company Name</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Phone</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Admin</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filtered
                                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                                .map((org) => (
                                    <TableRow key={org.organization_guid} hover>
                                        <TableCell>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                                                <Avatar sx={{ width: 32, height: 32, bgcolor: "#3e2929", fontSize: "0.8rem", fontWeight: 700 }}>
                                                    {org.company_name?.charAt(0)?.toUpperCase() || "?"}
                                                </Avatar>
                                                <Typography variant="body2" fontWeight={500}>{org.company_name || "—"}</Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={{ color: "text.secondary" }}>{org.email || "—"}</TableCell>
                                        <TableCell>{org.phone_number || "—"}</TableCell>
                                        <TableCell sx={{ fontSize: "0.82rem" }}>{org.admin_name || "—"}</TableCell>
                                        <TableCell>
                                            <Chip label={org.status || "Active"} color={getStatusColor(org.status)} size="small" sx={{ fontWeight: 600, textTransform: "capitalize" }} />
                                        </TableCell>
                                        <TableCell align="center">
                                            <Box sx={{ display: "flex", justifyContent: "center", gap: 0.5 }}>
                                                <Tooltip title="View">
                                                    <IconButton size="small" color="primary" onClick={() => { setViewOrg(org); setViewOpen(true); }}>
                                                        <ViewIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Edit">
                                                    <IconButton size="small" color="primary" onClick={() => openEdit(org)}>
                                                        <EditIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Delete">
                                                    <IconButton size="small" color="error" onClick={() => { setOrgToDelete(org.organization_guid); setDeleteOpen(true); }}>
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            {filtered.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={6} align="center" sx={{ py: 8 }}>
                                        <Typography color="text.secondary">No organizations found.</Typography>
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
                        {modalMode === "add" ? "Add New Organization" : "Edit Organization"}
                    </Typography>
                    <IconButton onClick={() => setModalOpen(false)} size="small"><CloseIcon /></IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ bgcolor: "#f8fafc", p: { xs: 2.5, sm: 4 }, overflowX: "hidden" }}>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: 2.5, mt: 1.5, minWidth: 0 }}>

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
                        
                        {/* ── User ── */}
                        <FieldCard label="SELECT USER" icon={<PersonIcon />} error={errors.admin_guid}>
                            <TextField select fullWidth size="small" name="admin_guid" value={form.admin_guid}
                                onChange={handleFormChange} disabled={myRole === 0 && !form.super_admin_guid}
                                error={!!errors.admin_guid}
                                helperText={errors.admin_guid || (myRole === 0 && !form.super_admin_guid ? "Select an Admin first" : "")}>
                                <MenuItem value="">— Select User —</MenuItem>
                                {admins.map(a => <MenuItem key={a.user_guid} value={a.user_guid}>{a.name} ({a.email})</MenuItem>)}
                            </TextField>
                        </FieldCard>

                        {/* spacer for grid when role=1 (only 1 dropdown) */}
                        {myRole === 1 && <Box />}

                        <Divider sx={{ gridColumn: "1 / -1", my: 0.5 }} />

                        {/* ── Company Name ── */}
                        <FieldCard label="COMPANY NAME" icon={<StorefrontIcon />} error={errors.company_name}>
                            <TextField fullWidth size="small" name="company_name" value={form.company_name}
                                onChange={handleFormChange} placeholder="Enter company name"
                                error={!!errors.company_name} helperText={errors.company_name} />
                        </FieldCard>

                        {/* ── Email ── */}
                        <FieldCard label="EMAIL" icon={<EmailIcon />} error={errors.email}>
                            <TextField fullWidth size="small" name="email" type="email" value={form.email}
                                onChange={handleFormChange} placeholder="Enter email"
                                error={!!errors.email} helperText={errors.email} />
                        </FieldCard>

                        {/* ── Phone ── */}
                        <FieldCard label="PHONE NUMBER" icon={<PhoneIcon />} error={errors.phone_number}>
                            <TextField fullWidth size="small" name="phone_number" value={form.phone_number}
                                onChange={handleFormChange} placeholder="Enter phone number"
                                error={!!errors.phone_number} helperText={errors.phone_number}
                                inputProps={{ maxLength: 10, inputMode: "numeric" }} />
                        </FieldCard>

                        {/* ── Status ── */}
                        <FieldCard label="STATUS" icon={<InfoIcon />}>
                            <TextField select fullWidth size="small" name="status" value={form.status}
                                onChange={handleFormChange}>
                                <MenuItem value="Active">Active</MenuItem>
                                <MenuItem value="Inactive">Inactive</MenuItem>
                            </TextField>
                        </FieldCard>

                        {/* ── Address (full width) ── */}
                        <FieldCard label="PHYSICAL ADDRESS" icon={<MapIcon />} error={errors.physical_address}>
                            <Box sx={{ gridColumn: "1 / -1" }}>
                                <TextField fullWidth size="small" name="physical_address" value={form.physical_address}
                                    onChange={handleFormChange} placeholder="Enter address" multiline rows={3}
                                    error={!!errors.physical_address} helperText={errors.physical_address} />
                            </Box>
                        </FieldCard>

                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 3, flexDirection: { xs: "column", sm: "row" }, gap: 1.5 }}>
                    <Button onClick={() => setModalOpen(false)} variant="outlined" fullWidth={isMobile}>Cancel</Button>
                    <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ backgroundColor: "#3e2929", minWidth: 120, width: { xs: "100%", sm: "auto" } }}>
                        {saving ? <CircularProgress size={20} color="inherit" /> : modalMode === "add" ? "Create Organization" : "Save Changes"}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ═══ VIEW DIALOG ═══ */}
            <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: "16px", overflow: "hidden", display: "flex", flexDirection: "column" } }}>
                {viewOrg && (
                    <>
                        <Box sx={{ background: "linear-gradient(135deg, #5D4037 0%, #3e2929 100%)", color: "white", p: 4, display: "flex", flexDirection: "column", alignItems: "center", position: "relative", flexShrink: 0 }}>
                            <IconButton onClick={() => setViewOpen(false)} sx={{ position: "absolute", top: 12, right: 12, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><CloseIcon /></IconButton>
                            <IconButton onClick={() => { setViewOpen(false); openEdit(viewOrg); }} sx={{ position: "absolute", top: 12, right: 56, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><EditIcon fontSize="small" /></IconButton>
                            <Avatar sx={{ width: 70, height: 70, bgcolor: "white", color: "#3e2929", fontSize: "2rem", fontWeight: 800, mb: 1.5 }}>
                                {viewOrg.company_name?.charAt(0)}
                            </Avatar>
                            <Typography variant="h6" fontWeight={700} color="inherit">{viewOrg.company_name}</Typography>
                            <Chip label={viewOrg.status || "Active"} sx={{ mt: 1.5, bgcolor: "rgba(255,255,255,0.2)", color: "white", fontWeight: 600 }} />
                        </Box>
                        <DialogContent sx={{ p: 0, bgcolor: "#f8fafc" }}>
                            <Box sx={{ p: 3, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                                <InfoCard label="EMAIL" value={viewOrg.email} />
                                <InfoCard label="PHONE" value={viewOrg.phone_number} />
                                <InfoCard label="ADMIN" value={viewOrg.admin_name} />
                                <InfoCard label="CREATED" value={viewOrg.created_at ? new Date(viewOrg.created_at).toLocaleDateString() : "—"} />
                                <InfoCard label="ADDRESS" value={viewOrg.physical_address} fullWidth />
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
                title="Delete Organization?"
                content="Are you sure you want to delete this organization? This action cannot be undone."
                onConfirm={handleDelete}
                onCancel={() => { setDeleteOpen(false); setOrgToDelete(null); }}
                confirmText="Delete"
                severity="error"
            />
        </PageContainer>
    );
};

export default SuperAdminOrganizations;
