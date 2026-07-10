import React, { useState } from "react";
import {
  Dialog,
  Typography,
  Box,
  Chip,
  Avatar,
  IconButton,
  Button,
  Divider,
  useMediaQuery,
  useTheme,
  CircularProgress,
} from "@mui/material";
import {
  Close as CloseIcon,
  Description as FileIcon,
  Edit as EditIcon,
} from "@mui/icons-material";
import apiEndpoints from "../apiconfig";

// 🔥 MANUAL TOKEN
const token = sessionStorage.getItem("token");

const API_URL = `${apiEndpoints.clients}`;

const ClientDetailsModal = ({ open, onClose, client, onEdit }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async (fileUrl, fileName) => {
    try {
      setDownloading(true);

      // Extract filename from path
      const actualFileName = fileUrl.split("/").pop();

      const response = await fetch(
        `${API_URL}?action=download&file=${actualFileName}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error("Download failed");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", fileName);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download error:", error);
      alert("Failed to download file");
    } finally {
      setDownloading(false);
    }
  };

  if (!client) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: "16px",
          boxShadow: "0 24px 48px rgba(0,0,0,0.2)",
          overflow: "hidden",
          maxHeight: { xs: "90vh", sm: "85vh" }, // important
        },
      }}
    >
      {/* HEADER */}
      <Box
        sx={{
          background: "linear-gradient(135deg,#7D5A50 0%,#5D4037 100%)",
          color: "white",
          p: 4,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          position: "relative",
        }}
      >
        {/* Action buttons */}
        <Box
          sx={{
            position: "absolute",
            top: 16,
            right: 16,
            display: "flex",
            gap: 1,
          }}
        >
          {onEdit && (
            <IconButton
              onClick={onEdit}
              sx={{
                bgcolor: "rgba(255,255,255,0.2)",
                color: "white",
              }}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          )}

          <IconButton
            onClick={onClose}
            sx={{
              bgcolor: "rgba(255,255,255,0.2)",
              color: "white",
            }}
          >
            <CloseIcon />
          </IconButton>
        </Box>

        <Avatar
          sx={{
            width: 70,
            height: 70,
            bgcolor: "white",
            color: "#7D5A50",
            fontSize: "2rem",
            fontWeight: 800,
            mb: 2,
          }}
        >
          {client.client_name?.charAt(0)}
        </Avatar>

        <Typography
          variant="h5"
          fontWeight={700}
          sx={{ fontFamily: "Montserrat" }}
        >
          {client.client_name}
        </Typography>

        <Typography variant="body2" sx={{ opacity: 0.9 }}>
          {client.company_name}
        </Typography>

        <Chip
          label={client.status || "Active"}
          sx={{
            mt: 2,
            bgcolor: "rgba(255,255,255,0.2)",
            color: "white",
            fontWeight: 600,
          }}
        />
      </Box>

      {/* DETAILS */}
      <Box
        sx={{
          p: 4,
          bgcolor: "#f8f9fc",
          overflowY: "auto",
          maxHeight: "60vh",

          /* Hide scrollbar */
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": {
            display: "none",
          },
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 2,
          }}
        >
          {/* EMAIL */}
          <Box
            sx={{
              p: 2.5,
              borderRadius: "12px",
              bgcolor: "white",
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <Typography variant="caption" color="text.secondary">
              EMAIL
            </Typography>
            <Typography fontWeight={700}>{client.email}</Typography>
          </Box>

          {/* PHONE */}
          <Box
            sx={{
              p: 2.5,
              borderRadius: "12px",
              bgcolor: "white",
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <Typography variant="caption" color="text.secondary">
              PHONE
            </Typography>
            <Typography fontWeight={700}>{client.phone}</Typography>
          </Box>

          {/* START DATE */}
          <Box
            sx={{
              p: 2.5,
              borderRadius: "12px",
              bgcolor: "white",
              border: "1px solid",
              borderColor: "divider",
              gridColumn: "1 / -1",
            }}
          >
            <Typography variant="caption" color="text.secondary">
              START DATE
            </Typography>
            <Typography fontWeight={700}>{client.start_date}</Typography>
          </Box>
        </Box>

        {/* DOCUMENT */}
        <Box sx={{ mt: 3 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontWeight: 600 }}
          >
            CONTRACT DOCUMENT
          </Typography>

          <Box
            sx={{
              mt: 1.5,
              p: 2,
              borderRadius: "12px",
              bgcolor: "white",
              border: "1px solid",
              borderColor: "divider",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                minWidth: 0,
              }}
            >
              <Box
                sx={{
                  width: 42,
                  height: 42,
                  borderRadius: 2,
                  bgcolor: "#FEE2E2",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <FileIcon sx={{ color: "#DC2626" }} />
              </Box>

              <Typography
                fontWeight={600}
                sx={{
                  maxWidth: { xs: 120, sm: 220 },
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {client.contract_file
                  ? client.contract_file.split("/").pop()
                  : "No file attached"}
              </Typography>
            </Box>

            {client.contract_file && (
              <Button
                variant="outlined"
                onClick={() =>
                  handleDownload(
                    client.contract_file,
                    client.contract_file.split("/").pop(),
                  )
                }
                disabled={downloading}
                startIcon={downloading ? <CircularProgress size={18} /> : null}
                sx={{
                  borderRadius: "8px",
                  textTransform: "none",
                }}
              >
                {downloading ? "Downloading..." : "Download"}
              </Button>
            )}
          </Box>
        </Box>
      </Box>

      {/* FOOTER */}
      <Box
        sx={{
          p: 3,
          borderTop: "1px solid",
          borderColor: "divider",
        }}
      >
        <Button
          fullWidth
          variant="contained"
          onClick={onClose}
          sx={{
            borderRadius: "8px",
            py: 1.2,
            fontWeight: 600,
          }}
        >
          Close Profile
        </Button>
      </Box>
    </Dialog>
  );
};

export default ClientDetailsModal;
