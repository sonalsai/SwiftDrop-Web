import { Box } from "@mui/material";
import { Outlet } from "react-router-dom";
import { Navbar } from "../shared/components";

const MainLayout = () => {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100svh" }}>
      <Navbar />
      <Box component="main" sx={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <Outlet />
      </Box>
    </Box>
  );
};

export default MainLayout;
