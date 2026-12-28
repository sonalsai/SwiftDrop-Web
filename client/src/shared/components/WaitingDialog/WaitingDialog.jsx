import {
  Button,
  Dialog,
  DialogContent,
  Typography,
  Box,
  CircularProgress,
  IconButton,
} from "@mui/material";
import { ContentCopy, Close } from "@mui/icons-material";

const TEXT = {
  starting: {
    title: "Getting your code...",
    hint: "This can take up to a minute if the server was asleep",
  },
  waiting: {
    title: "Share this code",
    hint: "Share this code with the receiver to start the transfer",
  },
  connecting: {
    title: "Peer Found!",
    hint: "Establishing secure connection...",
  },
  verifying: {
    title: "Does this number match?",
    hint: "Someone entered your code. Only continue if the other screen shows this same number.",
  },
};

const codeStyle = {
  fontWeight: 700,
  letterSpacing: "4px",
  color: "var(--primary-blue)",
};

const WaitingDialog = ({
  open,
  onClose,
  onConfirm,
  phase, // a key of TEXT
  code,
  checkCode,
}) => {
  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    // Could add toast here
  };

  return (
    <Dialog
      open={open}
      onClose={(_, reason) => {
        // Closing retires the code, so a stray click outside must not do it
        if (reason !== "backdropClick") onClose();
      }}
      slotProps={{
        paper: {
          sx: {
            borderRadius: "24px",
            padding: "24px",
            maxWidth: "400px",
            width: "100%",
            textAlign: "center",
          },
        },
      }}
    >
      <Box sx={{ position: "absolute", right: 16, top: 16 }}>
        <IconButton onClick={onClose} aria-label="Close">
          <Close />
        </IconButton>
      </Box>
      <DialogContent
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 3,
        }}
      >
        {phase !== "verifying" && (
          <Box sx={{ position: "relative", display: "inline-flex" }}>
            <CircularProgress
              size={80}
              thickness={2}
              sx={{ color: "var(--primary-blue)" }}
            />
            <Box
              sx={{
                top: 0,
                left: 0,
                bottom: 0,
                right: 0,
                position: "absolute",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Typography
                variant="caption"
                component="div"
                sx={{ color: "text.secondary" }}
              >
                {phase === "connecting" ? "Connecting" : "Waiting"}
              </Typography>
            </Box>
          </Box>
        )}

        <Box>
          <Typography variant="h6" gutterBottom>
            {TEXT[phase]?.title}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {TEXT[phase]?.hint}
          </Typography>
        </Box>

        {phase === "waiting" && (
          <>
            <Box
              onClick={handleCopy}
              sx={{
                background: "#F8F9FA",
                padding: "16px 32px",
                borderRadius: "16px",
                border: "2px dashed #D8E3F0",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "12px",
                transition: "all 0.2s",
                "&:hover": {
                  borderColor: "var(--primary-blue)",
                  background: "#F0F7FF",
                },
              }}
            >
              <Typography variant="h4" sx={codeStyle}>
                {code}
              </Typography>
              <ContentCopy sx={{ color: "text.secondary", fontSize: 20 }} />
            </Box>

            <Typography variant="caption" sx={{ color: "#aaa" }}>
              Click code to copy
            </Typography>
          </>
        )}

        {phase === "verifying" && (
          <>
            <Typography variant="h4" sx={codeStyle}>
              {checkCode}
            </Typography>
            <Box sx={{ width: "100%", display: "grid", gap: 1 }}>
              <Button
                variant="contained"
                onClick={onConfirm}
                sx={{
                  borderRadius: "14px",
                  padding: "12px",
                  textTransform: "none",
                  fontSize: "16px",
                  fontWeight: 600,
                  backgroundColor: "var(--primary-blue)",
                }}
              >
                It matches, send the file
              </Button>
              <Button
                color="error"
                onClick={onClose}
                sx={{ borderRadius: "14px", textTransform: "none" }}
              >
                It doesn't match
              </Button>
            </Box>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default WaitingDialog;
