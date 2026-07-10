import { useState, useEffect } from "react";
import { useSnackbar } from "../context/SnackbarContext";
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
  TablePagination,
  Paper,
  IconButton,
  Chip,
  Alert,
  useTheme,
  useMediaQuery,
} from "@mui/material";

import {
  Delete as DeleteIcon,
  Add as AddIcon,
  Edit as EditIcon,
} from "@mui/icons-material";

import LeadForm from "../components/LeadForm";
import LoadingSpinner from "../components/LoadingSpinner";
import PageContainer from "../components/PageContainer";
import DataTableCard from "../components/DataTableCard";
import apiEndpoints from "../apiconfig";
import ConfirmationDialog from "../components/ConfirmationDialog";

const API_URL = apiEndpoints.leads;

const Leads = () => {
  const [leads, setLeads] = useState([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [openConfirm, setOpenConfirm] = useState(false);
  const [leadToDelete, setLeadToDelete] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [openDialog, setOpenDialog] = useState(false);
  const [dialogMode, setDialogMode] = useState("add");

  const [currentLead, setCurrentLead] = useState({
    id: null,
    client_name: "",
    phone: "",
    email: "",
    company: "",
    source: "",
    status: "",
    assigned_to: "",
    remarks: "",
  });
  const theme = useTheme();
  const ismobile = useMediaQuery(theme.breakpoints.down("sm"));
  /* =========================
         GET TOKEN SAFE
      ========================= */
  const { showSnackbar } = useSnackbar();
  const getToken = () => {
    // Prioritize crm_token as it's the one set by AuthContext
    const token = sessionStorage.getItem("token");

    if (!token || token === "null" || token === "undefined") {
      return null;
    }

    return token;
  };

  /* =========================
         FETCH LEADS
      ========================= */

  const fetchLeads = async () => {
    const token = getToken();

    if (!token) return;

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(API_URL, {
        method: "GET",

        headers: {
          Authorization: `Bearer ${token}`,
          "Organization-Guid": sessionStorage.getItem("organization_guid") || "",
        },
      });

      const result = await response.json();

      if (result.success) {
        setLeads(result.data);
      }
    } catch (err) {
      console.error(err);

      setError("Server connection failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();

    const handleOrgChange = () => {
      fetchLeads();
    };

    window.addEventListener("organizationChanged", handleOrgChange);

    return () => {
      window.removeEventListener("organizationChanged", handleOrgChange);
    };
  }, []);

  /* =========================
         OPEN / CLOSE DIALOG
      ========================= */

  const handleOpenDialog = (mode, lead = null) => {
    setDialogMode(mode);

    if (mode === "edit" && lead) {
      setCurrentLead(lead);
    } else {
      setCurrentLead({
        id: null,
        client_name: "",
        phone: "",
        email: "",
        company: "",
        source: "",
        status: "",
        assigned_to: "",
        remarks: "",
      });
    }

    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  /* =========================
         SAVE LEAD
      ========================= */

  const handleSave = async (formData) => {
    const token = getToken();

    if (!token) return;

    try {
      setLoading(true);
      setError(null);

      const method = dialogMode === "add" ? "POST" : "PUT";

      const bodyData =
        dialogMode === "add" ? formData : { ...formData, id: currentLead.id };

      const response = await fetch(API_URL, {
        method: method,

        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Organization-Guid": sessionStorage.getItem("organization_guid") || "",
        },

        body: JSON.stringify(bodyData),
      });

      const result = await response.json();

      if (result.success) {
        await fetchLeads();

        handleCloseDialog();
        showSnackbar(
          `Lead ${dialogMode === "add" ? "added" : "updated"} successfully`,
          "success",
        );
      } else {
        showSnackbar(result.error || "Failed to save lead", "error");
      }
    } catch (err) {
      console.error(err);

      setError("Save failed. Server error.");
    } finally {
      setLoading(false);
    }
  };

  /* =========================
         DELETE LEAD
      ========================= */

  const handleDelete = async () => {
    const token = getToken();

    if (!token || !leadToDelete) return;

    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Organization-Guid": sessionStorage.getItem("organization_guid") || "",
        },
        body: JSON.stringify({ id: leadToDelete }),
      });

      const result = await response.json();

      if (result.success) {
        fetchLeads();
        showSnackbar("Lead deleted successfully", "success");
      } else {
        showSnackbar(result.error || "Failed to delete lead", "error");
      }
    } catch (err) {
      showSnackbar("Error deleting lead", "error");
    } finally {
      setLoading(false);
      setOpenConfirm(false);
      setLeadToDelete(null);
    }
  };

  /* =========================
         STATUS COLOR
      ========================= */

  const getStatusColor = (status) => {
    const colors = {
      New: "info",
      Contacted: "primary",
      Qualified: "success",
      "Proposal Sent": "warning",
      Negotiation: "secondary",
      "Closed Won": "success",
    };

    return colors[status] || "default";
  };

  /* =========================
         PAGINATION
      ========================= */

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  /* =========================
         UI
      ========================= */
  if (loading) {
    return (
      <Box
        sx={{
          p: 3,
          display: "flex",
          justifyContent: "center",
          minHeight: "40vh",
          alignItems: "center",
        }}
      >
        <LoadingSpinner
          loading={true}
          mode="centered"
          message="Loading Leads..."
        />
      </Box>
    );
  }
  return (
    <>
      <PageContainer
        title="Leads Management"
        subtitle="Track and manage your client leads and sales pipeline."
        action={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog("add")}
            sx={{ width: { xs: "100%", sm: "auto" } }}
          >
            Add Lead
          </Button>
        }
      >
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <DataTableCard>
          <TableContainer sx={{ overflowX: "auto" }}>
            <Table sx={{ minWidth: { xs: 800, md: "auto" } }}>
              <TableHead>
                <TableRow sx={{ bgcolor: "grey.100" }}>
                  <TableCell sx={{ fontWeight: 600 }}>Client Name</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Phone</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Company</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Source</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Assigned To</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Remarks</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {leads
                  .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                  .map((lead) => (
                    <TableRow key={lead.id} hover>
                      <TableCell>{lead.client_name}</TableCell>
                      <TableCell>{lead.phone}</TableCell>
                      <TableCell>{lead.email}</TableCell>
                      <TableCell>{lead.company}</TableCell>
                      <TableCell>{lead.source}</TableCell>

                      <TableCell>
                        <Chip
                          label={lead.status}
                          color={getStatusColor(lead.status)}
                        />
                      </TableCell>

                      <TableCell>{lead.assigned_name}</TableCell>

                      <TableCell>{lead.remarks}</TableCell>

                      <TableCell>
                        <Box sx={{ display: "flex", justifyContent: "center" }}>
                          <IconButton
                            onClick={() => handleOpenDialog("edit", lead)}
                          >
                            <EditIcon />
                          </IconButton>

                          <IconButton
                            color="error"
                            onClick={() => {
                              setLeadToDelete(lead.id);
                              setOpenConfirm(true);
                            }}
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                {leads.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} align="center" sx={{ py: 6 }}>
                      <Typography color="text.secondary">
                        No leads found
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
            count={leads.length}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        </DataTableCard>

        <LeadForm
          open={openDialog}
          onClose={handleCloseDialog}
          onSave={handleSave}
          initialData={currentLead}
          mode={dialogMode}
        />
        <ConfirmationDialog
          open={openConfirm}
          title="Delete Lead?"
          content="Are you sure you want to delete this lead? This action cannot be undone."
          onConfirm={handleDelete}
          onCancel={() => {
            setOpenConfirm(false);
            setLeadToDelete(null);
          }}
          confirmText="Delete"
          severity="error"
        />
      </PageContainer>
    </>
  );
};

export default Leads;
