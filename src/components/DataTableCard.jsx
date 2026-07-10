import React from "react";
import { Paper, Box } from "@mui/material";

const DataTableCard = ({ children }) => {
  return (
    <Paper
      elevation={0}
      sx={{
        width: "100%",
        overflow: "hidden",
        borderRadius: { xs: "16px", md: "24px" },
        boxShadow: "0 6px 24px rgba(0,0,0,0.06)",
        border: "1px solid rgba(241, 245, 249, 0.5)",
        p: { xs: 1.5, sm: 2, md: 3 },
        boxSizing: "border-box",
        bgcolor: "#fff",
      }}
    >
      <Box
        sx={{
          width: "100%",
          overflowX: "auto",
          borderRadius: { xs: "12px", md: "16px" },
          overflow: "hidden",
          border: "1px solid #f1f5f9",
          "& .MuiTable-root": {
            borderCollapse: "separate",
            borderSpacing: 0,
          },
          "& .MuiTableHead-root .MuiTableRow-root": {
            bgcolor: "#f8fafc",
          },
          "& .MuiTableCell-root": {
            borderColor: "#f1f5f9",
          },
        }}
      >
        {children}
      </Box>
    </Paper>
  );
};

export default DataTableCard;
