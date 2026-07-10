import React from "react";
import { Card, CardContent, Typography, Box, useTheme } from "@mui/material";

const SummaryCards = ({ items, showChart = false }) => {
  const theme = useTheme();
  const gridTemplateColumns =
    items.length >= 4
      ? {
          xs: "1fr",
          sm: "repeat(2, minmax(0, 1fr))",
          lg: "repeat(4, minmax(0, 1fr))",
        }
      : items.length === 3
        ? {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            md: "repeat(3, minmax(0, 1fr))",
          }
        : items.length === 2
          ? { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }
          : { xs: "1fr" };

  return (
    <Box
      sx={{
        mb: 4,
        width: "100%",
        display: "grid",
        gridTemplateColumns,
        gap: { xs: 2, md: 2 },
      }}
    >
      {items.map((item, index) => {
        const displayValue =
          typeof item.value === "string"
            ? item.value.replace(/\$/g, "\u20B9")
            : item.value;

        return (
          <Card
            key={index}
            elevation={0}
            sx={{
              width: "100%",
              height: "100%",
              minHeight: { xs: 116, sm: 124 },
              borderRadius: "16px",
              backgroundColor: "background.paper",
              boxShadow: theme.shadows[1],
              transition: "all 0.3s ease",
              border: "1px solid",
              borderColor: "divider",
              // "&:hover": {
              //   transform: "translateY(-4px)",
              //   boxShadow: theme.shadows[4],
              // },
            }}
          >
            <CardContent
              sx={{
                width: "100%",
                p: { xs: "16px !important", sm: "24px !important" },
                display: "flex",
                alignItems: "center",
              }}
            >
              <Box
                sx={{
                  width: { xs: 48, sm: 56 },
                  height: { xs: 48, sm: 56 },
                  borderRadius: "16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: item.bgColor || `${item.color}15`,
                  color: item.color,
                  mr: { xs: 1.5, sm: 2.5 },
                  flexShrink: 0,
                }}
              >
                {item.icon}
              </Box>

              <Box sx={{ overflow: "hidden", minWidth: 0, flex: 1 }}>
                <Typography
                  variant="body2"
                  sx={{
                    color: "#5f7593",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                  }}
                >
                  {item.title}
                </Typography>

                <Typography
                  variant="h4"
                  title={displayValue}
                  sx={{
                    fontWeight: 700,
                    color: "text.primary",
                    fontSize: { xs: "1.9rem", sm: "1.75rem" },
                    lineHeight: 1.2,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    width: "100%",
                  }}
                >
                  {displayValue}
                </Typography>
              </Box>
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
};

export default SummaryCards;
