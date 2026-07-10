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
  IconButton,
  Chip,
  TablePagination,
} from "@mui/material";

import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
} from "@mui/icons-material";

import ClientFormModal from "../components/ClientFormModal";
import ClientDetailsModal from "../components/ClientDetailsModal";
import ConfirmationDialog from "../components/ConfirmationDialog";
import LoadingSpinner from "../components/LoadingSpinner";
import PageContainer from "../components/PageContainer";
import DataTableCard from "../components/DataTableCard";

import apiEndpoints from "../apiconfig";
import { useSnackbar } from "../context/SnackbarContext";

const Clients = () => {
  const { showSnackbar } = useSnackbar();

  const [clients, setClients] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const [openDialog, setOpenDialog] = useState(false);
  const [openViewDialog, setOpenViewDialog] = useState(false);

  const [dialogMode, setDialogMode] = useState("add");
  const [currentClient, setCurrentClient] = useState(null);
  const [viewClient, setViewClient] = useState(null);

  const [openConfirm, setOpenConfirm] = useState(false);
  const [clientToDelete, setClientToDelete] = useState(null);

  const token = sessionStorage.getItem("token");

  /* =========================
       FETCH CLIENTS
  ========================= */

  const fetchClients = async () => {
    const orgGuid = sessionStorage.getItem("organization_guid");

    if (!orgGuid) {
      setClients([]);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${apiEndpoints.clients}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Organization-Guid": orgGuid,
        },
      });

      const data = await res.json();

      if (data.success) {
        setClients(data.data);
      } else {
        showSnackbar("Failed to fetch clients", "error");
      }
    } catch (err) {
      console.error(err);
      showSnackbar("Error loading clients", "error");
    } finally {
      setLoading(false);
    }
  };

  /* =========================
       FETCH LEADS
  ========================= */

  const fetchLeads = async () => {
    try {
      const orgGuid = sessionStorage.getItem("organization_guid");

      const res = await fetch(`${apiEndpoints.dropdown}?table=leads`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Organization-Guid": orgGuid,
        },
      });

      const data = await res.json();

      if (data.success) {
        setLeads(data.data);
      } else {
        showSnackbar("Failed to load leads", "error");
      }
    } catch (err) {
      console.error(err);
      showSnackbar("Error fetching leads", "error");
    }
  };

  useEffect(() => {
    fetchClients();
    fetchLeads();

    const handleOrgChange = () => {
      fetchClients();
      fetchLeads();
    };

    window.addEventListener("organizationChanged", handleOrgChange);

    return () => {
      window.removeEventListener("organizationChanged", handleOrgChange);
    };
  }, []);

  /* =========================
       OPEN / CLOSE MODALS
  ========================= */

  const handleOpenDialog = (mode, client = null) => {
    setDialogMode(mode);
    setCurrentClient(client);
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setCurrentClient(null);
  };

  const handleOpenView = (client) => {
    setViewClient(client);
    setOpenViewDialog(true);
  };

  const handleCloseView = () => {
    setOpenViewDialog(false);
    setViewClient(null);
  };

  /* =========================
       SAVE CLIENT
  ========================= */

  const handleSave = async (formData) => {
    const form = new FormData();

    form.append("lead_guid", formData.lead_guid);
    form.append("start_date", formData.start_date);
    form.append("status", formData.status);

    if (formData.contract_file instanceof File) {
      form.append("contract_file", formData.contract_file);
    }

    if (dialogMode === "edit") {
      form.append("client_guid", currentClient.client_guid);
    }

    try {
      const res = await fetch(`${apiEndpoints.clients}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Organization-Guid": sessionStorage.getItem("organization_guid"),
        },
        body: form,
      });

      const data = await res.json();

      if (data.success) {
        fetchClients();
        handleCloseDialog();

        showSnackbar(
          `Client ${dialogMode === "edit" ? "updated" : "created"} successfully`,
          "success",
        );
      } else {
        showSnackbar(data.message || "Failed to save client", "error");
      }
    } catch (err) {
      console.error(err);
      showSnackbar("Error saving client", "error");
    }
  };

  /* =========================
       DELETE CLIENT
  ========================= */

  const handleDelete = async () => {
    if (!clientToDelete) return;

    try {
      const res = await fetch(`${apiEndpoints.clients}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Organization-Guid": sessionStorage.getItem("organization_guid"),
        },
        body: JSON.stringify({ client_guid: clientToDelete }),
      });

      const data = await res.json();

      if (data.success) {
        fetchClients();
        showSnackbar("Client deleted successfully", "success");
      } else {
        showSnackbar(data.message || "Delete failed", "error");
      }
    } catch (error) {
      console.error(error);
      showSnackbar("Error deleting client", "error");
    } finally {
      setOpenConfirm(false);
      setClientToDelete(null);
    }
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

  if (loading) {
    return (
      <LoadingSpinner
        loading={true}
        mode="centered"
        message="Loading Clients..."
      />
    );
  }

  return (
    <>
      <PageContainer
        title="Clients Management"
        subtitle="Manage your clients, contracts, and project relationships."
        action={
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog("add")}
          >
            Add Client
          </Button>
        }
      >
        <DataTableCard>
          <TableContainer sx={{ overflowX: "auto" }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Client Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell>Company</TableCell>
                  <TableCell>Start Date</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {clients
                  .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                  .map((client) => (
                    <TableRow key={client.client_guid}>
                      <TableCell>{client.client_name}</TableCell>
                      <TableCell>{client.email}</TableCell>
                      <TableCell>{client.phone}</TableCell>
                      <TableCell>{client.company}</TableCell>
                      <TableCell>{client.start_date}</TableCell>

                      <TableCell>
                        <Chip
                          label={client.status || "pending"}
                          color={
                            client.status === "approved"
                              ? "success"
                              : client.status === "rejected"
                                ? "error"
                                : "warning"
                          }
                          size="small"
                        />
                      </TableCell>

                      <TableCell align="center">
                        <IconButton
                          onClick={() => handleOpenView(client)}
                          color="primary"
                        >
                          <ViewIcon fontSize="small" />
                        </IconButton>

                        <IconButton
                          onClick={() => handleOpenDialog("edit", client)}
                          color="primary"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>

                        <IconButton
                          color="error"
                          onClick={() => {
                            setClientToDelete(client.client_guid);
                            setOpenConfirm(true);
                          }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}

                {clients.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                      <Typography color="text.secondary">
                        No clients found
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
            count={clients.length}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        </DataTableCard>

        <ClientFormModal
          open={openDialog}
          onClose={handleCloseDialog}
          onSave={handleSave}
          leads={leads}
          clients={clients}
          initialData={currentClient}
          mode={dialogMode}
        />

        <ClientDetailsModal
          open={openViewDialog}
          onClose={handleCloseView}
          client={viewClient}
          onEdit={() => {
            handleCloseView();
            handleOpenDialog("edit", viewClient);
          }}
        />

        <ConfirmationDialog
          open={openConfirm}
          title="Delete Client?"
          content="Are you sure you want to delete this client? This action cannot be undone."
          onConfirm={handleDelete}
          onCancel={() => {
            setOpenConfirm(false);
            setClientToDelete(null);
          }}
          confirmText="Delete"
          severity="error"
        />
      </PageContainer>
    </>
  );
};

export default Clients;
