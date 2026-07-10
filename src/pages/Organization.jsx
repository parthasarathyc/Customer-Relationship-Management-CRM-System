import React, { useCallback, useEffect, useState } from "react";
import {
  Box,
  Typography,
  Button,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Paper,
  IconButton,
  Chip,
  Stack,
  Avatar,
} from "@mui/material";
import {
  Add as AddIcon,
  Edit as EditIcon,
  Visibility as ViewIcon,
  Delete as DeleteIcon,
  Email as EmailIcon,
  Storefront,
  LocalPhone,
  Map,
  Info,
  Close as CloseIcon,
} from "@mui/icons-material";
import PageContainer from "../components/PageContainer";
import DataTableCard from "../components/DataTableCard";
import { useSnackbar } from "../context/SnackbarContext";
import ConfirmationDialog from "../components/ConfirmationDialog";
import apiEndpoints from "../apiconfig";

const emptyFormData = {
  company_name: "",
  email: "",
  phone_number: "",
  physical_address: "",
  status: "Active",
};

const extractFirstJsonObject = (text) => {
  const start = text.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") depth += 1;
    if (ch === "}") depth -= 1;

    if (depth === 0) {
      return text.slice(start, i + 1);
    }
  }

  return null;
};

const readJsonSafely = async (res) => {
  const text = await res.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    const firstJson = extractFirstJsonObject(text);
    if (!firstJson) return null;
    try {
      return JSON.parse(firstJson);
    } catch {
      return null;
    }
  }
};

const normalizeToken = (rawToken) => {
  if (!rawToken) return "";

  let token = String(rawToken).trim();

  // Handle sessionStorage values stored as JSON: {"token":"..."} or {"access_token":"..."}
  if (token.startsWith("{") && token.endsWith("}")) {
    try {
      const parsed = JSON.parse(token);
      token = parsed?.token || parsed?.access_token || parsed?.jwt || "";
    } catch {
      return "";
    }
  }

  token = String(token).trim();
  token = token.replace(/^['"]+|['"]+$/g, "").trim();

  // Handle repeated/malformed bearer prefixes like:
  // "Bearer <jwt>", "'Bearer <jwt>'", or "Bearer Bearer <jwt>"
  while (/^bearer\s+/i.test(token)) {
    token = token.replace(/^bearer\s+/i, "").trim();
  }

  if (!token || token === "null" || token === "undefined") return "";
  return token;
};

const Organization = () => {
  const token = sessionStorage.getItem("token");
  const normalizedToken = normalizeToken(token);
  const { showSnackbar } = useSnackbar();
  const authToken =
    normalizedToken.split(".").length === 3
      ? normalizedToken
      : sessionStorage.getItem("token");
  const organizationsApiUrl = `${apiEndpoints.organizations}`;

  const [organizations, setOrganizations] = useState([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [openConfirm, setOpenConfirm] = useState(false);
  const [orgToDelete, setOrgToDelete] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [currentOrg, setCurrentOrg] = useState(null);
  const [formData, setFormData] = useState(emptyFormData);
  const [errors, setErrors] = useState({});

  const getAuthHeaders = useCallback(() => {
    const headers = { "Content-Type": "application/json" };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    return headers;
  }, [authToken]);

  const fetchOrganizations = useCallback(async () => {
    try {
      const res = await fetch(organizationsApiUrl, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await readJsonSafely(res);
      if (!res.ok) {
        if (res.status === 401) {
          console.warn("Unauthorized. Token invalid or expired.", data);
        }
        setOrganizations([]);
        return;
      }
      if (data?.success && Array.isArray(data.data)) {
        setOrganizations(data.data);
      } else {
        setOrganizations([]);
      }
    } catch (error) {
      console.error("Failed to fetch organizations", error);
      showSnackbar("Error loading organizations", "error");
    }
  }, [organizationsApiUrl, authToken]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrganizations();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchOrganizations]);

  const validateForm = () => {
    const newErrors = {};

    // Company Name
    if (!formData.company_name.trim()) {
      newErrors.company_name = "Company name is required";
    }

    // Email Validation
    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      if (!emailRegex.test(formData.email.trim())) {
        newErrors.email = "Enter a valid email address";
      }
    }

    // Phone Validation (10 digits)
    if (!formData.phone_number.trim()) {
      newErrors.phone_number = "Phone number is required";
    } else {
      const phoneRegex = /^[0-9]{10}$/;
      if (!phoneRegex.test(formData.phone_number.trim())) {
        newErrors.phone_number = "Phone number must be exactly 10 digits";
      }
    }

    // Address
    if (!formData.physical_address.trim()) {
      newErrors.physical_address = "Address is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAddOpen = () => {
    setFormData(emptyFormData);
    setErrors({});
    setAddOpen(true);
  };

  const handleView = (org) => {
    setCurrentOrg(org);
    setViewOpen(true);
  };

  const handleEdit = (org) => {
    setCurrentOrg(org);
    setFormData({
      organization_guid: org.organization_guid,
      company_name: org.company_name || "",
      email: org.email || "",
      phone_number: org.phone_number || "",
      physical_address: org.physical_address || "",
      status: org.status || "Active",
    });
    setErrors({});
    setEditOpen(true);
  };

  const handleDelete = async () => {
    if (!orgToDelete) return;

    try {
      const res = await fetch(organizationsApiUrl, {
        method: "DELETE",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          organization_guid: orgToDelete,
          token: authToken,
        }),
      });

      const data = await readJsonSafely(res);

      if (!res.ok) {
        console.warn("Delete failed", res.status, data);
        return;
      }

      await fetchOrganizations();

      window.dispatchEvent(new Event("organizationChanged"));

      showSnackbar("Organization deleted successfully", "success");
    } catch (error) {
      console.error("Failed to delete organization", error);
    } finally {
      setOpenConfirm(false);
      setOrgToDelete(null);
    }
  };

  const handleSaveAdd = async () => {
    if (!validateForm()) return;

    try {
      const res = await fetch(organizationsApiUrl, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...formData, token: authToken }),
      });

      const data = await readJsonSafely(res);

      if (!res.ok) {
        console.warn("Create failed", res.status, data);
        showSnackbar("Failed to create organization", "error");
        return;
      }

      if (data?.success) {
        showSnackbar(
          "Organization created successfully. Please login again.",
          "success",
        );

        // 🔥 Clear login session
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("organization_guid");

        // optional: clear everything
        // sessionStorage.clear();

        // redirect to login
        setTimeout(() => {
          window.location.href = "/login";
        }, 1500);
      }
    } catch (error) {
      console.error("Failed to create organization", error);
      showSnackbar("Error creating organization", "error");
    }
  };

  const handleSaveEdit = async () => {
    if (!validateForm()) return;

    try {
      const res = await fetch(organizationsApiUrl, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...formData, token: authToken }),
      });

      const data = await readJsonSafely(res);
      if (!res.ok) {
        console.warn("Update failed", res.status, data);
        return;
      }
      if (data?.success) {
        await fetchOrganizations();
        window.dispatchEvent(new Event("organizationChanged"));
        setEditOpen(false);

        showSnackbar("Organization updated successfully", "success");
      }
    } catch (error) {
      console.error("Failed to update organization", error);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const closeFormModal = () => {
    setAddOpen(false);
    setEditOpen(false);
  };

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  return (
    <PageContainer
      title="Organizations"
      subtitle="Manage and monitor your organizations."
      action={
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleAddOpen}
          sx={{ px: 3, py: 1.25, borderRadius: 1.5, fontWeight: 700 }}
        >
          Add Organization
        </Button>
      }
    >
      <DataTableCard>
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table sx={{ minWidth: { xs: 800, md: "auto" } }}>
            <TableHead>
              <TableRow sx={{ bgcolor: "grey.100" }}>
                <TableCell sx={{ fontWeight: 600 }}>Company Name</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Phone</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                <TableCell align="center" sx={{ fontWeight: 600 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {organizations
                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                .map((org) => (
                  <TableRow key={org.organization_guid || org.id} hover>
                    <TableCell>{org.company_name}</TableCell>
                    <TableCell>{org.email}</TableCell>
                    <TableCell>{org.phone_number}</TableCell>
                    <TableCell>
                      <Chip
                        label={org.status}
                        size="small"
                        sx={{
                          fontWeight: 600,
                          borderRadius: "6px",
                          fontSize: "0.75rem",
                          minWidth: "100px",
                          justifyContent: "center",
                        }}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Stack
                        direction="row"
                        spacing={1}
                        justifyContent="center"
                      >
                        <IconButton
                          size="small"
                          onClick={() => handleView(org)}
                          color="primary"
                        >
                          <ViewIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => handleEdit(org)}
                          color="primary"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => {
                            setOrgToDelete(org.organization_guid);
                            setOpenConfirm(true);
                          }}
                          color="error"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              {organizations.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                    <Typography color="text.secondary">
                      No organizations found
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
          count={organizations.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      </DataTableCard>

      <Dialog
        open={addOpen || editOpen}
        onClose={closeFormModal}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: "16px",
            width: "100%",
            maxWidth: "820px",
            boxShadow: "0 24px 48px rgba(0,0,0,0.2)",
            overflow: "hidden",
          },
        }}
      >
        <DialogTitle
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            px: 4,
            py: 2.5,
            borderBottom: "1px solid",
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          <Typography
            variant="h5"
            fontWeight={700}
            sx={{ fontFamily: "Montserrat", color: "#0f172a" }}
          >
            {addOpen ? "Add Organization" : "Edit Organization"}
          </Typography>
          <IconButton
            onClick={closeFormModal}
            size="small"
            sx={{ bgcolor: "action.hover" }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ p: 4, bgcolor: "#f8f9fc" }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              gap: 3,
            }}
          >
            <Box
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                p: 2,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: "12px",
                bgcolor: "background.paper",
                boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Storefront sx={{ fontSize: 20, color: "primary.main" }} />
                <Typography
                  variant="caption"
                  fontWeight={600}
                  color="text.secondary"
                  sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}
                >
                  Company Name
                </Typography>
              </Box>
              <TextField
                fullWidth
                placeholder="Enter Company Name"
                value={formData.company_name}
                onChange={(e) =>
                  handleInputChange("company_name", e.target.value)
                }
                error={!!errors.company_name}
                helperText={errors.company_name}
              />
            </Box>

            <Box
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                p: 2,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: "12px",
                bgcolor: "background.paper",
                boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <EmailIcon sx={{ fontSize: 20, color: "primary.main" }} />
                <Typography
                  variant="caption"
                  fontWeight={600}
                  color="text.secondary"
                  sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}
                >
                  Email
                </Typography>
              </Box>
              <TextField
                fullWidth
                type="email"
                placeholder="Enter Email"
                value={formData.email}
                onChange={(e) => handleInputChange("email", e.target.value)}
                error={!!errors.email}
                helperText={errors.email}
              />
            </Box>

            <Box
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                p: 2,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: "12px",
                bgcolor: "background.paper",
                boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <LocalPhone sx={{ fontSize: 20, color: "primary.main" }} />
                <Typography
                  variant="caption"
                  fontWeight={600}
                  color="text.secondary"
                  sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}
                >
                  Phone Number
                </Typography>
              </Box>
              <TextField
                fullWidth
                placeholder="Enter Phone Number"
                value={formData.phone_number}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, ""); // numbers only
                  if (value.length <= 10) {
                    handleInputChange("phone_number", value);
                  }
                }}
                error={!!errors.phone_number}
                helperText={errors.phone_number}
                inputProps={{
                  maxLength: 10,
                  inputMode: "numeric",
                }}
              />
            </Box>

            <Box
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                p: 2,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: "12px",
                bgcolor: "background.paper",
                boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Info sx={{ fontSize: 20, color: "primary.main" }} />
                <Typography
                  variant="caption"
                  fontWeight={600}
                  color="text.secondary"
                  sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}
                >
                  Status
                </Typography>
              </Box>
              <TextField
                select
                fullWidth
                value={formData.status}
                onChange={(e) => handleInputChange("status", e.target.value)}
              >
                <MenuItem value="Active">Active</MenuItem>
                <MenuItem value="Inactive">Inactive</MenuItem>
              </TextField>
            </Box>

            <Box
              sx={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
                p: 2,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: "12px",
                bgcolor: "background.paper",
                boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
                gridColumn: { xs: "1", md: "1 / 3" },
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Map sx={{ fontSize: 20, color: "primary.main" }} />
                <Typography
                  variant="caption"
                  fontWeight={600}
                  color="text.secondary"
                  sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}
                >
                  Physical Address
                </Typography>
              </Box>
              <TextField
                fullWidth
                multiline
                rows={3}
                placeholder="Enter Address"
                value={formData.physical_address}
                onChange={(e) =>
                  handleInputChange("physical_address", e.target.value)
                }
                error={!!errors.physical_address}
                helperText={errors.physical_address}
              />
            </Box>
          </Box>
        </DialogContent>

        <DialogActions
          sx={{ p: 3, px: 4, borderTop: "1px solid", borderColor: "divider" }}
        >
          <Button
            onClick={closeFormModal}
            color="inherit"
            variant="outlined"
            sx={{
              borderRadius: "8px",
              textTransform: "none",
              px: 3,
              height: 44,
              borderColor: "divider",
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={addOpen ? handleSaveAdd : handleSaveEdit}
            variant="contained"
            disableElevation
            sx={{
              borderRadius: "8px",
              px: 4,
              height: 44,
              textTransform: "none",
              fontWeight: 600,
            }}
          >
            {addOpen ? "Add Organization" : "Update Organization"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: "16px",
            boxShadow: "0 24px 48px rgba(0,0,0,0.2)",
            overflow: "hidden",
          },
        }}
      >
        {/* HEADER */}
        <Box
          sx={{
            background: "linear-gradient(135deg,#7D5A50 0%,#5D4037 100%)",
            color: "white",
            p: 4,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            position: "relative",
          }}
        >
          <IconButton
            onClick={() => setViewOpen(false)}
            sx={{
              position: "absolute",
              top: 16,
              right: 16,
              color: "white",
              bgcolor: "rgba(255,255,255,0.15)",
            }}
          >
            <CloseIcon />
          </IconButton>

          <Avatar
            sx={{
              width: 80,
              height: 80,
              bgcolor: "white",
              color: "#7D5A50",
              fontWeight: 800,
              fontSize: "2rem",
              mb: 2,
            }}
          >
            {currentOrg?.company_name?.charAt(0)}
          </Avatar>

          <Typography
            variant="h5"
            fontWeight={700}
            sx={{ fontFamily: "Montserrat" }}
          >
            {currentOrg?.company_name}
          </Typography>

          <Chip
            label={currentOrg?.status}
            sx={{
              mt: 1.5,
              bgcolor: "rgba(255,255,255,0.2)",
              color: "white",
              fontWeight: 600,
            }}
          />
        </Box>

        {/* DETAILS */}
        <DialogContent sx={{ p: 4, bgcolor: "#f8f9fc" }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
              gap: 2,
            }}
          >
            {/* EMAIL */}
            <Box
              sx={{
                p: 2.5,
                borderRadius: "12px",
                bgcolor: "white",
                border: "1px solid",
                borderColor: "divider",
              }}
            >
              <Typography variant="caption" color="text.secondary">
                EMAIL
              </Typography>
              <Typography fontWeight={700}>{currentOrg?.email}</Typography>
            </Box>

            {/* PHONE */}
            <Box
              sx={{
                p: 2.5,
                borderRadius: "12px",
                bgcolor: "white",
                border: "1px solid",
                borderColor: "divider",
              }}
            >
              <Typography variant="caption" color="text.secondary">
                PHONE
              </Typography>
              <Typography fontWeight={700}>
                {currentOrg?.phone_number}
              </Typography>
            </Box>

            {/* ADDRESS */}
            <Box
              sx={{
                p: 2.5,
                borderRadius: "12px",
                bgcolor: "white",
                border: "1px solid",
                borderColor: "divider",
                gridColumn: "1 / -1",
              }}
            >
              <Typography variant="caption" color="text.secondary">
                PHYSICAL ADDRESS
              </Typography>
              <Typography fontWeight={700}>
                {currentOrg?.physical_address}
              </Typography>
            </Box>
          </Box>
        </DialogContent>

        {/* FOOTER */}
        <DialogActions
          sx={{
            p: 3,
            borderTop: "1px solid",
            borderColor: "divider",
          }}
        >
          <Button
            fullWidth
            variant="contained"
            onClick={() => setViewOpen(false)}
            sx={{
              borderRadius: "8px",
              py: 1.2,
              fontWeight: 600,
            }}
          >
            Close Profile
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmationDialog
        open={openConfirm}
        title="Delete Organization?"
        content="Are you sure you want to delete this organization? This action cannot be undone."
        onConfirm={handleDelete}
        onCancel={() => {
          setOpenConfirm(false);
          setOrgToDelete(null);
        }}
        confirmText="Delete"
        severity="error"
      />
    </PageContainer>
  );
};

export default Organization;
