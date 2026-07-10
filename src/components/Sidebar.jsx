import React, { useState } from "react";
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Box,
  Typography,
  Collapse,
} from "@mui/material";

import DashboardIcon from "@mui/icons-material/Dashboard";
import PeopleIcon from "@mui/icons-material/People";
import AssignmentIcon from "@mui/icons-material/Assignment";
import CurrencyRupeeIcon from "@mui/icons-material/CurrencyRupee";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import BusinessIcon from "@mui/icons-material/Business";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import GroupsIcon from "@mui/icons-material/Groups";
import BadgeIcon from "@mui/icons-material/Badge";
import GroupAddIcon from "@mui/icons-material/GroupAdd";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";

import { useAuth } from "../context/AuthContext";
import { Link, useLocation } from "react-router-dom";

const superAdminMenu = [
  {
    text: "Super Dashboard",
    icon: <DashboardIcon />,
    path: "/super/dashboard",
    roles: ["Super Admin", "Admin"],
  },
  {
    text: "Reports",
    icon: <AssignmentIcon />,
    path: "/super/reports",
    roles: ["Super Admin", "Admin"],
  },
  {
    text: "Admins Management",
    icon: <AdminPanelSettingsIcon />,
    path: "/super/admins",
    roles: ["Super Admin"],
  },
  {
    text: "Users Management",
    icon: <PeopleIcon />,
    path: "/super/users",
    roles: ["Super Admin", "Admin"],
  },
  {
    text: "Organizations Management",
    icon: <BusinessIcon />,
    path: "/super/organizations",
    roles: ["Super Admin", "Admin"],
  },
  {
    text: "Leads Management",
    icon: <GroupAddIcon />,
    path: "/super/leads",
    roles: ["Super Admin", "Admin"],
  },
  {
    text: "Clients Management",
    icon: <GroupsIcon />,
    path: "/super/clients",
    roles: ["Super Admin", "Admin"],
  },
  {
    text: "Followups Management",
    icon: <AssignmentIcon />,
    path: "/super/followups",
    roles: ["Super Admin", "Admin"],
  },
  {
    text: "Employees Management",
    icon: <BadgeIcon />,
    path: "/super/employees",
    roles: ["Super Admin", "Admin"],
  },
  {
    text: "Budgets Management",
    icon: <AccountBalanceWalletIcon />,
    path: "/super/budgets",
    roles: ["Super Admin", "Admin"],
  },
];

const menuItems = [
  {
    text: "Dashboard",
    icon: <DashboardIcon />,
    path: "/dashboard",
    module: "Dashboard",
  },
  { text: "Leads", icon: <PeopleIcon />, path: "/leads", module: "Leads" },
  {
    text: "Followups",
    icon: <AssignmentIcon />,
    path: "/followups",
    module: "Followups",
  },
  {
    text: "Budgets",
    icon: <AccountBalanceWalletIcon />,
    path: "/budgets",
    module: "Budgets",
  },
  {
    text: "Clients",
    icon: <GroupsIcon />,
    path: "/clients",
    module: "Clients",
  },
  {
    text: "Organization",
    icon: <BusinessIcon />,
    path: "/organization",
    module: "Organization",
  },
  {
    text: "Attendance",
    icon: <AssignmentIcon />,
    path: "/attendance",
    module: "Attendance",
  },
  {
    text: "Payroll",
    icon: <CurrencyRupeeIcon />,
    path: "/payroll",
    module: "Payroll",
  },
  {
    text: "Reports",
    icon: <AssignmentIcon />,
    path: "/reports",
    module: "Reports",
  },
  {
    text: "Roles & Permissions",
    icon: <AdminPanelSettingsIcon />,
    module: "Roles", // parent module
    children: [
      { text: "Users", path: "/users", module: "Users" },
      { text: "Roles", path: "/roles", module: "Roles" },
    ],
  },
];

const Sidebar = ({ drawerWidth, isOpen, handleDrawerToggle }) => {
  const location = useLocation();
  const [rolesOpen, setRolesOpen] = useState(false);
  const { user } = useAuth();
  const isSuperAdmin = user?.role_level === 0 || user?.role_level === 1;
  const hasAccess = (moduleName) => {
    if (!user) return false;

    // Super Admin and Admin always have full access, as does the "User" role for CRM
    if (user.role_level === 0 || user.role_level === 1 || user.role === "User")
      return true;

    if (!user.permissions) return false;

    const permission = user.permissions.find(
      (p) => p.module.toLowerCase() === moduleName.toLowerCase(),
    );

    if (!permission) return false;

    return permission.view === 1 || permission.full_access === 1;
  };

  const drawerContent = (
    <Box sx={{ p: 2 }}>
      <Box
        sx={{
          height: 64,
          display: "flex",
          alignItems: "center",
          px: 2,
          mb: 2,
        }}
      >
        <Box
          sx={{
            width: 32,
            height: 32,
            borderRadius: "8px",
            bgcolor: "#3e2929",
            mr: 1.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "common.white",
            fontWeight: 800,
            fontSize: "1.2rem",
            boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
          }}
        >
          C
        </Box>

        <Typography
          sx={{
            fontWeight: 700,
            fontSize: "1rem",
            letterSpacing: "-0.5px",
          }}
        >
          CRM SYSTEM
        </Typography>
      </Box>

      <List>
        {(isSuperAdmin ? superAdminMenu : menuItems).map((item) => {
          // Check role restrictions
          if (item.roles && !item.roles.includes(user?.role)) return null;
          // If parent has children
          if (item.children) {
            const visibleChildren = item.children.filter((child) =>
              hasAccess(child.module),
            );

            if (visibleChildren.length === 0) return null;

            return (
              <React.Fragment key={item.text || item.path}>
                {/* Parent Title */}
                <ListItem disablePadding sx={{ mb: 0 }}>
                  <ListItemButton
                    onClick={() => setRolesOpen(!rolesOpen)}
                    sx={{
                      borderRadius: 2,
                      "&:hover": {
                        backgroundColor: "#3e29294c",
                      },
                    }}
                  >
                    <ListItemIcon sx={{ color: "#3e2929" }}>
                      {item.icon}
                    </ListItemIcon>
                    <ListItemText
                      primary={item.text}
                      primaryTypographyProps={{
                        fontSize: 13.5,
                        fontWeight: 500,
                      }}
                    />
                    {rolesOpen ? <ExpandLess /> : <ExpandMore />}
                  </ListItemButton>
                </ListItem>

                {/* Children */}
                <Collapse in={rolesOpen} timeout="auto" unmountOnExit>
                  {visibleChildren.map((child) => {
                    const isActive = location.pathname.startsWith(child.path);

                    return (
                      <ListItem key={child.path} disablePadding sx={{ mb: 0 }}>
                        <ListItemButton
                          component={Link}
                          to={child.path}
                          onClick={handleDrawerToggle}
                          sx={{
                            borderRadius: 2,
                            pl: 4,
                            backgroundColor: isActive
                              ? "rgba(62,41,41,0.12)"
                              : "transparent",
                            "&:hover": {
                              backgroundColor: "#3e29294c",
                            },
                          }}
                        >
                          <ListItemText
                            primary={child.text}
                            primaryTypographyProps={{
                              fontSize: 13.5,
                              fontWeight: isActive ? 600 : 500,
                            }}
                          />
                        </ListItemButton>
                      </ListItem>
                    );
                  })}
                </Collapse>
              </React.Fragment>
            );
          }

          // Normal menu item
          if (!hasAccess(item.module)) return null;

          const isActive = location.pathname.startsWith(item.path);

          return (
            <ListItem key={item.path} disablePadding sx={{ mb: 0 }}>
              <ListItemButton
                component={Link}
                to={item.path}
                onClick={handleDrawerToggle}
                sx={{
                  borderRadius: 2,
                  backgroundColor: isActive
                    ? "rgba(62,41,41,0.12)"
                    : "transparent",
                  "&:hover": {
                    backgroundColor: "#3e29294c",
                  },
                }}
              >
                <ListItemIcon sx={{ color: "#3e2929" }}>
                  {item.icon}
                </ListItemIcon>

                <ListItemText
                  primary={item.text}
                  primaryTypographyProps={{
                    fontSize: 13.5,
                    fontWeight: isActive ? 600 : 500,
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Box>
  );

  return (
    <>
      {/* ✅ Mobile */}
      <Drawer
        variant="temporary"
        open={isOpen}
        onClose={handleDrawerToggle}
        sx={{
          display: { xs: "block", md: "none" },
          "& .MuiDrawer-paper": {
            width: "78vw",
            maxWidth: 320,
            background: "#F7F3EF",
          },
        }}
      >
        {drawerContent}
      </Drawer>

      {/* ✅ Desktop */}
      <Drawer
        variant="permanent"
        open
        sx={{
          display: { xs: "none", md: "block" },
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            background: "#E6D8C9",
            borderRight: "none",
          },
        }}
      >
        {drawerContent}
      </Drawer>
    </>
  );
};

export default Sidebar;
