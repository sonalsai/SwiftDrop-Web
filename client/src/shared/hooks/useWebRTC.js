import { useCallback, useEffect, useRef, useState } from "react";
import { openSession } from "../webrtc/session";

const SIGNALING_URL =
  import.meta.env.VITE_WS_SIGNALING_URL || (import.meta.env.DEV ? "ws://localhost:3001" : "");

const IDLE = { phase: "idle", isHost: false, roomCode: null, checkCode: null, error: null };

export const useWebRTC = () => {
  const [connection, setConnection] = useState(IDLE);
  const [outgoing, setOutgoing] = useState(null);
  const [incoming, setIncoming] = useState(null);
  const session = useRef(null);

  const start = (code) => {
    session.current?.end();
    if (!SIGNALING_URL) {
      setConnection({ ...IDLE, error: "SwiftDrop isn't configured: VITE_WS_SIGNALING_URL is missing." });
      return;
    }
    setConnection({ ...IDLE, phase: "starting", isHost: !code });
    try {
      session.current = openSession({
        url: SIGNALING_URL,
        code,
        onChange: (changes) => setConnection((current) => ({ ...current, ...changes })),
        onEnd: (error) => setConnection({ ...IDLE, error }),
        onOutgoing: setOutgoing,
        onIncoming: setIncoming,
      });
    } catch (error) {
      console.error("Invalid signaling URL", error);
      setConnection({ ...IDLE, error: "SwiftDrop isn't configured correctly: the server address is invalid." });
    }
  };

  const disconnect = useCallback(() => {
    session.current?.end();
    setConnection(IDLE);
  }, []);

  // Hang up when the tab closes, so the other device finds out at once instead of after a timeout.
  useEffect(() => {
    const leave = () => session.current?.end();
    const unmount = () => {
      leave();
      session.current?.transfer?.dismissIncoming(); // frees a received file
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      unmount();
    };
  }, []);

  // Keep the signaling server awake (Render free tier) while the page is open
  useEffect(() => {
    if (!SIGNALING_URL) return;
    const ping = () => fetch(SIGNALING_URL.replace(/^ws/, "http")).catch(() => {});
    ping();
    const interval = setInterval(ping, 30000);
    return () => clearInterval(interval);
  }, []);

  return {
    ...connection,
    outgoing,
    incoming,
    createRoom: () => start(),
    joinRoom: (code) => start(code),
    confirmPeer: () => session.current?.confirm(),
    disconnect,
    sendFile: (file) => session.current?.transfer?.offer(file),
    acceptFile: () => session.current?.transfer?.accept(),
    closeOutgoing: () => session.current?.transfer?.dismissOutgoing(),
    closeIncoming: () => session.current?.transfer?.dismissIncoming(),
  };
};
