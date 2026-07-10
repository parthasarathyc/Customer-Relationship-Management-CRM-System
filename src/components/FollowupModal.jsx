import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
  Box,
  Typography,
  useTheme,
  IconButton,
} from "@mui/material";
import { alpha } from "@mui/material/styles";

import CloseIcon from "@mui/icons-material/Close";
import PersonIcon from "@mui/icons-material/Person";
import CategoryIcon from "@mui/icons-material/Category";
import EventIcon from "@mui/icons-material/Event";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import NotesIcon from "@mui/icons-material/Notes";

/* -------------------------
   INPUT CARD
-------------------------- */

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
        boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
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
            display: "flex",
            alignItems: "center",
            bgcolor: alpha(theme.palette.primary.main, 0.1),
            p: 0.5,
            borderRadius: "6px",
          }}
        >
          {icon}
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

/* -------------------------
   MODAL
-------------------------- */

const FollowupModal = ({
  open,
  onClose,
  onSave,
  followup,
  leads = [],
  users = [],
}) => {
  const theme = useTheme();

  const initialState = {
    lead_id: "",
    type: "Call",
    date: new Date().toISOString().split("T")[0],
    time: "",
    status: "Pending",
    assigned_to: "",
    outcome: "",
  };

  const [formData, setFormData] = useState(initialState);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (followup) {
      setFormData({
        lead_id: followup.lead_guid || followup.lead_id || "",
        type: followup.type || "Call",
        date: followup.date || "",
        time: followup.time || "",
        status: followup.status || "Pending",
        assigned_to: followup.assigned_to_guid || "",
        outcome: followup.outcome || "",
      });
    } else if (open) {
      setFormData(initialState);
      setErrors({});
    }
  }, [followup, open]);

  /* -------------------------
     HANDLE CHANGE
  -------------------------- */

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  /* -------------------------
     VALIDATION
  -------------------------- */

  const validate = () => {
    const newErrors = {};

    if (!formData.lead_id) newErrors.lead_id = "Lead is required";
    if (!formData.date) newErrors.date = "Date is required";
    if (!formData.time) newErrors.time = "Time is required";
    if (!formData.assigned_to)
      newErrors.assigned_to = "Assigned user is required";

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  /* -------------------------
     SUBMIT
  -------------------------- */

  const handleSubmit = async () => {
    if (!validate()) return;

    setSaving(true);

    try {
      await onSave(formData);
    } finally {
      setSaving(false);
    }
  };

  /* -------------------------
     UI
  -------------------------- */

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
          px: { xs: 2, sm: 3 },
          py: 2,
        }}
      >
        {followup ? "Edit Follow-up" : "New Follow-up"}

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
            icon={<PersonIcon fontSize="small" />}
            error={errors.lead_id}
          >
            <TextField
              select
              fullWidth
              size="small"
              name="lead_id"
              value={formData.lead_id}
              onChange={handleChange}
              error={!!errors.lead_id}
              helperText={errors.lead_id}
            >
              {leads.length === 0 && (
                <MenuItem disabled>No Leads Available</MenuItem>
              )}

              {leads.map((lead) => (
                <MenuItem
                  key={lead.lead_guid || lead.id}
                  value={lead.lead_guid || lead.id}
                >
                  {lead.client_name}
                </MenuItem>
              ))}
            </TextField>
          </InputCard>

          {/* Type */}
          <InputCard label="Type" icon={<CategoryIcon fontSize="small" />}>
            <TextField
              select
              fullWidth
              size="small"
              name="type"
              value={formData.type}
              onChange={handleChange}
            >
              <MenuItem value="Call">Call</MenuItem>
              <MenuItem value="Email">Email</MenuItem>
              <MenuItem value="Meeting">Meeting</MenuItem>
            </TextField>
          </InputCard>

          {/* Date */}
          <InputCard label="Date" icon={<EventIcon />} error={errors.date}>
            <TextField
              type="date"
              fullWidth
              size="small"
              name="date"
              value={formData.date}
              onChange={handleChange}
              error={!!errors.date}
              helperText={errors.date}
              InputLabelProps={{ shrink: true }}
            />
          </InputCard>

          {/* Time */}
          <InputCard label="Time" icon={<AccessTimeIcon />} error={errors.time}>
            <TextField
              type="time"
              fullWidth
              size="small"
              name="time"
              value={formData.time}
              onChange={handleChange}
              error={!!errors.time}
              helperText={errors.time}
            />
          </InputCard>

          {/* Assigned */}
          <InputCard
            label="Assigned To"
            icon={<AssignmentIndIcon />}
            error={errors.assigned_to}
          >
            <TextField
              select
              fullWidth
              size="small"
              name="assigned_to"
              value={formData.assigned_to}
              onChange={handleChange}
              error={!!errors.assigned_to}
              helperText={errors.assigned_to}
            >
              {users.map((user) => (
                <MenuItem key={user.user_guid} value={user.user_guid}>
                  {user.name}
                </MenuItem>
              ))}
            </TextField>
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
            >
              <MenuItem value="Pending">Pending</MenuItem>
              <MenuItem value="Completed">Completed</MenuItem>
              <MenuItem value="Missed">Missed</MenuItem>
              <MenuItem value="Scheduled">Scheduled</MenuItem>
            </TextField>
          </InputCard>

          {/* Outcome */}
          <Box sx={{ gridColumn: { md: "1 / -1" } }}>
            <InputCard label="Outcome / Notes" icon={<NotesIcon />}>
              <TextField
                multiline
                rows={3}
                fullWidth
                name="outcome"
                value={formData.outcome}
                onChange={handleChange}
                placeholder="Enter notes..."
              />
            </InputCard>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          p: { xs: 2, sm: 3 },
          px: { xs: 2, sm: 3 },
          gap: 1.5,
          flexDirection: { xs: "column", sm: "row" },
        }}
      >
        <Button onClick={onClose}>Cancel</Button>

        <Button variant="contained" onClick={handleSubmit} disabled={saving}>
          {saving ? "Saving..." : "Save Follow-up"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default FollowupModal;
