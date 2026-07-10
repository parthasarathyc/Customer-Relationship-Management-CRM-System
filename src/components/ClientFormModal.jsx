import React, { useState, useEffect, useRef } from "react";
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
  useMediaQuery,
  CircularProgress,
} from "@mui/material";

import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";

import dayjs from "dayjs";
import { alpha } from "@mui/material/styles";

import {
  Person as PersonIcon,
  CalendarToday as CalendarIcon,
  Description as FileIcon,
  Close as CloseIcon,
  CloudUpload as CloudUploadIcon,
  Business as BusinessIcon,
  Assignment as StatusIcon,
} from "@mui/icons-material";

const ClientFormModal = ({
  open,
  onClose,
  onSave,
  leads,
  clients,
  initialData,
  mode,
}) => {
  const theme = useTheme();
  const isSmall = useMediaQuery(theme.breakpoints.down("sm"));
  const fileInputRef = useRef(null);

  const [saving, setSaving] = useState(false);

  const [errors, setErrors] = useState({});

  const [formData, setFormData] = useState({
    lead_guid: "",
    contract_file: "",
    start_date: dayjs(),
    status: "pending",
  });

  /* -----------------------------
     SET DATA
  ------------------------------*/

  useEffect(() => {
    if (!open) return;

    if (mode === "edit" && initialData) {
      setFormData({
        lead_guid: initialData.lead_guid || "",
        contract_file: initialData.contract_file || "",
        start_date: initialData.start_date
          ? dayjs(initialData.start_date)
          : dayjs(),
        status: initialData.status || "pending",
      });
    } else {
      setFormData({
        lead_guid: "",
        contract_file: "",
        start_date: dayjs(),
        status: "pending",
      });

      setErrors({});
    }
  }, [open, mode, initialData]);

  /* -----------------------------
     INPUT CHANGE
  ------------------------------*/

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

  /* -----------------------------
     FILE UPLOAD
  ------------------------------*/

  const handleFileClick = () => fileInputRef.current.click();

  const handleFileChange = (e) => {
    const file = e.target.files[0];

    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        contract_file: "File must be under 5MB",
      }));
      return;
    }

    const allowed = ["application/pdf", "image/png", "image/jpeg"];

    if (!allowed.includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        contract_file: "Only PDF, PNG or JPG allowed",
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      contract_file: file,
    }));

    setErrors((prev) => ({
      ...prev,
      contract_file: "",
    }));
  };

  /* -----------------------------
     VALIDATION
  ------------------------------*/

  const validate = () => {
    const newErrors = {};

    if (!formData.lead_guid) newErrors.lead_guid = "Lead is required";

    if (!formData.start_date) newErrors.start_date = "Start date is required";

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
      await onSave({
        ...formData,
        start_date: formData.start_date.format("YYYY-MM-DD"),
      });
    } finally {
      setSaving(false);
    }
  };

  /* -----------------------------
     HELPERS
  ------------------------------*/

  const isLeadTaken = (leadId) => {
    if (mode === "edit" && initialData?.lead_guid === leadId) return false;

    return clients.some((c) => String(c.lead_guid) === String(leadId));
  };

  const getFileName = () => {
    if (!formData.contract_file) return "";

    if (formData.contract_file instanceof File)
      return formData.contract_file.name;

    return formData.contract_file.split("/").pop();
  };

  /* -----------------------------
     CARD COMPONENT
  ------------------------------*/

  const InputCard = ({ label, icon, error, children, onClick }) => (
    <Box
      onClick={onClick}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        p: { xs: 1.5, sm: 2 },
        border: "1px solid",
        borderColor: error ? theme.palette.error.main : "divider",
        borderRadius: "12px",
        bgcolor: "background.paper",
        transition: "0.2s",
        cursor: onClick ? "pointer" : "default",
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
          {icon}
        </Box>

        <Typography
          variant="caption"
          fontWeight={600}
          color={error ? "error" : "text.secondary"}
        >
          {label}
        </Typography>
      </Box>

      {children}

      {error && (
        <Typography variant="caption" color="error">
          {error}
        </Typography>
      )}
    </Box>
  );

  /* -----------------------------
     UI
  ------------------------------*/

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      fullScreen={isSmall}
      PaperProps={{
        sx: {
          borderRadius: { xs: 0, sm: "16px" },
          width: { xs: "100%", sm: "min(92%,820px)" },
          margin: { xs: 0, sm: 2 },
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
        }}
      >
        {mode === "add" ? "Add Client" : "Edit Client"}

        <IconButton onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent
        dividers
        sx={{
          bgcolor: "#f8f9fc",
          p: { xs: 1.5, sm: 3, md: 4 },
          overflow: "auto",
        }}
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
            label="Select Lead"
            icon={<PersonIcon />}
            error={errors.lead_guid}
          >
            <TextField
              select
              fullWidth
              name="lead_guid"
              value={formData.lead_guid}
              onChange={handleChange}
              disabled={mode === "edit"}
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
                  key={lead.id}
                  value={lead.id}
                  disabled={isLeadTaken(lead.id)}
                >
                  {lead.name}
                  {isLeadTaken(lead.id) ? " (Already Client)" : ""}
                </MenuItem>
              ))}
            </TextField>
          </InputCard>

          {/* Date */}

          <InputCard
            label="Contract Start Date"
            icon={<CalendarIcon />}
            error={errors.start_date}
          >
            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <DatePicker
                value={formData.start_date}
                onChange={(newValue) => {
                  setFormData((prev) => ({
                    ...prev,
                    start_date: newValue,
                  }));
                }}
                slotProps={{
                  textField: { fullWidth: true },
                }}
              />
            </LocalizationProvider>
          </InputCard>

          {/* Status */}

          <InputCard label="Status" icon={<StatusIcon />}>
            <TextField
              select
              fullWidth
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
              <MenuItem value="pending">Pending</MenuItem>
              <MenuItem value="approved">Approved</MenuItem>
              <MenuItem value="rejected">Rejected</MenuItem>
            </TextField>
          </InputCard>

          {/* File Upload */}

          <InputCard
            label="Upload Contract"
            icon={<CloudUploadIcon />}
            onClick={handleFileClick}
            error={errors.contract_file}
          >
            <input
              hidden
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
            />

            {formData.contract_file ? (
              <Box sx={{ display: "flex", gap: 2 }}>
                <FileIcon color="primary" />

                <Typography>{getFileName()}</Typography>
              </Box>
            ) : (
              <Typography color="text.secondary">
                Click to upload file
              </Typography>
            )}
          </InputCard>
        </Box>
      </DialogContent>

      <DialogActions
        sx={{ p: 3, flexDirection: { xs: "column", sm: "row" }, gap: 1.5 }}
      >
        <Button
          onClick={onClose}
          variant="outlined"
          fullWidth={isSmall}
          sx={{ width: { sm: "auto" } }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={saving}
          fullWidth={isSmall}
          sx={{ width: { sm: "auto" }, backgroundColor: "#3e2929" }}
        >
          {saving ? (
            <CircularProgress size={22} color="inherit" />
          ) : mode === "add" ? (
            "Add Client"
          ) : (
            "Update Client"
          )}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ClientFormModal;
