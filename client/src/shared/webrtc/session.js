import { checkCode } from "./checkCode.js";
import { createFileTransfer } from "./fileTransfer.js";

const CONNECT_TIMEOUT_MS = 30_000;
const SERVER_ERRORS = {
  "not-found": "That code doesn't exist or was already used. Check it and try again.",
  "rate-limited": "Too many wrong codes. Wait a minute and try again.",
  expired: "Your code expired. Send the file again to get a new one.",
};

// One connection to one other device, from code to disconnect. Never reused: start again with a new session.
// Without a code we host: starting -> waiting -> connecting -> verifying -> connected.
// With a code we join: starting -> connecting -> verifying -> connected.
export const openSession = ({ url, code, onChange, onEnd, onOutgoing, onIncoming }) => {
  const isHost = !code;
  const ws = new WebSocket(url);
  let pc, channel, transfer, timer;
  let verified = false;
  let ended = false;
  let queue = Promise.resolve();

  const signal = (message) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
  };

  const end = (error = null) => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    transfer?.close();
    ws.close();
    pc?.close();
    onEnd(error);
  };

  const attachChannel = (newChannel) => {
    if (channel) return newChannel.close();
    channel = newChannel;
    channel.binaryType = "arraybuffer";
    transfer = createFileTransfer(channel, { onOutgoing, onIncoming });
    channel.onopen = () => {
      clearTimeout(timer);
      ws.close(); // retires the code, so nobody else can use it
      onChange({
        phase: "verifying",
        checkCode: checkCode(pc.localDescription.sdp, pc.remoteDescription.sdp),
      });
    };
    channel.onclose = () => end("The other device disconnected.");
    channel.onmessage = ({ data }) => {
      if (verified) return transfer.receive(data);
      // Until the host confirms who joined, nothing the other side sends counts.
      if (!isHost && data === "verified") {
        verified = true;
        onChange({ phase: "connected" });
      }
    };
  };

  const connect = async (iceServers) => {
    const unreachable = "Couldn't reach the other device. One of the networks may block direct connections.";
    onChange({ phase: "connecting" });
    timer = setTimeout(() => end(unreachable), CONNECT_TIMEOUT_MS);
    pc = new RTCPeerConnection({ iceServers });
    pc.onicecandidate = ({ candidate }) => candidate && signal({ type: "ice", payload: candidate });
    pc.onconnectionstatechange = () => {
      if (pc.connectionState !== "failed") return;
      end(channel?.readyState === "open" ? "Lost the connection to the other device." : unreachable);
    };
    if (isHost) {
      attachChannel(pc.createDataChannel("file"));
      await pc.setLocalDescription();
      signal({ type: "offer", payload: pc.localDescription });
    } else {
      pc.ondatachannel = (event) => attachChannel(event.channel);
    }
  };

  const handle = async ({ type, payload, room, iceServers, error }) => {
    if (type === "created") {
      onChange({ phase: "waiting", roomCode: room });
    } else if (type === "joined" || type === "peer-joined") {
      await connect(iceServers);
    } else if (type === "offer" && !isHost) {
      await pc.setRemoteDescription({ type: "offer", sdp: payload.sdp });
      await pc.setLocalDescription();
      signal({ type: "answer", payload: pc.localDescription });
    } else if (type === "answer" && isHost) {
      await pc.setRemoteDescription({ type: "answer", sdp: payload.sdp });
    } else if (type === "ice") {
      await pc.addIceCandidate(payload).catch((err) => console.warn("Ignored ICE candidate", err));
    } else if (type === "peer-left") {
      // Expected once both descriptions are exchanged: the other side hangs up as soon as it is connected.
      if (!pc?.remoteDescription) end("The other device left.");
    } else if (type === "error") {
      end(SERVER_ERRORS[error] ?? "The server refused the connection.");
    }
  };

  ws.onopen = () => signal(isHost ? { type: "create" } : { type: "join", room: code });
  ws.onclose = () => {
    if (channel?.readyState !== "open") end("Couldn't reach the SwiftDrop server. Try again in a moment.");
  };
  // One at a time, so ICE candidates never overtake the offer or answer they belong to.
  ws.onmessage = ({ data }) => {
    queue = queue
      .then(() => ended || handle(JSON.parse(data)))
      .catch((err) => {
        console.error("Connecting failed", err);
        end("Couldn't connect to the other device.");
      });
  };

  return {
    end,
    get transfer() {
      return transfer;
    },
    confirm() {
      if (ended || !isHost || verified) return;
      verified = true;
      channel.send("verified");
      onChange({ phase: "connected" });
    },
  };
};
