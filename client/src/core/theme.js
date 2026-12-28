import { createTheme } from "@mui/material/styles";

// MUI mixes its own shades from these, so they must be real values. They repeat styles/index.css.
const INK = "#0b1b36";
const DANGER = "#8f1230";

const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: INK },
    error: { main: DANGER },
    text: { primary: INK },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: "var(--font-primary)",
    button: { fontSize: "1.1875rem", fontWeight: 650, letterSpacing: 0, textTransform: "none" },
  },
  components: {
    MuiButton: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: {
          "&:focus-visible": { outline: "3px solid var(--text-dark)", outlineOffset: 3 },
          variants: [
            {
              props: { variant: "contained" },
              style: {
                minHeight: 58,
                padding: "0 28px",
                boxShadow: "0 5px 0 #0b1b3640",
                transition: "transform 0.16s var(--ease), background-color 0.2s, box-shadow 0.2s",
                "&:hover": { backgroundColor: "#17397f", boxShadow: "0 8px 0 #0b1b3630", transform: "translateY(-2px)" },
                "&:active": { boxShadow: "0 1px 0 #0b1b3640", transform: "translateY(4px)" },
              },
            },
            {
              props: { variant: "text" },
              style: {
                minHeight: 44,
                minWidth: 0,
                padding: 0,
                fontSize: "1.0625rem",
                fontWeight: 500,
                textDecoration: "underline",
                textDecorationThickness: "1.5px",
                textUnderlineOffset: "4px",
                "&:hover": { backgroundColor: "transparent", textDecoration: "underline", textDecorationThickness: "3px" },
              },
            },
          ],
        },
      },
    },
  },
});

export default theme;
