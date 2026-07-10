import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
  InputAdornment,
  Typography,
  Box,
  IconButton,
  useTheme,
  CircularProgress,
} from "@mui/material";
import { alpha } from "@mui/material/styles";

import CloseIcon from "@mui/icons-material/Close";
import PersonIcon from "@mui/icons-material/Person";
import CurrencyRupeeIcon from "@mui/icons-material/CurrencyRupee";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import CalculateIcon from "@mui/icons-material/Calculate";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";

import apiEndpoints from "../apiconfig";

/* -----------------------------
   INPUT CARD
------------------------------*/

const InputCard = ({ label, icon, error, children }) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        p: { xs: 1.5, sm: 2 },
        border: "1px solid",
        borderColor: error ? theme.palette.error.main : "divider",
        borderRadius: "12px",
        bgcolor: "background.paper",
        transition: "all 0.2s",
        minWidth: 0,
        overflow: "hidden",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Box
          sx={{
            color: error
              ? theme.palette.error.main
              : theme.palette.primary.main,
            bgcolor: alpha(theme.palette.primary.main, 0.1),
            p: 0.5,
            borderRadius: "6px",
          }}
        >
          {React.cloneElement(icon, { fontSize: "small" })}
        </Box>

        <Typography
          variant="caption"
          fontWeight={600}
          color={error ? "error" : "text.secondary"}
          sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}
        >
          {label}
        </Typography>
      </Box>

      {children}
    </Box>
  );
};

/* -----------------------------
   MODAL
------------------------------*/

const BudgetModal = ({ open, onClose, onSave, budget }) => {
  const theme = useTheme();

  const [leads, setLeads] = useState([]);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const initialState = {
    lead_guid: "",
    estimated_amount: "",
    discount: "",
    final_amount: "",
    status: "Pending",
  };

  const [formData, setFormData] = useState(initialState);

  /* -----------------------------
     FETCH LEADS
  ------------------------------*/

  useEffect(() => {
    if (!open) return;

    const fetchLeads = async () => {
      try {
        const token = sessionStorage.getItem("token");
        const orgGuid = sessionStorage.getItem("organization_guid");

        const res = await fetch(`${apiEndpoints.dropdown}?table=leads`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Organization-Guid": orgGuid,
          },
        });

        const data = await res.json();

        if (data.success) setLeads(data.data);
      } catch (err) {
        console.error(err);
      }
    };

    fetchLeads();
  }, [open]);

  /* -----------------------------
     SET EDIT DATA
  ------------------------------*/

  useEffect(() => {
    if (!open) return;

    if (budget) {
      setFormData({
        lead_guid: budget.lead_guid || "",
        estimated_amount: budget.estimated_amount || "",
        discount: budget.discount || "",
        final_amount: budget.final_amount || "",
        status: budget.status || "Pending",
      });
    } else {
      setFormData(initialState);
      setErrors({});
    }
  }, [budget, open]);

  /* -----------------------------
     HANDLE CHANGE
  ------------------------------*/

  const handleChange = (e) => {
    const { name, value } = e.target;

    let updated = { ...formData, [name]: value };

    const estimated =
      parseFloat(
        name === "estimated_amount" ? value : formData.estimated_amount,
      ) || 0;

    const discount =
      parseFloat(name === "discount" ? value : formData.discount) || 0;

    updated.final_amount = Math.max(0, estimated - discount);

    setFormData(updated);

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  /* -----------------------------
     VALIDATION
  ------------------------------*/

  const validate = () => {
    const newErrors = {};

    if (!formData.lead_guid) newErrors.lead_guid = "Lead is required";

    if (!formData.estimated_amount || Number(formData.estimated_amount) <= 0)
      newErrors.estimated_amount = "Enter a valid amount";

    if (Number(formData.discount) < 0)
      newErrors.discount = "Discount cannot be negative";

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  /* -----------------------------
     SUBMIT
  ------------------------------*/

  const handleSubmit = async () => {
    if (!validate()) return;

    setSaving(true);

    try {
      const success = await onSave({
        budget_guid: budget?.budget_guid,
        lead_guid: formData.lead_guid,
        estimated_amount: Number(formData.estimated_amount),
        discount: Number(formData.discount) || 0,
        status: formData.status,
      });

      if (success) onClose();
    } finally {
      setSaving(false);
    }
  };

  /* -----------------------------
     UI
  ------------------------------*/

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: { xs: 0, sm: "16px" },
          m: { xs: 0, sm: 2 },
          maxHeight: "100vh",
          overflowY: "auto",
        },
      }}
    >
      <DialogTitle
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          px: { xs: 2, sm: 3 },
          py: 2,
        }}
      >
        {budget ? "Edit Budget" : "Create Budget"}

        <IconButton onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent
        dividers
        sx={{ bgcolor: "#f8f9fc", p: { xs: 1.5, sm: 3 }, overflow: "auto" }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
            gap: { xs: 2, sm: 3 },
            mt: 1,
          }}
        >
          {/* Lead */}

          <InputCard
            label="Lead"
            icon={<PersonIcon />}
            error={errors.lead_guid}
          >
            <TextField
              select
              fullWidth
              size="small"
              name="lead_guid"
              value={formData.lead_guid}
              onChange={handleChange}
              error={!!errors.lead_guid}
              helperText={errors.lead_guid}
              sx={{
                "& .MuiInputBase-root": {
                  width: "100%",
                  overflow: "hidden",
                },
                "& .MuiOutlinedInput-input": {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                },
              }}
            >
              {leads.map((lead) => (
                <MenuItem
                  key={lead.lead_guid || lead.id}
                  value={lead.lead_guid || lead.id}
                >
                  {lead.client_name || lead.name}
                </MenuItem>
              ))}
            </TextField>
          </InputCard>

          {/* Estimated */}

          <InputCard
            label="Estimateds Amount"
            icon={<CurrencyRupeeIcon />}
            error={errors.estimated_amount}
          >
            <TextField
              fullWidth
              size="small"
              name="estimated_amount"
              type="number"
              value={formData.estimated_amount}
              onChange={handleChange}
              error={!!errors.estimated_amount}
              helperText={errors.estimated_amount}
              sx={{
                "& .MuiInputBase-root": {
                  width: "100%",
                  overflow: "hidden",
                },
                "& input": {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                },
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">₹</InputAdornment>
                ),
              }}
            />
          </InputCard>

          {/* Discount */}

          <InputCard
            label="Discount"
            icon={<LocalOfferIcon />}
            error={errors.discount}
          >
            <TextField
              fullWidth
              size="small"
              name="discount"
              type="number"
              value={formData.discount}
              onChange={handleChange}
              error={!!errors.discount}
              helperText={errors.discount}
              sx={{
                "& .MuiInputBase-root": {
                  width: "100%",
                  overflow: "hidden",
                },
                "& input": {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                },
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">₹</InputAdornment>
                ),
              }}
            />
          </InputCard>

          {/* Final Amount */}

          <InputCard label="Final Amount" icon={<CalculateIcon />}>
            <TextField
              fullWidth
              size="small"
              value={formData.final_amount}
              sx={{
                "& .MuiInputBase-root": {
                  width: "100%",
                  overflow: "hidden",
                },
                "& input": {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                },
              }}
              InputProps={{
                readOnly: true,
                startAdornment: (
                  <InputAdornment position="start">₹</InputAdornment>
                ),
              }}
            />
          </InputCard>

          {/* Status */}

          <InputCard label="Status" icon={<AssignmentTurnedInIcon />}>
            <TextField
              select
              fullWidth
              size="small"
              name="status"
              value={formData.status}
              onChange={handleChange}
              sx={{
                "& .MuiInputBase-root": {
                  width: "100%",
                  overflow: "hidden",
                },
                "& .MuiOutlinedInput-input": {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                },
              }}
            >
              <MenuItem value="Pending">Pending</MenuItem>
              <MenuItem value="Approved">Approved</MenuItem>
              <MenuItem value="Rejected">Rejected</MenuItem>
            </TextField>
          </InputCard>
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          p: { xs: 2, sm: 3 },
          gap: 1.5,
          flexDirection: { xs: "column", sm: "row" },
        }}
      >
        <Button onClick={onClose}>Cancel</Button>

        <Button variant="contained" onClick={handleSubmit} disabled={saving}>
          {saving ? (
            <CircularProgress size={22} color="inherit" />
          ) : budget ? (
            "Update Budget"
          ) : (
            "Create Budget"
          )}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default BudgetModal;
