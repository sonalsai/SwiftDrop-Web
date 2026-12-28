import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  LinearProgress,
  IconButton,
} from "@mui/material";
import { CloudUpload, CheckCircle, Error, Close } from "@mui/icons-material";

const TITLES = {
  waiting: "Waiting for Acceptance...",
  sending: "Sending File...",
  completed: "File Sent!",
  rejected: "Transfer Rejected",
  failed: "Transfer Failed",
};

const SendDialog = ({
  fileName,
  progress,
  status, // a key of TITLES
  message,
  onClose,
}) => {
  const isActive = status === "waiting" || status === "sending";

  return (
    <Dialog
      open
      slotProps={{
        paper: {
          sx: {
            borderRadius: "24px",
            padding: "16px",
            width: "100%",
            maxWidth: "400px",
            textAlign: "center",
          },
        },
      }}
    >
      <Box sx={{ position: "absolute", right: 16, top: 16 }}>
        <IconButton onClick={onClose} aria-label={isActive ? "Cancel" : "Close"}>
          <Close />
        </IconButton>
      </Box>

      <DialogTitle sx={{ fontWeight: "bold", pb: 1, mt: 2 }}>
        {TITLES[status]}
      </DialogTitle>

      <DialogContent
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 2,
        }}
      >
        <Box
          sx={{
            width: 80,
            height: 80,
            borderRadius: "50%",
            backgroundColor: "action.hover",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            mb: 1,
            mt: 1,
          }}
        >
          {status === "completed" ? (
            <CheckCircle sx={{ fontSize: 48, color: "success.main" }} />
          ) : isActive ? (
            <CloudUpload sx={{ fontSize: 48, color: "primary.main" }} />
          ) : (
            <Error sx={{ fontSize: 48, color: "error.main" }} />
          )}
        </Box>

        <Box sx={{ textAlign: "center" }}>
          <Typography
            variant="h6"
            sx={{ fontSize: "1.1rem", wordBreak: "break-all" }}
          >
            {fileName}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {status === "waiting" ? "Waiting for peer to accept..." : message}
          </Typography>
        </Box>

        {(status === "sending" || status === "completed") && (
          <Box sx={{ width: "100%", mt: 2 }}>
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}
            >
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {status === "sending" ? "Uploading..." : "Completed"}
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {progress}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={progress}
              aria-label="Sending progress"
              sx={{
                height: 8,
                borderRadius: 4,
                backgroundColor: "action.selected",
                "& .MuiLinearProgress-bar": {
                  borderRadius: 4,
                },
              }}
            />
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ justifyContent: "center", pb: 2 }}>
        <Button onClick={onClose} color="inherit" sx={{ borderRadius: "12px" }}>
          {isActive ? "Cancel" : "Close"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SendDialog;
