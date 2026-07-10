import React, { useState, useEffect } from "react";
import {
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  Typography,
  TableRow,
  IconButton,
  Chip,
  TablePagination,
  Tooltip,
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
} from "@mui/icons-material";
import {
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
} from "@mui/material";
import PageContainer from "../../components/PageContainer";
import DataTableCard from "../../components/DataTableCard";
import LoadingSpinner from "../../components/LoadingSpinner";
import AdminFormModal from "../../components/AdminFormModal";
import apiEndpoints from "../../apiconfig";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import { useSnackbar } from "../../context/SnackbarContext";

const InfoCard = ({ label, value, fullWidth }) => (
  <Box sx={{ p: 2, borderRadius: "12px", bgcolor: "white", border: "1px solid #e2e8f0", gridColumn: fullWidth ? "1 / -1" : undefined }}>
    <Typography variant="caption" color="text.secondary" fontWeight={600}>{label}</Typography>
    <Typography fontWeight={600} mt={0.3} sx={{ wordBreak: "break-all" }}>{value || "—"}</Typography>
  </Box>
);

const AdminsManagement = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const { showSnackbar } = useSnackbar();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [openModal, setOpenModal] = useState(false);
  const [modalMode, setModalMode] = useState("add");
  const [currentAdmin, setCurrentAdmin] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [adminToDelete, setAdminToDelete] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewAdmin, setViewAdmin] = useState(null);

  const fetchAdmins = async () => {
    setLoading(true);
    try {
      const user = JSON.parse(sessionStorage.getItem("crm_user"));
      const response = await fetch(apiEndpoints.super_admins, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = await response.json();
      if (data.success) {
        setAdmins(data.data || []);
      }
    } catch (e) {
      console.error("Error fetching admins:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const handleToggleStatus = async (adminRow) => {
    const user = JSON.parse(sessionStorage.getItem("crm_user"));
    const newStatus = adminRow.is_active === 1 ? 0 : 1;
    try {
      const response = await fetch(apiEndpoints.super_admins, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          super_admin_guid: adminRow.super_admin_guid,
          username: adminRow.username,
          email: adminRow.email,
          full_name: adminRow.full_name,
          is_active: newStatus,
        }),
      });
      const data = await response.json();
      if (data.success) {
        showSnackbar(`Status ${newStatus === 1 ? "activated" : "deactivated"} successfully`, "success");
        fetchAdmins();
      } else {
        showSnackbar(data.error || "Failed to update status", "error");
      }
    } catch (err) {
      console.error(err);
      showSnackbar("An error occurred. Please try again.", "error");
    }
  };

  const handleOpenModal = (mode, admin = null) => {
    setModalMode(mode);
    setCurrentAdmin(admin);
    setOpenModal(true);
  };

  const handleSaveAdmin = async (formData) => {
    const user = JSON.parse(sessionStorage.getItem("crm_user"));
    const method = modalMode === "add" ? "POST" : "PUT";
    try {
      const response = await fetch(apiEndpoints.super_admins, {
        method,
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });
      const data = await response.json();
      if (data.success) {
        showSnackbar(`Admin ${modalMode === "add" ? "added" : "updated"} successfully`, "success");
        fetchAdmins();
        setOpenModal(false);
      } else {
        showSnackbar(data.error || "Operation failed", "error");
      }
    } catch (error) {
      console.error("Error saving admin:", error);
      showSnackbar("An error occurred. Please try again.", "error");
    }
  };

  const handleDelete = async () => {
    const user = JSON.parse(sessionStorage.getItem("crm_user"));
    try {
      const response = await fetch(apiEndpoints.super_admins, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ super_admin_guid: adminToDelete.super_admin_guid }),
      });
      const data = await response.json();
      if (data.success) {
        showSnackbar("Admin deleted successfully", "success");
        fetchAdmins();
        setDeleteDialogOpen(false);
      } else {
        showSnackbar(data.error || "Failed to delete admin", "error");
      }
    } catch (error) {
      console.error("Error deleting admin:", error);
      showSnackbar("An error occurred during deletion.", "error");
    }
  };

  if (loading) return <LoadingSpinner loading={true} mode="centered" message="Loading Admins..." />;

  return (
    <PageContainer
      title="Admins Management"
      subtitle="Manage System Administrators (Role 1)."
      action={<Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenModal("add")} sx={{ backgroundColor: "#3e2929" }}>Add Admin</Button>}
    >
      <DataTableCard>
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: "grey.50" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Admin Name</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Username</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {admins.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((admin) => (
                <TableRow key={admin.super_admin_guid} hover>
                  <TableCell sx={{ fontWeight: 500 }}>{admin.full_name}</TableCell>
                  <TableCell>{admin.username}</TableCell>
                  <TableCell>{admin.email}</TableCell>
                  <TableCell>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Chip
                        label={admin.is_active === 1 ? "Active" : "Inactive"}
                        size="small"
                        sx={{
                          minWidth: "70px",
                          fontWeight: 700,
                          fontSize: "0.7rem",
                          borderRadius: "6px",
                          bgcolor: admin.is_active === 1 ? "#4a6b4a" : "#b91c1c",
                          color: "white",
                          textTransform: "uppercase",
                        }}
                      />
                      <Switch
                        size="small"
                        checked={admin.is_active === 1}
                        onChange={() => handleToggleStatus(admin)}
                        color="success"
                      />
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <IconButton
                        size="small"
                        onClick={() => { setViewAdmin(admin); setViewOpen(true); }}
                        sx={{ color: "text.primary" }}
                      >
                        <ViewIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => handleOpenModal("edit", admin)}
                        sx={{ color: "text.primary" }}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => {
                          setAdminToDelete(admin);
                          setDeleteDialogOpen(true);
                        }}
                        sx={{ color: "#d32f2f" }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination rowsPerPageOptions={[5, 10, 25]} component="div" count={admins.length} rowsPerPage={rowsPerPage} page={page} onPageChange={(e, p) => setPage(p)} onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }} />
      </DataTableCard>
      <AdminFormModal open={openModal} onClose={() => setOpenModal(false)} onSave={handleSaveAdmin} initialData={currentAdmin} mode={modalMode} />
      
      {/* ═══ VIEW DIALOG ═══ */}
      <Dialog open={viewOpen} onClose={() => setViewOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: "16px", overflow: "hidden", display: "flex", flexDirection: "column", m: isMobile ? 1 : 2 } }}>
        {viewAdmin && (
          <>
            <Box sx={{ background: "linear-gradient(135deg, #5D4037 0%, #3e2929 100%)", color: "white", p: 4, display: "flex", flexDirection: "column", alignItems: "center", position: "relative", flexShrink: 0 }}>
              <IconButton onClick={() => setViewOpen(false)} sx={{ position: "absolute", top: 12, right: 12, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><CloseIcon /></IconButton>
              <IconButton onClick={() => { setViewOpen(false); handleOpenModal("edit", viewAdmin); }} sx={{ position: "absolute", top: 12, right: 56, color: "white", bgcolor: "rgba(255,255,255,0.15)" }}><EditIcon fontSize="small" /></IconButton>
              <Avatar sx={{ width: 70, height: 70, bgcolor: "white", color: "#3e2929", fontSize: "2rem", fontWeight: 800, mb: 1.5 }}>
                {viewAdmin.full_name?.charAt(0)}
              </Avatar>
              <Typography variant="h6" fontWeight={700} color="inherit">{viewAdmin.username}</Typography>
              <Chip label={viewAdmin.is_active === 1 ? "Active" : "Inactive"} sx={{ mt: 1.5, bgcolor: "rgba(255,255,255,0.2)", color: "white", fontWeight: 600 }} />
            </Box>
            <DialogContent sx={{ p: 0, bgcolor: "#f8fafc" }}>
              <Box sx={{ p: 3, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                <InfoCard label="USERNAME" value={viewAdmin.username} />
                <InfoCard label="EMAIL" value={viewAdmin.email} />
                <InfoCard label="ROLE" value="Super Admin" />
                <InfoCard label="CREATED AT" value={viewAdmin.created_at ? new Date(viewAdmin.created_at).toLocaleDateString() : "—"} />
              </Box>
            </DialogContent>
            <Box sx={{ p: 2, borderTop: "1px solid #e2e8f0", flexShrink: 0, bgcolor: "white" }}>
              <Button fullWidth variant="contained" sx={{ backgroundColor: "#3e2929", borderRadius: "8px" }} onClick={() => setViewOpen(false)}>Close</Button>
            </Box>
          </>
        )}
      </Dialog>

      <ConfirmationDialog open={deleteDialogOpen} title="Delete Admin" content={`Are you sure you want to delete admin ${adminToDelete?.full_name}?`} confirmText="Delete" cancelText="Cancel" severity="error" onConfirm={handleDelete} onCancel={() => setDeleteDialogOpen(false)} />
    </PageContainer>
  );
};

export default AdminsManagement;
