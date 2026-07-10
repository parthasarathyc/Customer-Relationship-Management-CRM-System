import React, { useState, useEffect } from "react";
import axios from "axios";

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
  Typography,
  Box,
  IconButton,
  InputAdornment,
  useTheme,
} from "@mui/material";

import { alpha } from "@mui/material/styles";

import {
  Person as PersonIcon,
  Badge as BadgeIcon,
  CurrencyRupee as MoneyIcon,
  CurrencyRupee as DeductionIcon,
  CurrencyRupee as AllowanceIcon,
  Close as CloseIcon,
} from "@mui/icons-material";

import { useSnackbar } from "../context/SnackbarContext";
import apiEndpoints from "../apiconfig";

/* ===============================
   INPUT CARD
================================ */

const InputCard = ({ label, icon, children, theme }) => (
  <Box
    sx={{
      display: "flex",
      flexDirection: "column",
      gap: 1.5,
      p: { xs: 1.5, sm: 2 },
      border: "1px solid",
      borderColor: "divider",
      borderRadius: "12px",
      bgcolor: "background.paper",
      boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
      transition: "all .2s",
      minWidth: 0,
      overflow: "hidden",
      "&:hover": {
        borderColor: theme.palette.primary.main,
        boxShadow: "0 4px 12px rgba(61,82,160,0.08)",
      },
    }}
  >
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Box
        sx={{
          bgcolor: alpha(theme.palette.primary.main, 0.1),
          color: theme.palette.primary.main,
          p: 0.5,
          borderRadius: "6px",
        }}
      >
        {icon}
      </Box>

      <Typography
        variant="caption"
        fontWeight={600}
        color="text.secondary"
        sx={{ textTransform: "uppercase" }}
      >
        {label}
      </Typography>
    </Box>

    {children}
  </Box>
);

/* ===============================
   MAIN MODAL
================================ */

const AddSalaryDetailsModal = ({ open, onClose, onSave }) => {
  const theme = useTheme();
  const { showSnackbar } = useSnackbar();

  const [employees, setEmployees] = useState([]);
  const [selectedEmployeeGuid, setSelectedEmployeeGuid] = useState("");
  const [employeeDetails, setEmployeeDetails] = useState(null);

  const [basicSalary, setBasicSalary] = useState("");
  const [allowances, setAllowances] = useState("");
  const [deductions, setDeductions] = useState("");

  const [netSalary, setNetSalary] = useState(0);

  const [errors, setErrors] = useState({});

  /* ===============================
     FETCH EMPLOYEES
  =============================== */

  useEffect(() => {
    if (open) {
      fetchEmployees();
      resetForm();
    }
  }, [open]);

  const fetchEmployees = async () => {
    try {
      const token = sessionStorage.getItem("token");
      const organizationGuid = sessionStorage.getItem("organization_guid");

      const res = await axios.get(apiEndpoints.usersdropdown, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Organization-Guid": organizationGuid,
        },
      });

      if (res.data.success) {
        const formatted = res.data.data.map((emp) => ({
          guid: emp.user_guid,
          employee_name: emp.name,
          role: emp.role,
        }));

        setEmployees(formatted);
      }
    } catch (error) {
      showSnackbar("Failed to load employees", "error");
    }
  };

  /* ===============================
     RESET FORM
  =============================== */

  const resetForm = () => {
    setSelectedEmployeeGuid("");
    setEmployeeDetails(null);
    setBasicSalary("");
    setAllowances("");
    setDeductions("");
    setNetSalary(0);
    setErrors({});
  };

  /* ===============================
     SALARY CALCULATION
  =============================== */

  useEffect(() => {
    const basic = Number(basicSalary) || 0;
    const allow = Number(allowances) || 0;
    const deduct = Number(deductions) || 0;

    setNetSalary(Math.max(basic + allow - deduct, 0));
  }, [basicSalary, allowances, deductions]);

  /* ===============================
     EMPLOYEE SELECT
  =============================== */

  const handleEmployeeChange = (e) => {
    const guid = e.target.value;

    setSelectedEmployeeGuid(guid);

    const emp = employees.find((x) => x.guid === guid);

    setEmployeeDetails(emp || null);

    if (errors.employee) {
      setErrors((prev) => ({ ...prev, employee: "" }));
    }
  };

  /* ===============================
     VALIDATION
  =============================== */

  const validateForm = () => {
    const newErrors = {};

    if (!selectedEmployeeGuid) {
      newErrors.employee = "Employee is required";
    }

    if (!basicSalary) {
      newErrors.basicSalary = "Basic salary is required";
    } else if (Number(basicSalary) <= 0) {
      newErrors.basicSalary = "Basic salary must be greater than 0";
    }

    if (allowances && Number(allowances) < 0) {
      newErrors.allowances = "Allowances cannot be negative";
    }

    if (deductions && Number(deductions) < 0) {
      newErrors.deductions = "Deductions cannot be negative";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  /* ===============================
     SAVE SALARY
  =============================== */

  const handleSave = async () => {
    if (!validateForm()) return;

    try {
      const payload = {
        employee_guid: selectedEmployeeGuid,
        employee_name: employeeDetails.employee_name,
        basic_salary: Number(basicSalary),
        allowances: Number(allowances),
        deductions: Number(deductions),
        net_salary: netSalary,
      };

      const token = sessionStorage.getItem("token");
      const organizationGuid = sessionStorage.getItem("organization_guid");

      const response = await axios.post(
        apiEndpoints.addSalaryDetails,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Organization-Guid": organizationGuid,
          },
        },
      );

      if (response.data.status === "success") {
        showSnackbar("Salary added successfully", "success");
        onSave && onSave();
        onClose();
      } else {
        showSnackbar(response.data.message, "error");
      }
    } catch (error) {
      showSnackbar("Save failed", "error");
    }
  };

  /* ===============================
     UI
  =============================== */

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
          px: { xs: 2, sm: 4 },
          py: 2.5,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Typography variant="h5" fontWeight={700}>
          Add Salary Details
        </Typography>

        <IconButton onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent
        dividers
        sx={{
          p: { xs: 1.5, sm: 3, md: 4 },
          bgcolor: "#f8f9fc",
          overflow: "auto",
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "1fr 1fr",
              md: "1fr 1fr 1fr",
            },
            gap: { xs: 2, sm: 3 },
          }}
        >
          <InputCard label="Employee" icon={<PersonIcon />} theme={theme}>
            <TextField
              select
              fullWidth
              value={selectedEmployeeGuid}
              onChange={handleEmployeeChange}
              error={!!errors.employee}
              helperText={errors.employee}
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
              {employees.map((emp) => (
                <MenuItem key={emp.guid} value={emp.guid}>
                  {emp.employee_name}
                </MenuItem>
              ))}
            </TextField>
          </InputCard>

          <InputCard label="Role" icon={<BadgeIcon />} theme={theme}>
            <TextField
              fullWidth
              value={employeeDetails?.role || ""}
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
              InputProps={{ readOnly: true }}
            />
          </InputCard>

          <InputCard label="Basic Salary" icon={<MoneyIcon />} theme={theme}>
            <TextField
              fullWidth
              type="number"
              value={basicSalary}
              onChange={(e) => {
                setBasicSalary(e.target.value);
                setErrors((p) => ({ ...p, basicSalary: "" }));
              }}
              error={!!errors.basicSalary}
              helperText={errors.basicSalary}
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

          <InputCard label="Allowances" icon={<AllowanceIcon />} theme={theme}>
            <TextField
              fullWidth
              type="number"
              value={allowances}
              onChange={(e) => {
                setAllowances(e.target.value);
                setErrors((p) => ({ ...p, allowances: "" }));
              }}
              error={!!errors.allowances}
              helperText={errors.allowances}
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

          <InputCard label="Deductions" icon={<DeductionIcon />} theme={theme}>
            <TextField
              fullWidth
              type="number"
              value={deductions}
              onChange={(e) => {
                setDeductions(e.target.value);
                setErrors((p) => ({ ...p, deductions: "" }));
              }}
              error={!!errors.deductions}
              helperText={errors.deductions}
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

          <Box
            sx={{
              bgcolor: "#3e2929",
              color: "white",
              borderRadius: 3,
              p: 3,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: "50px",
              fontWeight: 700,
              fontSize: 18,
            }}
          >
            Net Salary : ₹{netSalary}
          </Box>
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          p: { xs: 2, sm: 3 },
          px: { xs: 2, sm: 4 },
          gap: 1.5,
          flexDirection: { xs: "column", sm: "row" },
        }}
      >
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>

        <Button variant="contained" onClick={handleSave}>
          Save Salary
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddSalaryDetailsModal;
