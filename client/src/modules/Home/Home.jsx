import { Alert, Box, Button } from "@mui/material";
import { useState } from "react";
import {
  HeroSection,
  FileUploadZone,
  ConnectionArea,
  ConnectionDialog,
  WaitingDialog,
  ReceiveDialog,
  SendDialog,
} from "../../shared/components";
import { useWebRTC } from "../../shared/hooks/useWebRTC";

const Home = () => {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isJoinDialogOpen, setIsJoinDialogOpen] = useState(false);

  const {
    phase,
    isHost,
    roomCode,
    checkCode,
    error,
    outgoing,
    incoming,
    createRoom,
    joinRoom,
    confirmPeer,
    disconnect,
    sendFile,
    acceptFile,
    closeOutgoing,
    closeIncoming,
  } = useWebRTC();

  const isConnected = phase === "connected";
  const isPairing = phase !== "idle" && !isConnected;
  // The join dialog also stays up after a failed attempt, to show why and let the user retry.
  const showJoinDialog = isJoinDialogOpen && !isConnected && !isHost;

  const handleDragEnter = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      setSelectedFile(files[0]);
    }
  };

  const handleFileSelect = (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      setSelectedFile(files[0]);
    }
    e.target.value = "";
  };

  const handleSendFile = () => {
    if (!selectedFile) return;
    if (isConnected) {
      sendFile(selectedFile);
    } else {
      setIsJoinDialogOpen(false);
      createRoom();
    }
  };

  const handleConfirmPeer = () => {
    confirmPeer();
    sendFile(selectedFile);
  };

  const handleOpenJoinDialog = () => {
    disconnect();
    setIsJoinDialogOpen(true);
  };

  const handleCloseJoinDialog = () => {
    disconnect();
    setIsJoinDialogOpen(false);
  };

  const handleDisconnect = () => {
    disconnect();
    setIsJoinDialogOpen(false);
  };

  const handleCloseSendDialog = () => {
    // Keep the file selected after a failure so it can be sent again
    if (outgoing.status === "completed") setSelectedFile(null);
    closeOutgoing();
  };

  const handleDownloadFile = () => {
    const a = document.createElement("a");
    a.href = incoming.url;
    a.download = incoming.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <Box
      sx={{
        minHeight: "400px",
        backgroundColor: "var(--background-color)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <HeroSection
        title="Fast File Sharing for Everyone"
        subtitle="A simple way to share your files with anyone, anywhere."
      />

      <Box sx={{ width: "100%", maxWidth: "1200px", margin: "0 auto", px: 2 }}>
        {isConnected && (
          <Alert
            severity="success"
            action={
              <Button color="inherit" size="small" onClick={handleDisconnect}>
                Disconnect
              </Button>
            }
          >
            Connected to the other device
          </Alert>
        )}
        {error && !showJoinDialog && (
          <Alert severity="error" onClose={handleDisconnect}>
            {error}
          </Alert>
        )}
      </Box>

      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          alignItems: "center",
          justifyContent: "center",
          padding: "16px",
          maxWidth: "1200px",
          margin: "0 auto",
          width: "100%",
          gap: "24px",
        }}
      >
        <FileUploadZone
          isDragging={isDragging}
          selectedFile={selectedFile}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onFileSelect={handleFileSelect}
          onRemoveFile={() => setSelectedFile(null)}
          onSendFile={handleSendFile}
        />

        <ConnectionArea onConnect={handleOpenJoinDialog} />

        <ConnectionDialog
          open={showJoinDialog}
          onClose={handleCloseJoinDialog}
          onConnect={joinRoom}
          loading={isPairing}
          checkCode={checkCode}
          error={error}
        />

        <WaitingDialog
          open={isHost && isPairing}
          onClose={disconnect}
          onConfirm={handleConfirmPeer}
          phase={phase}
          code={roomCode}
          checkCode={checkCode}
        />

        {incoming && (
          <ReceiveDialog
            fileName={incoming.name}
            fileSize={incoming.size}
            progress={incoming.progress}
            status={incoming.status}
            message={incoming.message}
            onAccept={acceptFile}
            onDownload={handleDownloadFile}
            onClose={closeIncoming}
          />
        )}

        {outgoing && (
          <SendDialog
            fileName={outgoing.name}
            progress={outgoing.progress}
            status={outgoing.status}
            message={outgoing.message}
            onClose={handleCloseSendDialog}
          />
        )}
      </Box>
    </Box>
  );
};

export default Home;
