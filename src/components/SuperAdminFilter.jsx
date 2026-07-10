import React, { useState, useEffect } from "react";
import { Box, TextField, MenuItem, Paper, Typography, Divider } from "@mui/material";
import {
  AdminPanelSettings as AdminIcon,
  Person as PersonIcon,
  Business as BusinessIcon,
  FilterList as FilterIcon,
  RestartAlt as ResetIcon,
  CheckCircle as ApplyIcon,
} from "@mui/icons-material";
import { Button } from "@mui/material";

/**
 * SuperAdminFilter - A cascading filter component (Admin -> User -> Organization)
 * for Super Admin management pages.
 * 
 * @param {string} apiRoot - The base API URL for lookups (e.g. apiEndpoints.superClients)
 * @param {function} onFilterChange - Callback when filters change (ids)
 */
const SuperAdminFilter = ({ apiRoot, onFilterChange, hideOrganization = false, hideUser = false }) => {
  const token = sessionStorage.getItem("token");
  const authHeaders = { Authorization: `Bearer ${token}` };

  const [myRole, setMyRole] = useState(null);
  const [myGuid, setMyGuid] = useState("");

  const [superAdmins, setSuperAdmins] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [orgs, setOrgs] = useState([]);

  const [selectedAdmin, setSelectedAdmin] = useState("");
  const [selectedUser, setSelectedUser] = useState("");
  const [selectedOrg, setSelectedOrg] = useState("");

  // ── Initial setup ──
  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch(`${apiRoot}?action=my_role`, { headers: authHeaders });
        const data = await res.json();
        if (data.success) {
          setMyRole(data.role);
          setMyGuid(data.super_admin_guid);

          if (data.role === 1) {
            // Level 1 Admin: Admin dropdown is locked/skipped
            setSelectedAdmin(data.super_admin_guid);
            fetchUsers(data.super_admin_guid);
          } else {
            // Level 0 Super Admin: Load all admins
            fetchSuperAdmins();
          }
        }
      } catch (err) { console.error("Filter init failed:", err); }
    };
    init();
  }, []);

  const fetchSuperAdmins = async () => {
    try {
      const res = await fetch(`${apiRoot}?action=super_admins`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) setSuperAdmins(data.data || []);
    } catch (err) { console.error(err); }
  };

  const fetchUsers = async (sa_guid) => {
    setAdmins([]);
    setOrgs([]);
    setSelectedUser("");
    setSelectedOrg("");
    if (!sa_guid) {
        return;
    }
    try {
      const res = await fetch(`${apiRoot}?action=admins&super_admin_guid=${sa_guid}`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) setAdmins(data.data || []);
    } catch (err) { console.error(err); }
  };

  const fetchOrgs = async (user_guid) => {
    setOrgs([]);
    setSelectedOrg("");
    if (!user_guid) {
        return;
    }
    try {
      const res = await fetch(`${apiRoot}?action=orgs&admin_guid=${user_guid}`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) setOrgs(data.data || []);
    } catch (err) { console.error(err); }
  };

  // ── Handlers ──
  const handleAdminChange = (e) => {
    const val = e.target.value;
    setSelectedAdmin(val);
    fetchUsers(val);
  };

  const handleUserChange = (e) => {
    const val = e.target.value;
    setSelectedUser(val);
    fetchOrgs(val);
  };

  const handleOrgChange = (e) => {
    const val = e.target.value;
    setSelectedOrg(val);
  };

  const handleApply = () => {
    onFilterChange({
      admin_guid: selectedAdmin,
      user_guid: selectedUser,
      organization_guid: selectedOrg
    });
  };

  const handleReset = () => {
    setSelectedAdmin("");
    setSelectedUser("");
    setSelectedOrg("");
    setAdmins([]);
    setOrgs([]);
    onFilterChange({ admin_guid: "", user_guid: "", organization_guid: "" });
  };

  return (
    <Paper sx={{ p: 1.5, mb: 2, borderRadius: "12px", border: "1px solid #e2e8f0", backgroundColor: "#fff" }} elevation={0}>
      <Box sx={{ 
        display: "flex", 
        flexDirection: { xs: "column", md: "row" }, 
        alignItems: { xs: "stretch", md: "center" }, 
        gap: 2 
      }}>
        
        {/* Compact Title Icon */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: "fit-content" }}>
          <FilterIcon color="primary" fontSize="small" />
          <Typography variant="body2" fontWeight={700} color="text.secondary" sx={{ display: { xs: "block", lg: "block" }, whiteSpace: "nowrap" }}>
            FILTERS
          </Typography>
        </Box>

        <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", md: "block" } }} />

        {/* Filters and Buttons Row */}
        <Box sx={{ 
          display: "flex", 
          flexWrap: "wrap", 
          alignItems: "center", 
          gap: 2, 
          flexGrow: 1 
        }}>
          
          {/* Admin Dropdown */}
          {myRole === 0 && (
            <Box sx={{ minWidth: 200, flex: 1 }}>
              <TextField 
                select 
                fullWidth 
                size="small" 
                value={selectedAdmin} 
                onChange={handleAdminChange}
                placeholder="Select Admin"
                InputProps={{
                  startAdornment: <AdminIcon fontSize="inherit" sx={{ mr: 1, color: "text.secondary" }} />,
                }}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: "8px" } }}
              >
                <MenuItem value="">All Admins</MenuItem>
                {superAdmins.map(sa => <MenuItem key={sa.super_admin_guid} value={sa.super_admin_guid}>{sa.full_name}</MenuItem>)}
              </TextField>
            </Box>
          )}

          {/* User Dropdown */}
          {!hideUser && (
            <Box sx={{ minWidth: 200, flex: 1 }}>
              <TextField 
                select 
                fullWidth 
                size="small" 
                value={selectedUser} 
                onChange={handleUserChange}
                disabled={myRole === 0 && !selectedAdmin}
                InputProps={{
                  startAdornment: <PersonIcon fontSize="inherit" sx={{ mr: 1, color: "text.secondary" }} />,
                }}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: "8px" } }}
              >
                <MenuItem value="">All Users</MenuItem>
                {admins.map(a => <MenuItem key={a.user_guid} value={a.user_guid}>{a.name}</MenuItem>)}
              </TextField>
            </Box>
          )}

          {/* Organization Dropdown */}
          {!hideOrganization && (
            <Box sx={{ minWidth: 200, flex: 1 }}>
              <TextField 
                select 
                fullWidth 
                size="small" 
                value={selectedOrg} 
                onChange={handleOrgChange}
                disabled={!selectedUser}
                InputProps={{
                  startAdornment: <BusinessIcon fontSize="inherit" sx={{ mr: 1, color: "text.secondary" }} />,
                }}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: "8px" } }}
              >
                <MenuItem value="">All Organizations</MenuItem>
                {orgs.map(o => <MenuItem key={o.organization_guid} value={o.organization_guid}>{o.org_name || o.company_name}</MenuItem>)}
              </TextField>
            </Box>
          )}

          {/* Buttons Group */}
          <Box sx={{ display: "flex", gap: 1, ml: { md: "auto" } }}>
            <Button
              size="small"
              variant="outlined"
              color="secondary"
              onClick={handleReset}
              startIcon={<ResetIcon />}
              sx={{ borderRadius: "8px", textTransform: "none", fontWeight: 600, height: 40 }}
            >
              Reset
            </Button>
            <Button
              size="small"
              variant="contained"
              color="primary"
              onClick={handleApply}
              startIcon={<ApplyIcon />}
              sx={{ borderRadius: "8px", textTransform: "none", fontWeight: 600, height: 40, px: 3, backgroundColor: "#3e2929", "&:hover": { backgroundColor: "#2d1e1e" } }}
            >
              Apply
            </Button>
          </Box>
        </Box>
      </Box>
    </Paper>
  );
};

export default SuperAdminFilter;
