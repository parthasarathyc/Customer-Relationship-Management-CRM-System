import React from "react";
import { Box, Typography, Fade } from "@mui/material";

const PageContainer = ({
  title,
  subtitle,
  action,
  children,
  compact = false,
  alignRight = false,
  fullWidth = false,
}) => {
  const padding = compact
    ? { xs: 1, md: 2, lg: 2 }
    : { xs: 1.5, sm: 2, md: 4, lg: 5 };
  let innerBoxSx = { width: "100%" };
  if (fullWidth) {
    innerBoxSx = { width: "100%", maxWidth: "100%", ml: 0 };
  } else if (alignRight) {
    innerBoxSx = { width: "100%", maxWidth: { md: 1200 }, ml: { md: "auto" } };
  }

  const outerSx = fullWidth
    ? { width: "100%", p: padding, pr: 0 }
    : { width: "100%", p: padding };

  return (
    <Fade in={true} timeout={500}>
      <Box sx={outerSx}>
        {/* Header Section */}
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            justifyContent: "space-between",
            alignItems: { xs: "flex-start", sm: "center" },
            gap: 2,
            mb: { xs: 3, md: 5 },
            ...innerBoxSx,
          }}
        >
          <Box>
            <Typography
              variant="h4"
              component="h1"
              gutterBottom
              sx={{ fontSize: { xs: "1.5rem", sm: "1.75rem", md: "2.125rem" } }}
            >
              {title}
            </Typography>
            {subtitle && (
              <Typography variant="subtitle1">{subtitle}</Typography>
            )}
          </Box>

          {action && (
            <Box
              sx={{
                width: { xs: "100%", sm: "auto" },
                alignSelf: { xs: "stretch", sm: "auto" },
              }}
            >
              {action}
            </Box>
          )}
        </Box>

        {/* Content Section */}
        <Box sx={innerBoxSx}>{children}</Box>
      </Box>
    </Fade>
  );
};

export default PageContainer;
