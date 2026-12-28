import { useCallback, useEffect, useRef, useState } from "react";
import { openSession } from "../webrtc/session";

const IS_CONFIGURED = import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_DATABASE_URL;

const IDLE = { phase: "idle", isHost: false, roomCode: null, checkCode: null, error: null };

export const useWebRTC = () => {
  const [connection, setConnection] = useState(IDLE);
  const [outgoing, setOutgoing] = useState(null);
  const [incoming, setIncoming] = useState(null);
  const session = useRef(null);

  const start = (code) => {
    session.current?.end();
    if (!IS_CONFIGURED) {
      setConnection({ ...IDLE, error: "SwiftDrop isn't configured: the Firebase settings are missing." });
      return;
    }
    setConnection({ ...IDLE, phase: "starting", isHost: !code });
    session.current = openSession({
      code,
      onChange: (changes) => setConnection((current) => ({ ...current, ...changes })),
      onEnd: (error) => setConnection({ ...IDLE, error }),
      onOutgoing: setOutgoing,
      onIncoming: setIncoming,
    });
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
