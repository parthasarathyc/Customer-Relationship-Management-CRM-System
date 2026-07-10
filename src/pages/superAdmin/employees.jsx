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
    Switch,
    useTheme,
    useMediaQuery,
} from "@mui/material";
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Visibility as ViewIcon,
    Close as CloseIcon,
    Business as BusinessIcon,
    Person as PersonIcon,
    AdminPanelSettings as AdminIcon,
    Email as EmailIcon,
    Badge as BadgeIcon,
    Lock as LockIcon,
    Info as InfoIcon,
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
const SuperAdminEmployees = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
    const { showSnackbar } = useSnackbar();
    const token = sessionStorage.getItem("token");

    const [myRole, setMyRole] = useState(null);
    const [myGuid, setMyGuid] = useState("");

    const [superAdmins, setSuperAdmins] = useState([]);
    const [admins, setAdmins] = useState([]);
    const [orgs, setOrgs] = useState([]);
    const [roles, setRoles] = useState([]);

    // ── table ──
    const [employees, setEmployees] = useState([]);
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
    const [viewEmp, setViewEmp] = useState(null);

    // ── delete ──
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [empToDelete, setEmpToDelete] = useState(null);

    // ── form ──
    const emptyForm = {
        super_admin_guid: "", admin_guid: "", organization_guid: "",
        name: "", email: "", password: "", role_guid: "", status: "Active",
        user_guid: "",
    };
    const [form, setForm] = useState(emptyForm);
    const formRef = React.useRef(emptyForm); // sync ref to read latest form
    const [errors, setErrors] = useState({});

    // Keep ref in sync whenever form changes
    const updateForm = (updater) => {
        setForm(prev => {
            const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
            formRef.current = next;
            return next;
        });
    };

    const API = apiEndpoints.superEmployees;
    const authHeaders = { Authorization: `Bearer ${token}` };

    // ════════════════════ FETCHERS ════════════════════

    const fetchEmployees = async (currentFilters = filters) => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (currentFilters.admin_guid) queryParams.append("admin_guid", currentFilters.admin_guid);
            if (currentFilters.user_guid) queryParams.append("user_guid", currentFilters.user_guid);
            if (currentFilters.organization_guid) queryParams.append("org_guid", currentFilters.organization_guid);

            const url = queryParams.toString() ? `${API}?${queryParams.toString()}` : API;
            const res = await fetch(url, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setEmployees(data.data || []);
            else showSnackbar(data.error || "Failed to fetch employees", "error");
        } catch (err) { console.error(err); showSnackbar("Error loading employees", "error"); }
        finally { setLoading(false); }
    };

    const handleFilterChange = (newFilters) => {
        setFilters(newFilters);
        fetchEmployees(newFilters);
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
            setAdmins([]); setOrgs([]); setRoles([]);
            updateForm(p => ({ ...p, admin_guid: "", organization_guid: "", role_guid: "" }));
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
            setOrgs([]);
            updateForm(p => ({ ...p, organization_guid: "", role_guid: "" }));
        }
        if (!admin_guid) return;
        try {
            const res = await fetch(`${API}?action=orgs&admin_guid=${admin_guid}`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setOrgs(data.data || []);
        } catch (err) { console.error(err); }
    };

    // Fetch roles — org_guid takes priority (exact match), admin_guid is fallback context
    const fetchRolesByOrg = async (admin_guid, org_guid, skipClear = false) => {
        if (!skipClear) {
            setRoles([]);
            updateForm(p => ({ ...p, role_guid: '' }));
        }
        if (!admin_guid && !org_guid) return;
        try {
            const params = new URLSearchParams({ action: 'roles' });
            if (org_guid) params.append('organization_guid', org_guid);
            if (admin_guid) params.append('admin_guid', admin_guid);
            const res = await fetch(`${API}?${params.toString()}`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setRoles(data.data || []);
        } catch (err) { console.error(err); }
    };

    useEffect(() => { fetchEmployees(); fetchMyRole(); }, []);

    // ════════════════════ MODAL OPENERS ════════════════════

    const openAdd = () => {
        setErrors({}); setAdmins([]); setOrgs([]); setRoles([]);
        setModalMode("add");
        if (myRole === 1) {
            updateForm({ ...emptyForm, super_admin_guid: myGuid });
            fetchAdmins(myGuid);
        } else {
            updateForm(emptyForm);
            fetchSuperAdmins();
        }
        setModalOpen(true);
    };

    const openEdit = (emp) => {
        const editForm = {
            super_admin_guid: emp.super_admin_guid || '', 
            admin_guid: emp.admin_guid_owner || emp.admin_guid || '',
            organization_guid: emp.organization_guid || '',
            name: emp.name || '', email: emp.email || '',
            password: '', role_guid: emp.role_guid || '',
            status: emp.status || 'Active', user_guid: emp.user_guid || '',
        };
        updateForm(editForm);
        setErrors({});

        // Hierarchical fetch for lookups
        if (myRole === 0) {
            fetchSuperAdmins();
            if (emp.super_admin_guid) fetchAdmins(emp.super_admin_guid, true);
        } else {
            fetchAdmins(myGuid, true);
        }

        if (emp.admin_guid_owner || emp.admin_guid) fetchOrgs(emp.admin_guid_owner || emp.admin_guid, true);
        fetchRolesByOrg(emp.admin_guid_owner || emp.admin_guid || '', emp.organization_guid || '', true);

        setModalMode('edit');
        setModalOpen(true);
    };

    // ════════════════════ FORM HANDLERS ════════════════════

    const handleFormChange = (e) => {
        const { name, value } = e.target;

        // Pure state update
        updateForm(p => ({ ...p, [name]: value }));
        setErrors(p => ({ ...p, [name]: '' }));

        // Side effects — safely outside setForm updater
        if (name === 'super_admin_guid') {
            fetchAdmins(value);
        }
        if (name === 'admin_guid') {
            fetchOrgs(value);
            fetchRolesByOrg(value, '');
        }
        if (name === 'organization_guid') {
            // Use formRef for synchronous access to current admin_guid
            fetchRolesByOrg(formRef.current.admin_guid, value);
        }
    };

    const validate = () => {
        const e = {};
        if (modalMode === "add") {
            if (myRole === 0 && !form.super_admin_guid) e.super_admin_guid = "Please select an Admin";
            if (!form.admin_guid) e.admin_guid = "Please select a user";
            if (!form.organization_guid) e.organization_guid = "Please select an organization";
        }
        if (!form.name.trim()) e.name = "Name is required";
        if (!form.email.trim()) {
            e.email = "Email is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
            e.email = "Enter a valid email";
        }
        if (!form.role_guid) e.role_guid = "Role is required";
        if (modalMode === "add" && !form.password.trim()) {
            e.password = "Password is required";
        }
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    // ════════════════════ SAVE ════════════════════

    const handleSave = async () => {
        if (!validate()) return;
        setSaving(true);
        const body = {
            name: form.name, email: form.email,
            role_guid: form.role_guid, status: form.status,
            organization_guid: form.organization_guid,
            admin_guid: form.admin_guid,
        };

        if (modalMode === "add") {
            body.organization_guid = form.organization_guid;
            body.admin_guid = form.admin_guid;
            body.password = form.password;
        } else {
            body.user_guid = form.user_guid;
        }

        try {
            const res = await fetch(API, {
                method: modalMode === "add" ? "POST" : "PUT",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (data.success) {
                showSnackbar(modalMode === "add" ? "Employee created successfully" : "Employee updated successfully", "success");
                setModalOpen(false); fetchEmployees();
            } else { showSnackbar(data.error || "Operation failed", "error"); }
        } catch (err) { console.error(err); showSnackbar("Error saving employee", "error"); }
        finally { setSaving(false); }
    };

    // ════════════════════ DELETE ════════════════════

    const handleDelete = async () => {
        if (!empToDelete) return;
        try {
            const res = await fetch(API, {
                method: "DELETE",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({ user_guid: empToDelete }),
            });
            const data = await res.json();
            if (data.success) { showSnackbar("Employee deleted successfully", "success"); fetchEmployees(); }
            else showSnackbar(data.error || "Delete failed", "error");
        } catch (err) { console.error(err); showSnackbar("Error deleting employee", "error"); }
        finally { setDeleteOpen(false); setEmpToDelete(null); }
    };

    const handleToggleStatus = async (empRow) => {
        const newStatus = empRow.status === "Active" ? "Inactive" : "Active";
        const isActive = newStatus === "Active" ? 1 : 0;
        try {
            const res = await fetch(API, {
                method: "PUT",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_guid: empRow.user_guid,
                    name: empRow.name,
                    email: empRow.email,
                    role_guid: empRow.role_guid,
                    organization_guid: empRow.organization_guid,
                    admin_guid: empRow.admin_guid_owner || empRow.admin_guid,
                    status: newStatus,
                    is_active: isActive
                }),
            });
            const data = await res.json();
            if (data.success) {
                showSnackbar(`Status ${newStatus === "Active" ? "activated" : "deactivated"} successfully`, "success");
                fetchEmployees();
            } else {
                showSnackbar(data.error || "Failed to update status", "error");
            }
        } catch (err) {
            console.error(err);
            showSnackbar("An error occurred. Please try again.", "error");
        }
    };

    // ════════════════════ RENDER ════════════════════

    return (
        <PageContainer
            title="Employee Management"
            subtitle={`Manage employees across all organizations — ${employees.length} total`}
            action={
                <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd} sx={{ backgroundColor: "#3e2929" }}>
                    Add Employee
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
                                <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Role</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Organization</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {employees
                                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                                .map((emp) => (
                                    <TableRow key={emp.user_guid} hover>
                                        <TableCell>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                                                <Avatar sx={{ width: 32, height: 32, bgcolor: "#3e2929", fontSize: "0.8rem", fontWeight: 700 }}>
                                                    {emp.name?.charAt(0)?.toUpperCase() || "?"}
                                                </Avatar>
                                                <Typography variant="body2" fontWeight={500}>{emp.name || "—"}</Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={{ color: "text.secondary" }}>{emp.email || "—"}</TableCell>
                                        <TableCell>
                                            <Chip label={emp.role_name || "Unknown"} size="small" variant="outlined"
                                                sx={{ fontWeight: 600, borderRadius: "6px", fontSize: "0.75rem" }} />
                                        </TableCell>
                                        <TableCell>
                                            <Chip label={emp.org_name || "Unassigned"} size="small" variant="outlined"
                                                sx={{ borderRadius: "6px", fontWeight: 500 }} />
                                        </TableCell>
                                        <TableCell>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                                <Chip 
                                                    label={emp.status === "Active" ? "Active" : "Inactive"} 
                                                    size="small"
                                                    sx={{ 
                                                        minWidth: "70px",
                                                        fontWeight: 700, 
                                                        fontSize: "0.7rem",
                                                        borderRadius: "6px",
                                                        bgcolor: emp.status === "Active" ? "#4a6b4a" : "#b91c1c",
                                                        color: "white",
                                                        textTransform: "uppercase"
                                                    }} 
                                                />
                                                <Switch 
                                                    size="small" 
                                                    checked={emp.status === "Active"} 
                                                    onChange={() => handleToggleStatus(emp)}
                                                    color="success"
                                                />
                                            </Box>
                                        </TableCell>
                                        <TableCell align="center">
                                            <Box sx={{ display: "flex", justifyContent: "center", gap: 0.5 }}>
                                                <IconButton 
                                                    size="small" 
                                                    onClick={() => { setViewEmp(emp); setViewOpen(true); }}
                                                    sx={{ color: "text.primary" }}
                                                >
                                                    <ViewIcon fontSize="small" />
                                                </IconButton>
                                                <IconButton 
                                                    size="small" 
                                                    onClick={() => openEdit(emp)}
                                                    sx={{ color: "text.primary" }}
                                                >
                                                    <EditIcon fontSize="small" />
                                                </IconButton>
                                                <IconButton 
                                                    size="small" 
                                                    onClick={() => { setEmpToDelete(emp.user_guid); setDeleteOpen(true); }}
                                                    sx={{ color: "#d32f2f" }}
                                                >
                                                    <DeleteIcon fontSize="small" />
                                                </IconButton>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            {employees.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={6} align="center" sx={{ py: 8 }}>
                                        <Typography color="text.secondary">No employees found.</Typography>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
                <TablePagination
                    rowsPerPageOptions={[5, 10, 25, 50]}
                    component="div" count={employees.length} rowsPerPage={rowsPerPage} page={page}
                    onPageChange={(_, p) => setPage(p)}
                    onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
                />
            </DataTableCard>
            )}

            {/* ═══ ADD / EDIT MODAL ═══ */}
            <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: "16px", m: isMobile ? 1 : 2 } }}>
                <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", pb: 1 }}>
                    <Typography fontWeight={700} fontSize="1.1rem">
                        {modalMode === "add" ? "Add New Employee" : "Edit Employee"}
                    </Typography>
                    <IconButton onClick={() => setModalOpen(false)} size="small"><CloseIcon /></IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ bgcolor: "#f8fafc", p: { xs: 2.5, sm: 4 }, overflowX: "hidden" }}>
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

                        {/* spacer for grid when role=1 (odd number of dropdowns) */}
                        {myRole === 1 && <Box />}

                        <Divider sx={{ gridColumn: "1 / -1", my: 0.5 }} />

                        {/* ── Name ── */}
                        <FieldCard label="FULL NAME" icon={<PersonIcon />} error={errors.name}>
                            <TextField fullWidth size="small" name="name" value={form.name}
                                onChange={handleFormChange} placeholder="Enter full name"
                                error={!!errors.name} helperText={errors.name} />
                        </FieldCard>

                        {/* ── Email ── */}
                        <FieldCard label="EMAIL" icon={<EmailIcon />} error={errors.email}>
                            <TextField fullWidth size="small" name="email" type="email" value={form.email}
                                onChange={handleFormChange} placeholder="Enter email address"
                                error={!!errors.email} helperText={errors.email} />
                        </FieldCard>

                        {/* ── Password (add only) ── */}
                        {modalMode === "add" && (
                            <FieldCard label="PASSWORD" icon={<LockIcon />} error={errors.password}>
                                <TextField fullWidth size="small" name="password" type="password" value={form.password}
                                    onChange={handleFormChange} placeholder="Enter password"
                                    error={!!errors.password} helperText={errors.password} />
                            </FieldCard>
                        )}

                        {/* ── Role ── */}
                        <FieldCard label="ROLE" icon={<BadgeIcon />} error={errors.role_guid}>
                            <TextField select fullWidth size="small" name="role_guid" value={form.role_guid}
                                onChange={handleFormChange}
                                disabled={modalMode === "add" && !form.admin_guid}
                                error={!!errors.role_guid}
                                helperText={errors.role_guid || (modalMode === "add" && !form.admin_guid ? "Select a user first" : "")}>
                                {roles.length === 0 ? (
                                    <MenuItem value="" disabled>No roles available</MenuItem>
                                ) : [
                                    <MenuItem key="empty" value="">— Select Role —</MenuItem>,
                                    ...roles.map(r => <MenuItem key={r.role_guid} value={r.role_guid}>{r.role_name}</MenuItem>),
                                ]}
                            </TextField>
                        </FieldCard>

                        {/* ── Status ── */}
                        <FieldCard label="STATUS" icon={<InfoIcon />}>
                            <TextField select fullWidth size="small" name="status" value={form.status}
                                onChange={handleFormChange}>
                                <MenuItem value="Active">Active</MenuItem>
                                <MenuItem value="Inactive">Inactive</MenuItem>
                            </TextField>
                        </FieldCard>

                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 3, flexDirection: { xs: "column", sm: "row" }, gap: 1.5 }}>
                    <Button onClick={() => setModalOpen(false)} variant="outlined" fullWidth={isMobile}>Cancel</Button>
                    <Button variant="contained" onClick={handleSave} disabled={saving} sx={{ backgroundColor: "#3e2929", minWidth: 120, width: { xs: "100%", sm: "auto" } }}>
                        {saving ? <CircularProgress size={20} color="inherit" /> : modalMode === "add" ? "Create Employee" : "Save Changes"}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ═══ VIEW DIALOG ═══ */}
            <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: "16px", overflow: "hidden", display: "flex", flexDirection: "column" } }}>
                {viewEmp && (
                    <>
                        <Box sx={{ background: "linear-gradient(135deg, #5D4037 0%, #3e2929 100%)", color: "white", p: 4, display: "flex", flexDirection: "column", alignItems: "center", position: "relative", flexShrink: 0 }}>
                            <IconButton onClick={() => setViewOpen(false)} sx={{ position: "absolute", top: 12, right: 12, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><CloseIcon /></IconButton>
                            <IconButton onClick={() => { setViewOpen(false); openEdit(viewEmp); }} sx={{ position: "absolute", top: 12, right: 56, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><EditIcon fontSize="small" /></IconButton>
                            <Avatar sx={{ width: 70, height: 70, bgcolor: "white", color: "#3e2929", fontSize: "2rem", fontWeight: 800, mb: 1.5 }}>
                                {viewEmp.name?.charAt(0)}
                            </Avatar>
                            <Typography variant="h6" fontWeight={700} color="inherit">{viewEmp.name}</Typography>
                            <Chip label={viewEmp.status || "Active"} sx={{ mt: 1.5, bgcolor: "rgba(255,255,255,0.2)", color: "white", fontWeight: 600 }} />
                        </Box>
                        <DialogContent sx={{ p: 0, bgcolor: "#f8fafc" }}>
                            <Box sx={{ p: 3, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                                <InfoCard label="ROLE" value={viewEmp.role_name} />
                                <InfoCard label="ORGANIZATION" value={viewEmp.org_name} />
                                <InfoCard label="EMAIL" value={viewEmp.email} fullWidth />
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
                title="Delete Employee?"
                content="Are you sure you want to delete this employee? This action cannot be undone."
                onConfirm={handleDelete}
                onCancel={() => { setDeleteOpen(false); setEmpToDelete(null); }}
                confirmText="Delete"
                severity="error"
            />
        </PageContainer>
    );
};

export default SuperAdminEmployees;
