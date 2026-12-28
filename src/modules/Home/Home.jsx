import { Box } from "@mui/material";
import { useState } from "react";
import { Ticket } from "../../shared/components";
import { useWebRTC } from "../../shared/hooks/useWebRTC";

const Home = () => {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState(null); // kept after a failure, so it can be sent again
  const [code, setCode] = useState("");
  const [isJoining, setIsJoining] = useState(false); // the half that shows an error is the one that was used
  const [notice, setNotice] = useState(null);

  const connection = useWebRTC();
  const { phase, error, outgoing, incoming } = connection;
  const isConnected = phase === "connected";
  // A received file that is still on the ticket would hide a new code, but not a second transfer.
  const canSend = !outgoing && (isConnected || (phase === "idle" && !incoming));

  // A code works once. After a failed attempt it stays, to correct a typo.
  if (code && (phase === "verifying" || isConnected)) setCode("");

  const sendFile = (chosen) => {
    setFile(chosen);
    setNotice(null);
    if (isConnected) {
      connection.sendFile(chosen);
    } else {
      setIsJoining(false);
      connection.createRoom();
    }
  };

  const handlePick = (chosen) => {
    if (canSend) sendFile(chosen);
    else if (phase === "idle" && !outgoing) setFile(chosen); // offered once the ticket is free
  };

  const handleRetry = () => {
    if (outgoing) connection.closeOutgoing();
    sendFile(file);
  };

  const handleRemoveFile = () => {
    setFile(null);
    setNotice(null);
    if (error) connection.disconnect(); // clears the error
  };

  const handleSendAnother = () => {
    setFile(null);
    connection.closeOutgoing();
  };

  const handleJoin = (typed) => {
    setIsJoining(true);
    setNotice(null);
    connection.joinRoom(typed);
  };

  const handleConfirm = () => {
    connection.confirmPeer();
    connection.sendFile(file);
  };

  const handleMismatch = () => {
    connection.disconnect();
    setNotice("Stopped. Nothing was sent, and that code no longer works.");
  };

  const handleDownload = () => {
    const a = document.createElement("a");
    a.href = incoming.url;
    a.download = incoming.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDragOver = (e) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault(); // without this the browser leaves the page to open the file
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setIsDragging(false);
  };

  const handleDrop = (e) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files[0]) handlePick(e.dataTransfer.files[0]);
  };

  return (
    <Box
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      sx={{ flex: 1, display: "grid", padding: { xs: "0 16px 20px", md: "8px 16px 28px" } }}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: 1200,
          margin: { xs: "0 auto", md: "auto" },
          display: "grid",
          gap: { xs: "16px", md: "clamp(20px, 3.4vh, 38px)" },
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            alignItems: { md: "end" },
            justifyContent: "space-between",
            gap: { xs: "10px", md: "32px" },
          }}
        >
          <Box component="h1" sx={{ maxWidth: "8.6em" }}>
            Fast file sharing for everyone
          </Box>
          <Box component="p" sx={{ maxWidth: { md: "15.5em" }, fontSize: { xs: "1.0625rem", md: "1.3125rem" } }}>
            You keep one half. They get the half with the code. The file goes straight across.
          </Box>
        </Box>

        <Ticket
          connection={connection}
          file={file}
          code={code}
          isDragging={isDragging && canSend}
          sendError={isJoining ? null : error ?? notice}
          joinError={isJoining ? error : null}
          onPick={handlePick}
          onRemoveFile={handleRemoveFile}
          onSend={handleRetry}
          onSendAnother={handleSendAnother}
          onCodeChange={setCode}
          onJoin={handleJoin}
          onConfirm={handleConfirm}
          onMismatch={handleMismatch}
          onDownload={handleDownload}
        />

        <Box
          sx={{
            position: "relative", // above the ticket's shadow
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            justifyContent: "space-between",
            gap: "6px 40px",
            fontSize: "1.0625rem",
          }}
        >
          <span>Never stored on a server.</span>
          <span>Encrypted from device to device.</span>
          <span>Every code works once, for 10 minutes.</span>
        </Box>
      </Box>
    </Box>
  );
};

export default Home;
