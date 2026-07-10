import React, { createContext, useContext, useState } from "react";
import apiEndpoints from "../apiconfig";

const BASE_URL = apiEndpoints.baseUrl;
const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  // Roles: 'Super Admin', 'Manager', 'Finance', 'Telecaller', 'Admin'
  const [user, setUser] = useState(() => {
    const savedUser = sessionStorage.getItem("crm_user");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const login = async (email, password, loginType = "regular") => {
    try {
      const response = await fetch(apiEndpoints.login, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: email,
          password: password,
          login_type: loginType,
        }),
      });
      const data = await response.json();

      if (data.success && data.token) {
        // Backend returns flat structure: { success, token, role, username, permissions }
        const tokenPayload = JSON.parse(atob(data.token.split(".")[1]));

        const newUser = {
          user_guid: tokenPayload.user_guid,
          organization_guid: tokenPayload.organization_guid,
          admin_guid: tokenPayload.admin_guid,
          name: tokenPayload.username,
          email: email,
          role: tokenPayload.role,
          role_level: tokenPayload.role_level,
          token: data.token,
          permissions: data.permissions || [],
        };
        setUser(newUser);
        sessionStorage.setItem("crm_user", JSON.stringify(newUser));
        sessionStorage.setItem("token", newUser.token);

        // Store organization_guid for strict isolation header
        if (data.organization_guid) {
          sessionStorage.setItem("organization_guid", data.organization_guid);
        }

        return newUser;
      } else {
        throw new Error(data.error || "Login failed");
      }
    } catch (error) {
      console.error("Login error:", error);
      throw error;
    }
  };

  const logout = () => {
    sessionStorage.removeItem("crm_user");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("organization_guid");
    setUser(null);
  };

  const switchRole = (newRole) => {
    // This might be debug only or specific feature
    const updatedUser = { ...user, role: newRole };
    setUser(updatedUser);
    sessionStorage.setItem("crm_user", JSON.stringify(updatedUser));
    sessionStorage.setItem("token", updatedUser.token);
  };

  const hasPermission = (permission) => {
    if (!user) return false;

    // Admins (Role 0 and 1) and "User" role have access to everything
    if (user.role_level === 0 || user.role_level === 1 || user.role === "User")
      return true;

    // Check if permission is a module name (e.g., 'Dashboard', 'Leads')
    const modulePerm = user.permissions?.find(
      (p) => p.module.toLowerCase() === permission.toLowerCase(),
    );
    if (modulePerm) {
      return (
        parseInt(modulePerm.view) === 1 ||
        parseInt(modulePerm.full_access) === 1
      );
    }

    // Specific action checks can be added here if needed
    switch (permission) {
      case "approve_budget":
        return ["Manager", "Finance"].includes(user.role);
      default:
        return false;
    }
  };

  const updateProfile = async (updatedData) => {
    if (!user) return false;

    try {
      const response = await fetch(apiEndpoints.userprofile, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          user_guid: user.user_guid,
          name: updatedData.name,
          email: updatedData.email,
        }),
      });

      const data = await response.json();

      if (data.success) {
        const newUser = { ...user, ...updatedData };

        setUser(newUser);
        sessionStorage.setItem("crm_user", JSON.stringify(newUser));

        return true;
      } else {
        console.error(data.message);
        return false;
      }
    } catch (error) {
      console.error("Profile update failed:", error);
      return false;
    }
  };
  return (
    <AuthContext.Provider
      value={{ user, login, logout, switchRole, hasPermission, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
