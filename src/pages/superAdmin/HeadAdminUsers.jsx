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
  Paper,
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
import {
  ToggleOn as ToggleOnIcon,
  ToggleOff as ToggleOffIcon,
} from "@mui/icons-material";
import PageContainer from "../../components/PageContainer";
import DataTableCard from "../../components/DataTableCard";
import LoadingSpinner from "../../components/LoadingSpinner";
import UserFormModal from "../../components/UserFormModal";
import apiEndpoints from "../../apiconfig";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import SuperAdminFilter from "../../components/SuperAdminFilter";
import { useSnackbar } from "../../context/SnackbarContext";

const ADMIN_USERS_STORAGE_KEY = "crm_admin_users_v1";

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

const Users = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const { showSnackbar } = useSnackbar();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const [openModal, setOpenModal] = useState(false);
  const [modalMode, setModalMode] = useState("add"); // 'add' | 'edit' | 'view'
  const [currentUser, setCurrentUser] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewUser, setViewUser] = useState(null);
  const [filters, setFilters] = useState({ admin_guid: "" });
  const [myRole, setMyRole] = useState(null);

  const fetchUsers = async (admin_guid = "") => {
    setLoading(true);
    try {
      const user = JSON.parse(sessionStorage.getItem("crm_user"));
      if (!user || !user.token) {
        setLoading(false);
        return;
      }

      let url = `${apiEndpoints.users}?role=User`;
      if (admin_guid) url += `&super_admin_guid=${admin_guid}`;

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = await response.json();
      if (data.success) {
        setUsers(data.data || []);
      } else {
        console.error("Failed to fetch users:", data.error);
      }
    } catch (e) {
      console.error("Error fetching users:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
    fetchUsers(newFilters.admin_guid);
  };

  useEffect(() => {
    fetchUsers();
    const user = JSON.parse(sessionStorage.getItem("crm_user") || "{}");
    if (user.role === "Super Admin" || user.role_level === 0) setMyRole(0);
    else if (user.role === "Admin" || user.role_level === 1) setMyRole(1);
  }, []);
  const handleToggleStatus = async (userRow) => {
    const user = JSON.parse(sessionStorage.getItem("crm_user"));
    if (!user || !user.token) return;

    const newStatus = userRow.status === "Active" ? "Inactive" : "Active";
    const isActive = newStatus === "Active" ? 1 : 0;

    try {
      const response = await fetch(apiEndpoints.users, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_guid: userRow.user_guid,
          name: userRow.name,
          email: userRow.email,
          status: newStatus,
          is_active: isActive,
        }),
      });

      const data = await response.json();

      if (data.success) {
        showSnackbar(
          `User ${newStatus === "Active" ? "activated" : "deactivated"} successfully`,
          "success",
        );
        fetchUsers(filters.admin_guid);
      } else {
        showSnackbar(data.error || "Failed to update status", "error");
      }
    } catch (err) {
      console.error(err);
      showSnackbar("An error occurred. Please try again.", "error");
    }
  };
  const handleOpenModal = (mode, user = null) => {
    setModalMode(mode);
    setCurrentUser(user);
    setOpenModal(true);
  };

  const handleSaveUser = async (formData) => {
    const user = JSON.parse(sessionStorage.getItem("crm_user"));
    if (!user || !user.token) return;

    const method = modalMode === "add" ? "POST" : "PUT";
    // Remove undefined values from formData
    const cleanFormData = Object.fromEntries(
      Object.entries(formData).filter(
        ([_, v]) => v !== undefined && v !== null,
      ),
    );

    const isActive = cleanFormData.status === "Active" ? 1 : 0;

    const body = {
      ...cleanFormData,
      role_name: "Admin",
      is_active: isActive,
      status: isActive ? "Active" : "Inactive",
    };

    const orgGuid =
      formData.organization_guid ||
      user.organization_guid ||
      sessionStorage.getItem("organization_guid");
    if (orgGuid) {
      body.organization_guid = orgGuid;
    }

    if (modalMode === "edit" && currentUser) {
      body.user_guid = currentUser.user_guid;
    }

    try {
      const endpoint =
        modalMode === "add" ? apiEndpoints.create : apiEndpoints.users;
      const response = await fetch(endpoint, {
        method,
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const data = await response.json();

      if (data.success) {
        showSnackbar(
          `User ${modalMode === "add" ? "added" : "updated"} successfully`,
          "success",
        );
        fetchUsers(filters.admin_guid);
        setOpenModal(false);
      } else {
        showSnackbar(data.error || "Operation failed", "error");
      }
    } catch (error) {
      console.error("Error saving user:", error);
      showSnackbar("An error occurred. Please try again.", "error");
    }
  };
  const handleDelete = async () => {
    const user = JSON.parse(sessionStorage.getItem("crm_user"));
    if (!user || !user.token || !userToDelete) return;

    try {
      const response = await fetch(`${apiEndpoints.users}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ user_guid: userToDelete.user_guid }),
      });

      const data = await response.json();

      if (data.success) {
        showSnackbar("User deleted successfully", "success");
        fetchUsers(filters.admin_guid);
        setDeleteDialogOpen(false);
        setUserToDelete(null);
      } else {
        showSnackbar(data.error || "Failed to delete user", "error");
      }
    } catch (error) {
      console.error("Error deleting user:", error);
      showSnackbar("An error occurred during deletion.", "error");
    }
  };
  return (
    <PageContainer
      title="Users Management"
      subtitle="View and manage User credentials."
      action={
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenModal("add")}
          sx={{ backgroundColor: "#3e2929" }}
        >
          Add User
        </Button>
      }
    >
      {myRole === 0 && (
        <SuperAdminFilter
          apiRoot={apiEndpoints.superOrganizations}
          onFilterChange={handleFilterChange}
          hideUser={true}
          hideOrganization={true}
        />
      )}

      <DataTableCard>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <LoadingSpinner
              loading={true}
              mode="centered"
              message="Loading Users..."
            />
          </Box>
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHead sx={{ bgcolor: "grey.50" }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>User Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((user) => (
                      <TableRow key={user.user_guid} hover>
                        <TableCell sx={{ fontWeight: 500 }}>
                          {user.name}
                        </TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 1,
                            }}
                          >
                            <Chip
                              label={user.status}
                              size="small"
                              sx={{
                                minWidth: "70px",
                                fontWeight: 700,
                                fontSize: "0.7rem",
                                borderRadius: "6px",
                                bgcolor:
                                  user.status === "Active"
                                    ? "#4a6b4a"
                                    : "#b91c1c",
                                color: "white",
                                textTransform: "uppercase",
                              }}
                            />
                            <Switch
                              size="small"
                              checked={user.status === "Active"}
                              onChange={() => handleToggleStatus(user)}
                              color="success"
                            />
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: "flex", gap: 0.5 }}>
                            <IconButton
                              size="small"
                              onClick={() => {
                                setViewUser(user);
                                setViewOpen(true);
                              }}
                              sx={{ color: "text.primary" }}
                            >
                              <ViewIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleOpenModal("edit", user)}
                              sx={{ color: "text.primary" }}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => {
                                if (user.status === "Active") {
                                  showSnackbar(
                                    "Only Inactive Users can be deleted. Please deactivate the User before deleting.",
                                    "warning",
                                  );
                                  return;
                                }

                                setUserToDelete(user);
                                setDeleteDialogOpen(true);
                              }}
                              sx={{ color: "#d32f2f" }}
                              title="Delete User"
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  {users.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={9} align="center" sx={{ py: 6 }}>
                        <Typography color="text.secondary">
                          No users found
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              rowsPerPageOptions={[5, 10, 25]}
              component="div"
              count={users.length}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={(e, p) => setPage(p)}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
            />
          </>
        )}
      </DataTableCard>

      <UserFormModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        onSave={handleSaveUser}
        initialData={currentUser}
        mode={modalMode}
        restrictToRole="User"
      />

      {/* ═══ VIEW DIALOG ═══ */}
      <Dialog
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: "16px",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            m: isMobile ? 1 : 2,
          },
        }}
      >
        {viewUser && (
          <>
            <Box
              sx={{
                background: "linear-gradient(135deg, #5D4037 0%, #3e2929 100%)",
                color: "white",
                p: 4,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                position: "relative",
                flexShrink: 0,
              }}
            >
              <IconButton
                onClick={() => setViewOpen(false)}
                sx={{
                  position: "absolute",
                  top: 12,
                  right: 12,
                  color: "white",
                  bgcolor: "rgba(255,255,255,0.15)",
                }}
              >
                <CloseIcon />
              </IconButton>
              <IconButton
                onClick={() => {
                  setViewOpen(false);
                  handleOpenModal("edit", viewUser);
                }}
                sx={{
                  position: "absolute",
                  top: 12,
                  right: 56,
                  color: "white",
                  bgcolor: "rgba(255,255,255,0.15)",
                }}
              >
                <EditIcon fontSize="small" />
              </IconButton>
              <Avatar
                sx={{
                  width: 70,
                  height: 70,
                  bgcolor: "white",
                  color: "#3e2929",
                  fontSize: "2rem",
                  fontWeight: 800,
                  mb: 1.5,
                }}
              >
                {viewUser.name?.charAt(0)}
              </Avatar>
              <Typography variant="h6" fontWeight={700} color="inherit">
                {viewUser.username || viewUser.name}
              </Typography>
              <Chip
                label={viewUser.status}
                sx={{
                  mt: 1.5,
                  bgcolor: "rgba(255,255,255,0.2)",
                  color: "white",
                  fontWeight: 600,
                }}
              />
            </Box>
            <DialogContent sx={{ p: 0, bgcolor: "#f8fafc" }}>
              <Box
                sx={{
                  p: 3,
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 2,
                }}
              >
                <InfoCard label="EMAIL" value={viewUser.email} />
                <InfoCard label="ROLE" value="Admin" />
                <InfoCard label="ADMIN" value={viewUser.admin_name} />
                <InfoCard
                  label="CREATED AT"
                  value={
                    viewUser.created_at
                      ? new Date(viewUser.created_at).toLocaleDateString()
                      : "—"
                  }
                />
              </Box>
            </DialogContent>
            <Box
              sx={{
                p: 2,
                borderTop: "1px solid #e2e8f0",
                flexShrink: 0,
                bgcolor: "white",
              }}
            >
              <Button
                fullWidth
                variant="contained"
                sx={{ backgroundColor: "#3e2929", borderRadius: "8px" }}
                onClick={() => setViewOpen(false)}
              >
                Close
              </Button>
            </Box>
          </>
        )}
      </Dialog>

      <ConfirmationDialog
        open={deleteDialogOpen}
        title="Delete User"
        content={`Are you sure you want to delete ${
          userToDelete?.name || "this user"
        }?`}
        confirmText="Delete"
        cancelText="Cancel"
        severity="error"
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setUserToDelete(null);
        }}
      />
    </PageContainer>
  );
};

export default Users;
