import React, { useState, useEffect } from "react";
import { Button } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import SummaryCards from "../components/SummaryCards";
import BudgetTable from "../components/BudgetTable";
import BudgetModal from "../components/BudgetModal";
import PageContainer from "../components/PageContainer";
import DataTableCard from "../components/DataTableCard";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext.jsx";
import { useSnackbar } from "../context/SnackbarContext";
import CurrencyRupeeIcon from "@mui/icons-material/CurrencyRupee";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import CancelIcon from "@mui/icons-material/Cancel";
import apiEndpoints from "../apiconfig/index.jsx";

const BudgetPage = () => {
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const { showSnackbar } = useSnackbar();

  const [budgets, setBudgets] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [currentBudget, setCurrentBudget] = useState(null);
  const [loading, setLoading] = useState(true);

  const [summary, setSummary] = useState({
    totalBudget: 0,
    approvedCount: 0,
    pendingCount: 0,
    rejectedCount: 0,
  });

  const token = sessionStorage.getItem("token");

  const fetchBudgets = async () => {
    const orgGuid = sessionStorage.getItem("organization_guid");

    if (!orgGuid) {
      setBudgets([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(`${apiEndpoints.budget}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Organization-Guid": orgGuid,
        },
      });

      if (!res.ok) {
        setBudgets([]);
        showSnackbar("Failed to fetch budgets", "error");
        return;
      }

      const data = await res.json();

      if (data && data.success && Array.isArray(data.data)) {
        setBudgets(data.data);
      } else {
        setBudgets([]);
      }
    } catch (error) {
      console.error("Budget Fetch Error:", error);
      setBudgets([]);
      showSnackbar("Error fetching budgets", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBudgets();

    const handleOrgChange = () => {
      fetchBudgets();
    };

    window.addEventListener("organizationChanged", handleOrgChange);

    return () => {
      window.removeEventListener("organizationChanged", handleOrgChange);
    };
  }, []);

  useEffect(() => {
    const total = budgets.reduce(
      (acc, curr) => acc + Number(curr.final_amount || 0),
      0,
    );

    const approved = budgets.filter((b) => b.status === "Approved").length;
    const pending = budgets.filter((b) => b.status === "Pending").length;
    const rejected = budgets.filter((b) => b.status === "Rejected").length;

    setSummary({
      totalBudget: total,
      approvedCount: approved,
      pendingCount: pending,
      rejectedCount: rejected,
    });
  }, [budgets]);

  const handleAddClick = () => {
    setCurrentBudget(null);
    setModalOpen(true);
  };

  const handleEditClick = (budget) => {
    setCurrentBudget(budget);
    setModalOpen(true);
  };

  const handleSaveBudget = async (budgetData) => {
    const method = budgetData.budget_guid ? "PUT" : "POST";

    try {
      const res = await fetch(`${apiEndpoints.budget}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Organization-Guid": sessionStorage.getItem("organization_guid") || "",
        },
        body: JSON.stringify(budgetData),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        await fetchBudgets();

        showSnackbar(
          `Budget ${budgetData.budget_guid ? "updated" : "created"} successfully`,
          "success",
        );

        return true;
      } else {
        showSnackbar(data?.error || "Failed to save budget", "error");
        return false;
      }
    } catch (error) {
      console.error("Save error:", error);
      showSnackbar("Unable to save budget", "error");
      return false;
    }
  };

  const handleStatusChange = async (budget_guid, newStatus) => {
    const budget = budgets.find((b) => b.budget_guid === budget_guid);
    if (!budget) return;

    const payload = {
      budget_guid: budget.budget_guid,
      lead_guid: budget.lead_guid,
      estimated_amount: budget.estimated_amount,
      discount: budget.discount,
      status: newStatus,
    };

    try {
      const res = await fetch(`${apiEndpoints.budget}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "Organization-Guid": sessionStorage.getItem("organization_guid") || "",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        await fetchBudgets();

        showSnackbar("Budget status updated successfully", "success");

        return true;
      } else {
        showSnackbar(data?.error || "Failed to update status", "error");
        return false;
      }
    } catch (error) {
      console.error("Status update error:", error);
      showSnackbar("Unable to update status", "error");
      return false;
    }
  };

  const summaryItems = [
    {
      title: "Total Budget",
      value: `₹${summary.totalBudget.toLocaleString()}`,
      icon: <CurrencyRupeeIcon sx={{ fontSize: 24 }} />,
      color: theme.palette.primary.main,
    },
    {
      title: "Approved",
      value: summary.approvedCount,
      icon: <CheckCircleIcon sx={{ fontSize: 24 }} />,
      color: theme.palette.success.main,
    },
    {
      title: "Pending",
      value: summary.pendingCount,
      icon: <PendingIcon sx={{ fontSize: 24 }} />,
      color: theme.palette.warning.main,
    },
    {
      title: "Rejected",
      value: summary.rejectedCount,
      icon: <CancelIcon sx={{ fontSize: 24 }} />,
      color: theme.palette.error.main,
    },
  ];

  if (loading) {
    return (
      <LoadingSpinner
        loading={true}
        mode="centered"
        message="Loading budgets..."
      />
    );
  }

  return (
    <PageContainer
      title="Budget Management"
      subtitle="Manage and track budget approvals for client projects."
      action={
        hasPermission("edit_budget") && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleAddClick}
          >
            Add Budget
          </Button>
        )
      }
    >
      <SummaryCards items={summaryItems} showChart={false} />

      <DataTableCard>
        <BudgetTable
          budgets={budgets}
          onEdit={handleEditClick}
          onStatusChange={handleStatusChange}
        />
      </DataTableCard>

      <BudgetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveBudget}
        budget={currentBudget}
      />
    </PageContainer>
  );
};

export default BudgetPage;
