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
  InputAdornment,
  IconButton,
  useTheme,
} from "@mui/material";

import { alpha } from "@mui/material/styles";

import {
  Person as PersonIcon,
  Badge as BadgeIcon,
  Work as WorkIcon,
  Payment as PaymentIcon,
  AccountBalanceWallet as WalletIcon,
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
      p: { xs: 1.5, sm: 2 },
      border: "1px solid",
      borderColor: "divider",
      borderRadius: "12px",
      bgcolor: "background.paper",
      display: "flex",
      flexDirection: "column",
      gap: 1.5,
      minWidth: 0,
      overflow: "hidden",
      "&:hover": {
        borderColor: theme.palette.primary.main,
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

      <Typography variant="caption" fontWeight={600}>
        {label}
      </Typography>
    </Box>

    {children}
  </Box>
);

/* ===============================
   MAIN COMPONENT
================================ */

const AdvanceEntryModal = ({ open, onClose, onSave }) => {
  const theme = useTheme();

  const [employees, setEmployees] = useState([]);

  const [selectedGuid, setSelectedGuid] = useState("");

  const [employee, setEmployee] = useState(null);
  const [errors, setErrors] = useState({
    employee: "",
    advanceAmount: "",
  });
  const [employeeRole, setEmployeeRole] = useState("");

  const [advanceAmount, setAdvanceAmount] = useState("");

  const [balance, setBalance] = useState(0);

  const [advanceTaken, setAdvanceTaken] = useState(0);

  const [totalSalary, setTotalSalary] = useState(0);

  const { showSnackbar } = useSnackbar();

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
          name: emp.name,
        }));

        setEmployees(formatted);
      }
    } catch {
      showSnackbar("Failed to load employees", "error");
    }
  };

  /* ===============================
       FETCH SALARY INFO
    =============================== */

  const fetchSalaryInfo = async (guid) => {
    if (!guid) return;

    try {
      const token = sessionStorage.getItem("token");
      const organizationGuid = sessionStorage.getItem("organization_guid");
      const res = await axios.get(
        `${apiEndpoints.getSalaryStatus}?employee_guid=${guid}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Organization-Guid": organizationGuid,
          },
        },
      );

      if (res.data.status === "success") {
        const salary = res.data.data;

        setTotalSalary(Number(salary.totalSalary) || 0);

        setAdvanceTaken(Number(salary.advanceTaken) || 0);

        setBalance(Number(salary.balance) || 0);

        setEmployeeRole(salary.role || "");
      } else {
        setTotalSalary(0);
        setAdvanceTaken(0);
        setBalance(0);
        setEmployeeRole("");
      }
    } catch (error) {
      console.error(error);

      showSnackbar("Failed to fetch salary info", "error");
    }
  };

  /* ===============================
       RESET
    =============================== */

  const resetForm = () => {
    setSelectedGuid("");

    setEmployee(null);

    setAdvanceAmount("");

    setBalance(0);

    setAdvanceTaken(0);

    setTotalSalary(0);

    setEmployeeRole("");
  };

  /* ===============================
       HANDLE EMPLOYEE SELECT
    =============================== */

  const handleEmployeeChange = (e) => {
    const guid = e.target.value;

    setSelectedGuid(guid);

    const emp = employees.find((x) => x.guid === guid);

    setEmployee(emp);

    fetchSalaryInfo(guid);
  };

  /* ===============================
       SAVE ADVANCE
    =============================== */

  const handleSave = async () => {
    if (!validateForm()) return;
    try {
      const payload = {
        employee_guid: selectedGuid,

        advance_amount: Number(advanceAmount),

        balance_after: Number(newBalance),
      };

      const user = JSON.parse(sessionStorage.getItem("user"));
      const organizationGuid = sessionStorage.getItem("organization_guid");
      let token = sessionStorage.getItem("token");

      const res = await axios.post(apiEndpoints.addAdvanceEntry, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Organization-Guid": organizationGuid,
        },
      });

      if (res.data.status === "success") {
        showSnackbar("Advance saved successfully", "success");

        onSave && onSave();

        onClose();
      } else {
        showSnackbar(res.data.message, "error");
      }
    } catch (error) {
      showSnackbar("Save failed", "error");
    }
  };
  const validateForm = () => {
    const newErrors = {};

    if (!selectedGuid) {
      newErrors.employee = "Please select an employee";
    }

    if (!advanceAmount) {
      newErrors.advanceAmount = "Advance amount is required";
    } else if (Number(advanceAmount) <= 0) {
      newErrors.advanceAmount = "Advance must be greater than 0";
    } else if (Number(advanceAmount) > balance) {
      newErrors.advanceAmount = "Advance exceeds available balance";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };
  const newBalance = balance - (Number(advanceAmount) || 0);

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
          boxShadow: "0 24px 48px rgba(0,0,0,0.2)",
          overflow: "hidden",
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
        <Typography
          variant="h5"
          fontWeight={700}
          sx={{ fontFamily: "Montserrat", color: "#0f172a" }}
        >
          Advance Salary Entry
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
          overflow: "auto",
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
            gap: { xs: 2, sm: 3 },
          }}
        >
          <InputCard
            label="Select Employee"
            icon={<PersonIcon />}
            theme={theme}
          >
            <TextField
              select
              fullWidth
              value={selectedGuid}
              onChange={(e) => {
                handleEmployeeChange(e);
                if (errors.employee) {
                  setErrors((prev) => ({ ...prev, employee: "" }));
                }
              }}
              error={!!errors.employee}
              helperText={errors.employee}
            >
              {employees.map((emp) => (
                <MenuItem key={emp.guid} value={emp.guid}>
                  {emp.name}
                </MenuItem>
              ))}
            </TextField>
          </InputCard>

          <InputCard label="Role" icon={<BadgeIcon />} theme={theme}>
            <TextField
              fullWidth
              value={employeeRole}
              InputProps={{ readOnly: true }}
              placeholder="Employee Role"
            />
          </InputCard>

          <InputCard label="Total Salary" icon={<WorkIcon />} theme={theme}>
            <TextField
              fullWidth
              value={`₹${totalSalary}`}
              InputProps={{ readOnly: true }}
            />
          </InputCard>

          <InputCard label="Advance Taken" icon={<WalletIcon />} theme={theme}>
            <TextField
              fullWidth
              value={`₹${advanceTaken}`}
              InputProps={{ readOnly: true }}
            />
          </InputCard>

          <InputCard label="Balance" icon={<WalletIcon />} theme={theme}>
            <TextField
              fullWidth
              value={`₹${balance}`}
              InputProps={{ readOnly: true }}
            />
          </InputCard>

          <InputCard label="Enter Advance" icon={<PaymentIcon />} theme={theme}>
            <TextField
              fullWidth
              type="number"
              value={advanceAmount}
              inputProps={{ min: 0 }}
              onChange={(e) => {
                const value = e.target.value;

                if (Number(value) >= 0) {
                  setAdvanceAmount(value);
                }

                if (errors.advanceAmount) {
                  setErrors((prev) => ({ ...prev, advanceAmount: "" }));
                }
              }}
              error={!!errors.advanceAmount}
              helperText={errors.advanceAmount}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">₹</InputAdornment>
                ),
              }}
            />
          </InputCard>
        </Box>

        <Box
          sx={{
            mt: 3,
            p: 2,
            bgcolor: "#3e2929",
            color: "white",
            borderRadius: 2,
          }}
        >
          New Balance : ₹{Math.max(newBalance, 0)}{" "}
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
          variant="contained"
          onClick={handleSave}
          disableElevation
          sx={{
            borderRadius: "8px",
            px: 4,
            height: 44,
            textTransform: "none",
            fontWeight: 600,
          }}
        >
          Save Advance
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AdvanceEntryModal;
