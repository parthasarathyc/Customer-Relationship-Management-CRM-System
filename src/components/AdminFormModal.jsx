import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Switch,
  Box,
  useTheme,
  Typography,
  IconButton,
  InputAdornment,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  Person as PersonIcon,
  Email as EmailIcon,
  Lock as LockIcon,
  Close as CloseIcon,
  Visibility,
  VisibilityOff,
  ToggleOn as StatusIcon,
} from "@mui/icons-material";

const InputCard = ({ label, icon, children, sx }) => {
  const theme = useTheme();
  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        p: { xs: 1.5, sm: 2 },
        border: "1px solid",
        borderColor: "divider",
        borderRadius: "12px",
        bgcolor: "background.paper",
        transition: "all 0.2s",
        minWidth: 0,
        overflow: "hidden",
        "&:hover": {
          borderColor: theme.palette.primary.main,
          boxShadow: "0 4px 12px rgba(61, 82, 160, 0.08)",
        },
        ...sx,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Box
          sx={{
            color: theme.palette.primary.main,
            bgcolor: alpha(theme.palette.primary.main, 0.1),
            p: 0.5,
            borderRadius: "6px",
          }}
        >
          {React.cloneElement(icon, { fontSize: "small" })}
        </Box>
        <Typography variant="caption" fontWeight={600} color="text.secondary">
          {label}
        </Typography>
      </Box>
      {children}
    </Box>
  );
};

const AdminFormModal = ({ open, onClose, onSave, initialData, mode }) => {
  const theme = useTheme();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    full_name: "",
    is_active: 1,
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    if ((mode === "edit" || mode === "view") && initialData) {
      setFormData({
        username: initialData.username || "",
        email: initialData.email || "",
        password: "",
        full_name: initialData.full_name || "",
        is_active: initialData.is_active || 1,
      });
    } else {
      setFormData({
        username: "",
        email: "",
        password: "",
        full_name: "",
        is_active: 1,
      });
    }
    setErrors({});
  }, [open, initialData, mode]);

  const handleChange = (e) => {
    const { name, value, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "is_active" ? (checked ? 1 : 0) : value,
    }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.username.trim()) newErrors.username = "Username is required";
    if (!formData.full_name.trim()) newErrors.full_name = "Full Name is required";
    if (!formData.email.trim()) newErrors.email = "Email is required";
    if (mode === "add" && !formData.password.trim()) newErrors.password = "Password is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validate()) {
      onSave({
        ...formData,
        ...(initialData?.super_admin_guid ? { super_admin_guid: initialData.super_admin_guid } : {}),
      });
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: { xs: 0, sm: "16px" }, m: { xs: 0, sm: 2 }, maxHeight: "100vh", overflowY: "auto" } }}>
<DialogTitle
  component="div"
  sx={{
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    px: { xs: 2, sm: 4 },
    py: 2.5,
    borderBottom: "1px solid",
    borderColor: "divider",
  }}
>
  <Typography
    variant="h5"
    fontWeight={700}
    component="div"
  >
    {mode === "add" ? "Add New Admin" : mode === "view" ? "View Admin" : "Edit Admin"}
  </Typography>
  <IconButton onClick={onClose} size="small">
    <CloseIcon />
  </IconButton>
</DialogTitle>
      <DialogContent sx={{ p: { xs: 1.5, sm: 3, md: 4 }, bgcolor: "#f8f9fc", overflowX: "hidden", overflowY: "auto" }}>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: { xs: 2, sm: 3 }, mt: 1, minWidth: 0 }}>
          <InputCard label="Username" icon={<PersonIcon />}>
            <TextField fullWidth name="username" value={formData.username} onChange={handleChange} error={!!errors.username} helperText={errors.username} disabled={mode === "view"} />
          </InputCard>
          <InputCard label="Full Name" icon={<PersonIcon />}>
            <TextField fullWidth name="full_name" value={formData.full_name} onChange={handleChange} error={!!errors.full_name} helperText={errors.full_name} disabled={mode === "view"} />
          </InputCard>
          <InputCard label="Email Address" icon={<EmailIcon />}>
            <TextField fullWidth name="email" value={formData.email} onChange={handleChange} error={!!errors.email} helperText={errors.email} disabled={mode === "view"} />
          </InputCard>
          <InputCard label="Password" icon={<LockIcon />}>
            <TextField
              fullWidth
              name="password"
              type={showPassword ? "text" : "password"}
              value={formData.password}
              onChange={handleChange}
              error={!!errors.password}
              helperText={errors.password}
              disabled={mode === "view"}
              placeholder={mode === "edit" ? "(Unchanged)" : ""}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={() => setShowPassword(!showPassword)}>{showPassword ? <VisibilityOff /> : <Visibility />}</IconButton>
                  </InputAdornment>
                ),
              }}
            />
          </InputCard>
          <InputCard label="Admin Status" icon={<StatusIcon />}>
            <Box sx={{ display: "flex", alignItems: "center", height: "48px" }}>
              <Switch checked={formData.is_active === 1} onChange={handleChange} name="is_active" disabled={mode === "view"} color="success" />
              <Typography variant="body1" fontWeight={500} sx={{ ml: 1 }}>{formData.is_active === 1 ? "Active" : "Inactive"}</Typography>
            </Box>
          </InputCard>
        </Box>
      </DialogContent>
      <DialogActions sx={{ p: { xs: 2, sm: 3 }, px: { xs: 2, sm: 4 }, borderTop: "1px solid", borderColor: "divider", flexDirection: { xs: "column", sm: "row" }, gap: 1.5 }}>
        <Button onClick={onClose} variant="outlined" fullWidth={true} sx={{ width: { sm: "auto" } }}>Cancel</Button>
        {mode !== "view" && <Button onClick={handleSubmit} variant="contained" color="primary" fullWidth={true} sx={{ width: { sm: "auto" } }}>Save Admin</Button>}
      </DialogActions>
    </Dialog>
  );
};

export default AdminFormModal;
