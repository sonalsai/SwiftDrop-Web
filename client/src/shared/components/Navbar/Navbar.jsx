import { Box } from "@mui/material";
import { Link, NavLink } from "react-router-dom";
import logo from "../../../assets/images/logo.svg";

const NAV_ITEMS = [
  { label: "Home", path: "/home" },
  { label: "History", path: "/history" },
  { label: "Profile", path: "/profile" },
];

const Navbar = () => {
  return (
    <Box
      component="header"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        rowGap: "4px",
        padding: { xs: "14px 16px", md: "22px clamp(16px, 4vw, 56px)" },
        "& :focus-visible": { outlineColor: "var(--white)" },
      }}
    >
      <Box
        component={Link}
        to="/home"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          minHeight: 44,
          fontSize: { xs: 21, md: 25 },
          fontWeight: 700,
          letterSpacing: "-0.02em",
        }}
      >
        <Box component="img" src={logo} alt="" sx={{ height: { xs: 23, md: 28 } }} />
        SwiftDrop
      </Box>

      <Box
        component="nav"
        aria-label="Main"
        sx={{ display: "flex", gap: "4px", padding: "4px", borderRadius: "99px", backgroundColor: "var(--blue-deep)" }}
      >
        {NAV_ITEMS.map(({ label, path }) => (
          <Box
            key={path}
            component={NavLink}
            to={path}
            sx={{
              padding: { xs: "10px 9px", md: "10px 20px" },
              borderRadius: "99px",
              fontSize: { xs: 14, md: 16 },
              transition: "background-color 0.2s",
              "&:hover": { backgroundColor: "#2a62d6" },
              "&[aria-current=page]": { backgroundColor: "var(--white)", color: "var(--stamp)", fontWeight: 700 },
            }}
          >
            {label}
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default Navbar;
