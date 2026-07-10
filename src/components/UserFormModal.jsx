import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  Box,
  useTheme,
  useMediaQuery,
  Typography,
  IconButton,
  FormHelperText,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import { InputAdornment } from "@mui/material";
import {
  Person as PersonIcon,
  Email as EmailIcon,
  Lock as LockIcon,
  Security as RoleIcon,
  ToggleOn as StatusIcon,
  Close as CloseIcon,
} from "@mui/icons-material";
import apiEndpoints from "../apiconfig";
import { useAuth } from "../context/AuthContext";

const InputCard = ({ label, icon, children, sx }) => {
  const theme = useTheme(); // ✅ THIS LINE FIXES ERROR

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
        boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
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

const UserFormModal = ({
  open,
  onClose,
  onSave,
  initialData,
  mode,
  restrictToRole,
}) => {
  const theme = useTheme();
  const [showPassword, setShowPassword] = useState(false);

  const handleTogglePassword = () => {
    setShowPassword(!showPassword);
  };
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [roles, setRoles] = useState([]);
  const [admins, setAdmins] = useState([]);
  const { user: currentUserProfile } = useAuth();
  const isMainSuperAdmin = currentUserProfile?.role_level === 0;

  useEffect(() => {
    const fetchAdmins = async () => {
      if (!isMainSuperAdmin) return;
      try {
        const token = sessionStorage.getItem("token");
        const response = await fetch(apiEndpoints.super_admins, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await response.json();
        if (data.success) {
          setAdmins(data.data || []);
        }
      } catch (error) {
        console.error("Error fetching admins:", error);
      }
    };

    const fetchRoles = async () => {
      try {
        const token = sessionStorage.getItem("token");
        const response = await fetch(apiEndpoints.roles, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "Organization-Guid":
              sessionStorage.getItem("organization_guid") || "",
          },
        });

        const data = await response.json();
        let fetchedRoles = data.data || [];

        if (restrictToRole) {
          fetchedRoles = fetchedRoles.filter(
            (r) => r.role_name.toLowerCase() === restrictToRole.toLowerCase(),
          );
        }

        setRoles(fetchedRoles);
      } catch (error) {
        console.error("Error fetching roles:", error);
      }
    };

    if (open) {
      fetchRoles();
      fetchAdmins();
    }
  }, [open, isMainSuperAdmin, restrictToRole]);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "",
    admin_guid: "",
    status: "Active",
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;

    if ((mode === "edit" || mode === "view") && initialData) {
      setFormData({
        name: initialData.name || "",
        email: initialData.email || "",
        password: "",
        role: initialData.role_guid || "",
        admin_guid: initialData.admin_guid || "",
        admin_name: initialData.admin_name || "", // Save current admin name for fallback
        status: initialData.status || "Active",
        is_active: initialData.status === "Active",
      });
    } else if (mode === "add") {
      setFormData({
        name: "",
        email: "",
        password: "",
        role: "",
        admin_guid: "",
        status: "Active",
        is_active: true,
      });
    }

    setErrors({});
  }, [open]); // ✅ ONLY open

  const handleChange = (e) => {
    const { name, value, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "status" ? (checked ? "Active" : "Inactive") : value,
    }));

    // Clear error when user types
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = "Name is required";
    if (!formData.email.trim()) newErrors.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(formData.email))
      newErrors.email = "Email is invalid";

    if (mode === "add" && !formData.password.trim()) {
      newErrors.password = "Password is required";
    }

    if (!formData.role) newErrors.role = "Role is required";

    if (isMainSuperAdmin && !formData.admin_guid) {
      newErrors.admin_guid = "Admin selection is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validate()) {
      const orgGuid = sessionStorage.getItem("organization_guid");
      const payload = {
        ...(initialData?.user_guid ? { user_guid: initialData.user_guid } : {}),
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role_guid: formData.role,
        admin_guid: formData.admin_guid,
        // ✅ Backend expects numeric value
        is_active: formData.status === "Active" ? 1 : 0,
        status: formData.status,
        ...(orgGuid ? { organization_guid: orgGuid } : {}),
      };

      console.log("Sending payload:", payload);

      onSave(payload);
    }
  };

  // Card wrapper for inputs

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: { xs: 0, sm: "16px" },
          width: { xs: "100%", sm: "100%" },
          maxWidth: "840px",
          boxShadow: "0 24px 48px rgba(0,0,0,0.2)",
          overflow: "hidden",
          m: { xs: 0, sm: isMobile ? 1 : 2 },
          maxHeight: "100vh",
          overflowY: "auto",
        },
      }}
    >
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
          bgcolor: "background.paper",
        }}
      >
        <Typography
          variant="h5"
          fontWeight={700}
          sx={{ fontFamily: "Montserrat", color: "#0f172a" }}
        >
          {mode === "add"
            ? "Add New User"
            : mode === "view"
              ? "View User"
              : "Edit User"}
        </Typography>
        <IconButton
          onClick={onClose}
          size="small"
          sx={{ bgcolor: "action.hover" }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent
        dividers
        sx={{
          p: { xs: 1.5, sm: 3, md: 4 },
          bgcolor: "#f8f9fc",
          overflowX: "hidden",
          overflowY: "auto",
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              md: "minmax(0, 1fr) minmax(0, 1fr)",
            },
            gridTemplateRows: { md: "repeat(3, 1fr)" }, // 3 equal rows on desktop
            gap: { xs: 2, sm: 3 },
            mt: 1,
            minWidth: 0,
          }}
        >
          {/* Row 1 Col 1: Full Name */}
          <InputCard label="Full Name" icon={<PersonIcon />}>
            <TextField
              fullWidth
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={!!errors.name}
              helperText={errors.name}
              disabled={mode === "view"}
              variant="outlined"
              sx={{
                "& .MuiInputBase-root": {
                  height: "48px",
                  width: "100%",
                  overflow: "hidden",
                },
                "& input": {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                },
              }}
            />
          </InputCard>

          {/* Row 1 Col 2: Email Address */}
          <InputCard label="Email Address" icon={<EmailIcon />}>
            <TextField
              fullWidth
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              error={!!errors.email}
              helperText={errors.email}
              disabled={mode === "view"}
              variant="outlined"
              sx={{
                "& .MuiInputBase-root": {
                  height: "48px",
                  width: "100%",
                  overflow: "hidden",
                },
                "& input": {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                },
              }}
            />
          </InputCard>

          {/* Row 2 Col 1: Password */}
          <InputCard label="Password" icon={<LockIcon />}>
            <TextField
              fullWidth
              name="password"
              type={showPassword ? "text" : "password"}
              value={formData.password}
              onChange={handleChange}
              error={!!errors.password}
              helperText={errors.password}
              disabled={mode === "edit" || mode === "view"}
              placeholder={
                mode === "edit"
                  ? "(Unchanged)"
                  : mode === "view"
                    ? "(Hidden)"
                    : ""
              }
              variant="outlined"
              sx={{
                "& .MuiInputBase-root": {
                  height: "48px",
                  width: "100%",
                  overflow: "hidden",
                },
                "& input": {
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                },
              }}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={handleTogglePassword} edge="end">
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
          </InputCard>

          {/* Row 2 Col 2: Role */}
          <InputCard label="Role" icon={<RoleIcon />}>
            <FormControl fullWidth error={!!errors.role}>
              <Select
                name="role"
                value={formData.role}
                onChange={handleChange}
                disabled={mode === "view"}
                sx={{
                  height: "48px",
                  overflow: "hidden",
                  "& .MuiOutlinedInput-input": {
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  },
                }}
              >
                {Array.isArray(roles) &&
                  roles.map((role) => (
                    <MenuItem key={role.role_guid} value={role.role_guid}>
                      {role.role_name}
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
          </InputCard>

          {/* Row 3 Col 1: Status */}
          <InputCard label="User Status" icon={<StatusIcon />}>
            <Box sx={{ display: "flex", alignItems: "center", height: "48px" }}>
              <Switch
                checked={formData.status === "Active"}
                onChange={handleChange}
                name="status"
                disabled={mode === "view"}
                color="success"
              />
              <Typography variant="body1" fontWeight={500} sx={{ ml: 1 }}>
                {formData.status}
              </Typography>
            </Box>
          </InputCard>

          {/* Row 3 Col 2: Select Admin (Super Admin Only) */}
          {isMainSuperAdmin ? (
            <InputCard label="Select Admin" icon={<PersonIcon />}>
              <FormControl fullWidth error={!!errors.admin_guid}>
                <Select
                  name="admin_guid"
                  value={formData.admin_guid}
                  onChange={handleChange}
                  disabled={mode === "view"}
                  sx={{
                    height: "48px",
                    overflow: "hidden",
                    "& .MuiOutlinedInput-input": {
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    },
                  }}
                  error={!!errors.admin_guid}
                >
                  {formData.admin_guid &&
                    !admins.find(
                      (a) => a.super_admin_guid === formData.admin_guid,
                    ) && (
                      <MenuItem key="current-admin" value={formData.admin_guid}>
                        {formData.admin_name || "Current Admin"}
                      </MenuItem>
                    )}
                  {admins.map((admin) => (
                    <MenuItem
                      key={admin.super_admin_guid}
                      value={admin.super_admin_guid}
                    >
                      {admin.full_name} ({admin.username})
                    </MenuItem>
                  ))}
                </Select>
                {errors.admin_guid && (
                  <FormHelperText>{errors.admin_guid}</FormHelperText>
                )}
              </FormControl>
            </InputCard>
          ) : (
            <InputCard
              label=""
              icon={<Box />}
              sx={{
                opacity: 0,
                pointerEvents: "none",
                display: { xs: "none", md: "flex" },
              }}
            >
              {/* Empty card to maintain grid alignment */}
            </InputCard>
          )}
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          p: { xs: 2, sm: 3 },
          px: { xs: 2, sm: 4 },
          borderTop: "1px solid",
          borderColor: "divider",
          flexDirection: { xs: "column", sm: "row" },
          gap: 1.5,
        }}
      >
        <Button
          onClick={onClose}
          color="inherit"
          variant="outlined"
          fullWidth={isMobile}
          sx={{
            borderRadius: "8px",
            textTransform: "none",
            px: 3,
            height: 44,
            width: { sm: "auto" },
            borderColor: "divider",
          }}
        >
          {mode === "view" ? "Close" : "Cancel"}
        </Button>
        {mode !== "view" && (
          <Button
            onClick={handleSubmit}
            variant="contained"
            fullWidth={isMobile}
            disableElevation
            sx={{
              borderRadius: "8px",
              px: 4,
              height: 44,
              width: { sm: "auto" },
              bgcolor: theme.palette.primary.main,
              textTransform: "none",
              fontWeight: 600,
              "&:hover": { bgcolor: theme.palette.primary.dark },
            }}
          >
            Save User
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default UserFormModal;
