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
import {
  CloudDownload,
  InsertDriveFile,
  Cancel,
  CheckCircle,
  Close,
  Error,
} from "@mui/icons-material";

const TITLES = {
  request: "Incoming File Request",
  receiving: "Receiving File...",
  completed: "File Received!",
  failed: "Transfer Failed",
};

const formatSize = (bytes) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

const ReceiveDialog = ({
  fileName,
  fileSize,
  progress,
  status, // a key of TITLES
  message,
  onAccept,
  onDownload,
  onClose, // also declines a request and cancels a transfer
}) => {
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
        <IconButton
          onClick={onClose}
          aria-label={
            status === "request"
              ? "Decline"
              : status === "receiving"
              ? "Cancel"
              : "Close"
          }
        >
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
          ) : status === "failed" ? (
            <Error sx={{ fontSize: 48, color: "error.main" }} />
          ) : (
            <InsertDriveFile sx={{ fontSize: 48, color: "primary.main" }} />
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
            {message ?? formatSize(fileSize)}
          </Typography>
        </Box>

        {(status === "receiving" || status === "completed") && (
          <Box sx={{ width: "100%", mt: 2 }}>
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}
            >
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {status === "receiving" ? "Downloading..." : "Completed"}
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {progress}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={progress}
              aria-label="Receiving progress"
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

      <DialogActions
        sx={{
          justifyContent: "center",
          pb: 2,
          gap: 2,
          flexDirection: "column",
        }}
      >
        {status === "request" && (
          <Box
            sx={{
              display: "flex",
              gap: 2,
              width: "100%",
              justifyContent: "center",
            }}
          >
            <Button
              variant="outlined"
              color="error"
              startIcon={<Cancel />}
              onClick={onClose}
              sx={{ borderRadius: "12px", px: 3 }}
            >
              Decline
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<CloudDownload />}
              onClick={onAccept}
              sx={{ borderRadius: "12px", px: 3 }}
            >
              Accept
            </Button>
          </Box>
        )}

        {status === "completed" && (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: 2,
              width: "100%",
            }}
          >
            <Button
              variant="contained"
              color="success"
              startIcon={<CloudDownload />}
              onClick={onDownload}
              fullWidth
              sx={{ borderRadius: "12px" }}
            >
              Download File
            </Button>
            <Button
              variant="text"
              color="inherit"
              onClick={onClose}
              fullWidth
              sx={{ borderRadius: "12px" }}
            >
              Close
            </Button>
          </Box>
        )}

        {(status === "receiving" || status === "failed") && (
          <Button variant="text" color="inherit" onClick={onClose}>
            {status === "receiving" ? "Cancel" : "Close"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default ReceiveDialog;
