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
    InputAdornment,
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
    AttachMoney as MoneyIcon,
    LocalOffer as DiscountIcon,
    Assignment as LeadIcon,
    Info as InfoIcon,
} from "@mui/icons-material";
import CurrencyRupeeIcon from "@mui/icons-material/CurrencyRupee";
import LoadingSpinner from "../../components/LoadingSpinner";
import PageContainer from "../../components/PageContainer";
import DataTableCard from "../../components/DataTableCard";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import SuperAdminFilter from "../../components/SuperAdminFilter";

import apiEndpoints from "../../apiconfig";
import { useSnackbar } from "../../context/SnackbarContext";

// ─── Status chip ─────────────────────────────────────────
const statusColors = {
    pending: "warning",
    approved: "success",
    rejected: "error",
    draft: "default",
};
const getStatusColor = (s) => statusColors[(s || "").toLowerCase()] || "default";

// ─── currency formatter ───────────────────────────────────
const fmt = (n) =>
    Number(n || 0).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

// ─── InfoCard (view modal) ────────────────────────────────
const InfoCard = ({ label, value, fullWidth }) => (
    <Box sx={{ p: 2, borderRadius: "12px", bgcolor: "white", border: "1px solid #e2e8f0", gridColumn: fullWidth ? "1 / -1" : undefined }}>
        <Typography variant="caption" color="text.secondary" fontWeight={600}>{label}</Typography>
        <Typography fontWeight={600} mt={0.3} sx={{ wordBreak: "break-all" }}>{value || "—"}</Typography>
    </Box>
);

// ─── FieldCard (form modal) ───────────────────────────────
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
const SuperAdminBudget = () => {
    const { showSnackbar } = useSnackbar();
    const token = sessionStorage.getItem("token");

    const [myRole, setMyRole] = useState(null);
    const [myGuid, setMyGuid] = useState("");

    const [superAdmins, setSuperAdmins] = useState([]);
    const [admins, setAdmins] = useState([]);
    const [orgs, setOrgs] = useState([]);
    const [leads, setLeads] = useState([]);

    // ── table ──
    const [budgets, setBudgets] = useState([]);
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
    const [viewBudget, setViewBudget] = useState(null);

    // ── delete ──
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [budgetToDelete, setBudgetToDelete] = useState(null);

    // ── form ──
    const emptyForm = {
        super_admin_guid: "", admin_guid: "", organization_guid: "",
        lead_guid: "", estimated_amount: "", discount: "0",
        status: "Pending", budget_guid: "",
    };
    const [form, setForm] = useState(emptyForm);
    const formRef = React.useRef(emptyForm);
    const [errors, setErrors] = useState({});

    const updateForm = (updater) => {
        setForm(prev => {
            const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
            formRef.current = next;
            return next;
        });
    };

    const API = apiEndpoints.superBudget;
    const authHeaders = { Authorization: `Bearer ${token}` };

    // ════════════════════ FETCHERS ════════════════════

    const fetchBudgets = async (currentFilters = filters) => {
        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (currentFilters.admin_guid) queryParams.append("admin_guid", currentFilters.admin_guid);
            if (currentFilters.user_guid) queryParams.append("user_guid", currentFilters.user_guid);
            if (currentFilters.organization_guid) queryParams.append("org_guid", currentFilters.organization_guid);

            const url = queryParams.toString() ? `${API}?${queryParams.toString()}` : API;
            const res = await fetch(url, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setBudgets(data.data || []);
            else showSnackbar(data.error || "Failed to fetch budgets", "error");
        } catch (err) { console.error(err); showSnackbar("Error loading budgets", "error"); }
        finally { setLoading(false); }
    };

    const handleFilterChange = (newFilters) => {
        setFilters(newFilters);
        fetchBudgets(newFilters);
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
            setAdmins([]); setOrgs([]); setLeads([]);
            updateForm(p => ({ ...p, admin_guid: "", organization_guid: "", lead_guid: "" }));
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
            setOrgs([]); setLeads([]);
            updateForm(p => ({ ...p, organization_guid: "", lead_guid: "" }));
        }
        if (!admin_guid) return;
        try {
            const res = await fetch(`${API}?action=orgs&admin_guid=${admin_guid}`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setOrgs(data.data || []);
        } catch (err) { console.error(err); }
    };

    const fetchLeads = async (org_guid, skipClear = false) => {
        if (!skipClear) {
            setLeads([]);
            updateForm(p => ({ ...p, lead_guid: "" }));
        }
        if (!org_guid) return;
        try {
            const res = await fetch(`${API}?action=leads&organization_guid=${org_guid}`, { headers: authHeaders });
            const data = await res.json();
            if (data.success) setLeads(data.data || []);
        } catch (err) { console.error(err); }
    };

    useEffect(() => { fetchBudgets(); fetchMyRole(); }, []);

    // ════════════════════ MODAL OPENERS ════════════════════

    const openAdd = () => {
        setErrors({}); setAdmins([]); setOrgs([]); setLeads([]);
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

    const openEdit = (b) => {
        const editForm = {
            super_admin_guid: b.super_admin_guid || "", 
            admin_guid: b.admin_guid || "",
            organization_guid: b.organization_guid || "",
            lead_guid: b.lead_guid || "",
            estimated_amount: b.estimated_amount || "",
            discount: b.discount || "0",
            status: b.status || "Pending",
            budget_guid: b.budget_guid || "",
        };
        updateForm(editForm);
        setErrors({});

        // Pre-populate leads with current lead to avoid blank display during fetch
        setLeads([{
            lead_guid: b.lead_guid,
            client_name: b.lead_name || "Loading..."
        }]);

        // Hierarchical fetch for lookups
        if (myRole === 0) {
            fetchSuperAdmins();
            if (b.super_admin_guid) fetchAdmins(b.super_admin_guid, true);
        } else {
            fetchAdmins(myGuid, true);
        }

        if (b.admin_guid) fetchOrgs(b.admin_guid, true);
        if (b.organization_guid) fetchLeads(b.organization_guid, true);

        setModalMode("edit");
        setModalOpen(true);
    };

    // ════════════════════ FORM HANDLERS ════════════════════

    const handleFormChange = (e) => {
        const { name, value } = e.target;
        updateForm(p => ({ ...p, [name]: value }));
        setErrors(p => ({ ...p, [name]: "" }));

        if (name === "super_admin_guid") fetchAdmins(value);
        if (name === "admin_guid") fetchOrgs(value);
        if (name === "organization_guid") fetchLeads(value);
    };

    // Auto-compute final amount
    const finalAmount = () => {
        const est = parseFloat(form.estimated_amount) || 0;
        const dis = parseFloat(form.discount) || 0;
        return Math.max(est - dis, 0);
    };

    const validate = () => {
        const e = {};
        if (modalMode === "add") {
            if (myRole === 0 && !form.super_admin_guid) e.super_admin_guid = "Please select an Admin";
            if (!form.admin_guid) e.admin_guid = "Please select a user";
            if (!form.organization_guid) e.organization_guid = "Please select an organization";
        }
        if (!form.lead_guid) e.lead_guid = "Please select a lead";
        if (!form.estimated_amount || isNaN(parseFloat(form.estimated_amount)))
            e.estimated_amount = "Valid estimated amount is required";
        if (parseFloat(form.discount) > parseFloat(form.estimated_amount))
            e.discount = "Discount cannot exceed estimated amount";
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    // ════════════════════ SAVE ════════════════════

    const handleSave = async () => {
        if (!validate()) return;
        setSaving(true);

        const body = {
            lead_guid: form.lead_guid,
            estimated_amount: parseFloat(form.estimated_amount),
            discount: parseFloat(form.discount) || 0,
            status: form.status,
        };

        if (modalMode === "add") {
            body.organization_guid = form.organization_guid;
        } else {
            body.organization_guid = form.organization_guid; // Unified: allow reassignment
            body.budget_guid = form.budget_guid;
        }

        try {
            const res = await fetch(API, {
                method: modalMode === "add" ? "POST" : "PUT",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (data.success) {
                showSnackbar(modalMode === "add" ? "Budget created successfully" : "Budget updated successfully", "success");
                setModalOpen(false);
                fetchBudgets();
            } else {
                showSnackbar(data.error || "Operation failed", "error");
            }
        } catch (err) { console.error(err); showSnackbar("Error saving budget", "error"); }
        finally { setSaving(false); }
    };

    // ════════════════════ DELETE ════════════════════

    const handleDelete = async () => {
        if (!budgetToDelete) return;
        try {
            const res = await fetch(API, {
                method: "DELETE",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({ budget_guid: budgetToDelete }),
            });
            const data = await res.json();
            if (data.success) { showSnackbar("Budget deleted successfully", "success"); fetchBudgets(); }
            else showSnackbar(data.error || "Delete failed", "error");
        } catch (err) { console.error(err); showSnackbar("Error deleting budget", "error"); }
        finally { setDeleteOpen(false); setBudgetToDelete(null); }
    };



    // ════════════════════ RENDER ════════════════════

    return (
        <PageContainer
            title="Budget Management"
            subtitle={`Manage budgets across all organizations — ${budgets.length} total`}
            action={
                <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd} sx={{ backgroundColor: "#3e2929" }}>
                    Add Budget
                </Button>
            }
        >
            {/* Hierarchical Filter */}
            <SuperAdminFilter 
              apiRoot={API} 
              onFilterChange={handleFilterChange} 
            />
            {/* ─── Table ─── */}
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
                                <TableCell sx={{ fontWeight: 600 }}>Lead</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Organization</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="right">Estimated</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="right">Discount</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="right">Final Amount</TableCell>
                                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                                <TableCell sx={{ fontWeight: 600 }} align="center">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {budgets
                                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                                .map((b) => (
                                    <TableRow key={b.budget_guid} hover>
                                        <TableCell>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                                                <Avatar sx={{ width: 32, height: 32, bgcolor: "#3e2929", fontSize: "0.8rem", fontWeight: 700 }}>
                                                    {b.lead_name?.charAt(0)?.toUpperCase() || "?"}
                                                </Avatar>
                                                <Typography variant="body2" fontWeight={500}>{b.lead_name || "—"}</Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell>
                                            <Chip label={b.org_name || "Unassigned"} size="small" variant="outlined"
                                                sx={{ borderRadius: "6px", fontWeight: 500 }} />
                                        </TableCell>
                                        <TableCell align="right" sx={{ color: "text.secondary" }}>{fmt(b.estimated_amount)}</TableCell>
                                        <TableCell align="right" sx={{ color: "error.main" }}>- {fmt(b.discount)}</TableCell>
                                        <TableCell align="right">
                                            <Typography fontWeight={700} color="#3e2929">{fmt(b.final_amount)}</Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Chip label={b.status || "Pending"} color={getStatusColor(b.status)} size="small"
                                                sx={{ fontWeight: 600, textTransform: "capitalize" }} />
                                        </TableCell>
                                        <TableCell align="center">
                                            <Box sx={{ display: "flex", justifyContent: "center", gap: 0.5 }}>
                                                <Tooltip title="View">
                                                    <IconButton size="small" color="primary" onClick={() => { setViewBudget(b); setViewOpen(true); }}>
                                                        <ViewIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Edit">
                                                    <IconButton size="small" color="primary" onClick={() => openEdit(b)}>
                                                        <EditIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Delete">
                                                    <IconButton size="small" color="error" onClick={() => { setBudgetToDelete(b.budget_guid); setDeleteOpen(true); }}>
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            {budgets.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={7} align="center" sx={{ py: 8 }}>
                                        <Typography color="text.secondary">No budgets found.</Typography>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
                <TablePagination
                    rowsPerPageOptions={[5, 10, 25, 50]}
                    component="div" count={budgets.length} rowsPerPage={rowsPerPage} page={page}
                    onPageChange={(_, p) => setPage(p)}
                    onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
                />
            </DataTableCard>
            )}

            {/* ═══ ADD / EDIT MODAL ═══ */}
            <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="md" fullWidth
                PaperProps={{ sx: { borderRadius: "16px" } }}>
                <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", pb: 1 }}>
                    <Typography fontWeight={700} fontSize="1.1rem">
                        {modalMode === "add" ? "Add New Budget" : "Edit Budget"}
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
                                onChange={handleFormChange}
                                disabled={myRole === 0 && !form.super_admin_guid}
                                error={!!errors.admin_guid}
                                helperText={errors.admin_guid || (myRole === 0 && !form.super_admin_guid ? "Select an Admin first" : "")}>
                                <MenuItem value="">— Select User —</MenuItem>
                                {admins.map(a => <MenuItem key={a.user_guid} value={a.user_guid}>{a.name} ({a.email})</MenuItem>)}
                            </TextField>
                        </FieldCard>

                        {/* ── Organization ── */}
                        <FieldCard label="SELECT ORGANIZATION" icon={<BusinessIcon />} error={errors.organization_guid}>
                            <TextField select fullWidth size="small" name="organization_guid" value={form.organization_guid}
                                onChange={handleFormChange}
                                disabled={!form.admin_guid}
                                error={!!errors.organization_guid}
                                helperText={errors.organization_guid || (!form.admin_guid ? "Select a user first" : "")}>
                                <MenuItem value="">— Select Organization —</MenuItem>
                                {orgs.map(o => <MenuItem key={o.organization_guid} value={o.organization_guid}>{o.org_name}</MenuItem>)}
                            </TextField>
                        </FieldCard>

                        {/* spacer for role=1 (odd dropdowns) */}
                        {myRole === 1 && <Box />}

                        <Divider sx={{ gridColumn: "1 / -1", my: 0.5 }} />

                        {/* ── Lead ── */}
                        <FieldCard label="SELECT LEAD" icon={<LeadIcon />} error={errors.lead_guid}>
                            <TextField select fullWidth size="small" name="lead_guid" value={form.lead_guid}
                                onChange={handleFormChange}
                                disabled={!form.organization_guid}
                                error={!!errors.lead_guid}
                                helperText={errors.lead_guid || (!form.organization_guid ? "Select an organization first" : "")}>
                                <MenuItem value="">— Select Lead —</MenuItem>
                                {leads.map(l => <MenuItem key={l.lead_guid} value={l.lead_guid}>{l.client_name}</MenuItem>)}
                            </TextField>
                        </FieldCard>

                        {/* ── Status ── */}
                        <FieldCard label="STATUS" icon={<InfoIcon />}>
                            <TextField select fullWidth size="small" name="status" value={form.status} onChange={handleFormChange}>
                                <MenuItem value="Pending">Pending</MenuItem>
                                <MenuItem value="Approved">Approved</MenuItem>
                                <MenuItem value="Rejected">Rejected</MenuItem>
                                <MenuItem value="Draft">Draft</MenuItem>
                            </TextField>
                        </FieldCard>

                        {/* ── Estimated Amount ── */}
                        <FieldCard label="ESTIMATED AMOUNT (₹)" icon={<CurrencyRupeeIcon />} error={errors.estimated_amount}>
                            <TextField fullWidth size="small" name="estimated_amount" type="number"
                                value={form.estimated_amount} onChange={handleFormChange}
                                placeholder="0.00"
                                error={!!errors.estimated_amount} helperText={errors.estimated_amount}
                                InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} />
                        </FieldCard>

                        {/* ── Discount ── */}
                        <FieldCard label="DISCOUNT (₹)" icon={<DiscountIcon />} error={errors.discount}>
                            <TextField fullWidth size="small" name="discount" type="number"
                                value={form.discount} onChange={handleFormChange}
                                placeholder="0.00"
                                error={!!errors.discount} helperText={errors.discount}
                                InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} />
                        </FieldCard>

                        {/* ── Final Amount (computed) ── */}
                        <FieldCard label="FINAL AMOUNT (Auto-calculated)" icon={<CurrencyRupeeIcon />}>
                            <Box sx={{
                                height: 40, display: "flex", alignItems: "center", px: 1.5,
                                bgcolor: "#f0fdf4", borderRadius: "8px", border: "1px solid #bbf7d0"
                            }}>
                                <Typography fontWeight={700} color="success.dark" fontSize="1rem">
                                    {fmt(finalAmount())}
                                </Typography>
                            </Box>
                        </FieldCard>

                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setModalOpen(false)} variant="outlined">Cancel</Button>
                    <Button variant="contained" onClick={handleSave} disabled={saving}
                        sx={{ backgroundColor: "#3e2929", minWidth: 120 }}>
                        {saving ? <CircularProgress size={20} color="inherit" /> : modalMode === "add" ? "Create Budget" : "Save Changes"}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* ═══ VIEW DIALOG ═══ */}
            <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: "16px", overflow: "hidden", display: "flex", flexDirection: "column" } }}>
                {viewBudget && (
                    <>
                        <Box sx={{
                            background: "linear-gradient(135deg, #5D4037 0%, #3e2929 100%)", color: "white", p: 4,
                            display: "flex", flexDirection: "column", alignItems: "center", position: "relative", flexShrink: 0
                        }}>
                            <IconButton onClick={() => setViewOpen(false)}
                                sx={{ position: "absolute", top: 12, right: 12, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}>
                                <CloseIcon />
                            </IconButton>
                            <IconButton onClick={() => { setViewOpen(false); openEdit(viewBudget); }}
                                sx={{ position: "absolute", top: 12, right: 56, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}>
                                <EditIcon fontSize="small" />
                            </IconButton>
                            <Avatar sx={{ width: 70, height: 70, bgcolor: "white", color: "#3e2929", fontSize: "2rem", fontWeight: 800, mb: 1.5 }}>
                                {viewBudget.lead_name?.charAt(0)}
                            </Avatar>
                            <Typography variant="h6" fontWeight={700}>{viewBudget.lead_name}</Typography>
                            <Typography variant="body2" sx={{ opacity: 0.85 }}>{viewBudget.org_name}</Typography>
                            <Chip label={viewBudget.status || "Pending"}
                                sx={{ mt: 1.5, bgcolor: "rgba(255,255,255,0.2)", color: "white", fontWeight: 600 }} />
                        </Box>
                        <DialogContent sx={{ p: 0, bgcolor: "#f8fafc" }}>
                            <Box sx={{ p: 3, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
                                <InfoCard label="ESTIMATED AMOUNT" value={fmt(viewBudget.estimated_amount)} />
                                <InfoCard label="DISCOUNT" value={fmt(viewBudget.discount)} />
                                <InfoCard label="FINAL AMOUNT" value={fmt(viewBudget.final_amount)} />
                                <InfoCard label="ORGANIZATION" value={viewBudget.org_name} />
                            </Box>
                        </DialogContent>
                        <Box sx={{ p: 2, borderTop: "1px solid #e2e8f0", flexShrink: 0, bgcolor: "white" }}>
                            <Button fullWidth variant="contained" sx={{ backgroundColor: "#3e2929", borderRadius: "8px" }}
                                onClick={() => setViewOpen(false)}>Close</Button>
                        </Box>
                    </>
                )}
            </Dialog>

            {/* ═══ DELETE ═══ */}
            <ConfirmationDialog
                open={deleteOpen}
                title="Delete Budget?"
                content="Are you sure you want to delete this budget? This action cannot be undone."
                onConfirm={handleDelete}
                onCancel={() => { setDeleteOpen(false); setBudgetToDelete(null); }}
                confirmText="Delete"
                severity="error"
            />
        </PageContainer>
    );
};

export default SuperAdminBudget;
