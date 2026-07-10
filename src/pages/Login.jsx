import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  TextField,
  Button,
  IconButton,
  InputAdornment,
  Checkbox,
  FormControlLabel,
  Paper,
  useTheme,
  Fade,
} from "@mui/material";

import { alpha } from "@mui/material/styles";

import {
  Visibility,
  VisibilityOff,
  Layers as LogoIcon,
} from "@mui/icons-material";

import { useAuth } from "../context/AuthContext";
import { useSnackbar } from "../context/SnackbarContext";
import LoadingSpinner from "../components/LoadingSpinner";

const Login = () => {
  const { user, login } = useAuth();
  const { showSnackbar } = useSnackbar();

  const theme = useTheme();
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [keepSignedIn, setKeepSignedIn] = useState(false);

  const [isLoading, setIsLoading] = useState(false);

  const [errors, setErrors] = useState({
    username: "",
    password: "",
  });

  /* ---------------------------
     VALIDATION
  ----------------------------*/

  const validateForm = () => {
    let valid = true;

    const newErrors = {
      username: "",
      password: "",
    };

    if (!username.trim()) {
      newErrors.username = "Username is required";
      valid = false;
    }

    if (!password.trim()) {
      newErrors.password = "Password is required";
      valid = false;
    }

    setErrors(newErrors);

    return valid;
  };

  /* ---------------------------
     INPUT CHANGE
  ----------------------------*/

  const handleInputChange = (setter, field) => (e) => {
    setter(e.target.value);

    if (errors[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: "",
      }));
    }
  };

  /* ---------------------------
     LOGIN
  ----------------------------*/

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsLoading(true);

    try {
      const loggedUser = await login(username, password, "regular");

      showSnackbar("Login successful", "success");

      if (loggedUser.role_level === 0 || loggedUser.role_level === 1) {
        navigate("/super/dashboard");
      } else {
        navigate("/dashboard");
      }
    } catch (error) {
      console.error(error);

      const msg =
        error?.response?.data?.error ||
        error?.message ||
        "Invalid username or password";

      showSnackbar(msg, "error");
    } finally {
      setIsLoading(false);
    }
  };

  /* ---------------------------
     UI
  ----------------------------*/

  return (
    <Box
      sx={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: { xs: "flex-start", md: "center" },
        justifyContent: "center",
        p: { xs: 2, sm: 3 },
        bgcolor: "background.default",
      }}
    >
      <LoadingSpinner
        loading={isLoading}
        mode="overlay"
        message="Signing you in..."
      />

      <Fade in timeout={800}>
        <Paper
          elevation={0}
          sx={{
            display: "flex",
            width: "100%",
            maxWidth: 1024,
            minHeight: 640,
            borderRadius: "24px",
            overflow: "hidden",
            boxShadow:
              "0 40px 80px -20px rgba(0,0,0,0.1),0 0 0 1px rgba(0,0,0,0.05)",
            flexDirection: { xs: "column", md: "row" },
          }}
        >
          {/* LEFT PANEL */}

          <Box
            sx={{
              display: { xs: "none", md: "flex" },
              flex: 1.2,
              position: "relative",
              color: "#462b2b",
              p: 8,
              flexDirection: "column",
              background: "#E6D8C9",
            }}
          >
            <Box
              sx={{
                position: "absolute",
                top: -100,
                right: -100,
                width: 300,
                height: 300,
                borderRadius: "50%",
                background: alpha("#462b2b", 0.06),
                filter: "blur(50px)",
              }}
            />

            <Box
              sx={{
                position: "absolute",
                bottom: -50,
                left: -50,
                width: 200,
                height: 200,
                borderRadius: "50%",
                background: alpha("#462b2b", 0.06),
                filter: "blur(40px)",
              }}
            />

            <Box sx={{ zIndex: 2 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 2,
                  mb: 6,
                }}
              >
                <Box
                  sx={{
                    p: 1.2,
                    bgcolor: "rgba(70,43,43,0.15)",
                    borderRadius: "12px",
                    display: "flex",
                  }}
                >
                  <LogoIcon sx={{ fontSize: 24, color: "#462b2b" }} />
                </Box>

                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  CRM Follow-up
                </Typography>
              </Box>

              <Typography
                variant="h3"
                sx={{
                  fontWeight: 800,
                  lineHeight: 1.1,
                  mb: 3,
                }}
              >
                Client Success
                <br />
                Through Precision
              </Typography>

              <Typography sx={{ opacity: 0.85 }}>
                Manage leads, track follow-ups, and grow your client
                relationships with a powerful CRM platform.
              </Typography>
            </Box>
          </Box>

          {/* RIGHT PANEL */}

          <Box
            sx={{
              flex: 1,
              p: { xs: 4, md: 7 },
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              bgcolor: "background.paper",
            }}
          >
            <Box sx={{ width: "100%", maxWidth: 380 }}>
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 800,
                  mb: 1,
                }}
              >
                Welcome Back
              </Typography>

              <Typography sx={{ color: "text.secondary", mb: 5 }}>
                Sign in to access your dashboard.
              </Typography>

              <Box component="form" onSubmit={handleLogin} noValidate>
                {/* USERNAME */}

                <TextField
                  fullWidth
                  label="Email or Username"
                  value={username}
                  onChange={handleInputChange(setUsername, "username")}
                  error={!!errors.username}
                  helperText={errors.username}
                  disabled={isLoading}
                  sx={{ mb: 3 }}
                />

                {/* PASSWORD */}

                <TextField
                  fullWidth
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={handleInputChange(setPassword, "password")}
                  error={!!errors.password}
                  helperText={errors.password}
                  disabled={isLoading}
                  sx={{ mb: 3 }}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />

                <FormControlLabel
                  control={
                    <Checkbox
                      checked={keepSignedIn}
                      onChange={(e) => setKeepSignedIn(e.target.checked)}
                    />
                  }
                  label="Remember device"
                  sx={{ mb: 3 }}
                />

                <Button
                  fullWidth
                  type="submit"
                  variant="contained"
                  disabled={isLoading}
                  sx={{
                    py: 1.5,
                    borderRadius: "12px",
                    fontWeight: 600,
                    textTransform: "none",
                  }}
                >
                  {isLoading ? "Signing in..." : "Sign In"}
                </Button>
              </Box>
            </Box>
          </Box>
        </Paper>
      </Fade>
    </Box>
  );
};

export default Login;
