import { useState } from "react";
import {
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Box,
  InputAdornment,
  IconButton,
  CircularProgress,
} from "@mui/material";
import { Link, ContentPaste } from "@mui/icons-material";

const formatCode = (text) =>
  text
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6);

const ConnectionDialog = ({
  open,
  onClose,
  onConnect,
  loading,
  checkCode,
  error,
}) => {
  const [connectionCode, setConnectionCode] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (connectionCode.length >= 6) {
      onConnect(connectionCode);
    }
  };

  const handlePaste = async () => {
    try {
      setConnectionCode(formatCode(await navigator.clipboard.readText()));
    } catch (err) {
      console.error("Failed to read clipboard:", err);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose} // While connecting, only the Cancel button cancels
      slotProps={{
        paper: {
          sx: {
            borderRadius: "24px",
            padding: "16px",
            maxWidth: "400px",
            width: "100%",
            boxShadow: "0 24px 48px rgba(0,0,0,0.1)",
          },
        },
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "16px",
          pt: 1,
        }}
      >
        <Box
          sx={{
            width: "64px",
            height: "64px",
            borderRadius: "20px",
            backgroundColor: "rgba(33, 150, 243, 0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            mb: 1,
          }}
        >
          <Link sx={{ fontSize: "32px", color: "var(--primary-blue)" }} />
        </Box>

        <DialogTitle sx={{ p: 0, fontWeight: 700, fontSize: "24px" }}>
          Connect Device
        </DialogTitle>
        <Typography
          variant="body2"
          align="center"
          sx={{ color: "text.secondary", maxWidth: "80%", mt: -1 }}
        >
          {checkCode
            ? "Tell the sender this number. They need to confirm it matches the one on their screen."
            : "Enter the 6-character code displayed on the sender's device"}
        </Typography>

        <DialogContent sx={{ width: "100%", p: "16px 0" }}>
          {checkCode ? (
            <Typography
              variant="h4"
              align="center"
              sx={{
                fontWeight: 700,
                letterSpacing: "4px",
                color: "var(--primary-blue)",
              }}
            >
              {checkCode}
            </Typography>
          ) : (
            <form onSubmit={handleSubmit} id="connection-form">
              <TextField
                autoFocus
                fullWidth
                placeholder="1A2B3C"
                value={connectionCode}
                disabled={loading}
                onChange={(e) => setConnectionCode(formatCode(e.target.value))}
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={handlePaste}
                          edge="end"
                          aria-label="Paste code"
                          disabled={loading}
                        >
                          <ContentPaste />
                        </IconButton>
                      </InputAdornment>
                    ),
                    sx: {
                      borderRadius: "16px",
                      backgroundColor: "#F8F9FA",
                      "& fieldset": { borderColor: "#E0E0E0" },
                      "&:hover fieldset": {
                        borderColor: "var(--primary-blue)",
                      },
                      "&.Mui-focused fieldset": {
                        borderColor: "var(--primary-blue)",
                        borderWidth: "2px",
                      },
                    },
                  },
                  htmlInput: {
                    "aria-label": "Connection code",
                    style: {
                      textAlign: "center",
                      fontSize: "24px",
                      fontWeight: 600,
                      letterSpacing: "4px",
                      padding: "16px",
                    },
                    spellCheck: false,
                  },
                }}
                variant="outlined"
              />
            </form>
          )}
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>

        <DialogActions
          sx={{ width: "100%", p: 0, display: "flex", gap: "12px" }}
        >
          <Button
            onClick={onClose}
            variant="outlined"
            fullWidth
            sx={{
              borderRadius: "14px",
              padding: "12px",
              textTransform: "none",
              fontSize: "16px",
              fontWeight: 600,
              color: "text.secondary",
              borderColor: "rgba(0,0,0,0.12)",
              "&:hover": {
                borderColor: "text.primary",
                backgroundColor: "rgba(0,0,0,0.04)",
              },
            }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="connection-form"
            variant="contained"
            fullWidth
            disabled={connectionCode.length < 6 || loading}
            startIcon={
              loading && <CircularProgress size={20} color="inherit" />
            }
            sx={{
              borderRadius: "14px",
              padding: "12px",
              textTransform: "none",
              fontSize: "16px",
              fontWeight: 600,
              boxShadow: "none",
              backgroundColor: "var(--primary-blue)",
              "&:hover": {
                backgroundColor: "#0D47A1",
                boxShadow: "0 4px 12px rgba(33, 150, 243, 0.3)",
              },
            }}
          >
            {checkCode ? "Waiting..." : loading ? "Connecting..." : "Connect"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default ConnectionDialog;
