import { checkCode } from "./checkCode.js";
import { createFileTransfer } from "./fileTransfer.js";

const SERVER_TIMEOUT_MS = 15_000;
export const CODE_LIFETIME_MS = 10 * 60_000; // also in database.rules.json
const CONNECT_TIMEOUT_MS = 30_000;
// TURN credentials must not go here: anyone could copy them from the page. See ARCHITECTURE.md.
const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

const NO_SERVER = "Couldn't reach the SwiftDrop server. Try again in a moment.";
const BAD_CODE = "That code doesn't exist or was already used. Check it and try again.";
const EXPIRED = "Your code expired. Send the file again to get a new one.";

// One connection to one other device, from code to disconnect. Never reused: start again with a new session.
// Without a code we host: starting -> waiting -> connecting -> verifying -> connected.
// With a code we join: starting -> connecting -> verifying -> connected.
export const openSession = ({ code, onChange, onEnd, onOutgoing, onIncoming }) => {
  const isHost = !code;
  let room, pc, channel, transfer;
  let verified = false;
  let ended = false;
  let timer = setTimeout(() => end(NO_SERVER), SERVER_TIMEOUT_MS);

  const signal = (type, payload) => room?.then(({ send }) => send(JSON.stringify({ type, payload })));
  const leaveRoom = () => {
    room?.then(({ close }) => close(), () => {});
    room = null;
  };

  const end = (error = null) => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    transfer?.close();
    leaveRoom();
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
      leaveRoom(); // retires the code, so nobody else can use it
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

  const connect = async () => {
    const unreachable = "Couldn't reach the other device. One of the networks may block direct connections.";
    onChange({ phase: "connecting" });
    clearTimeout(timer);
    timer = setTimeout(() => end(unreachable), CONNECT_TIMEOUT_MS);
    pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pc.onicecandidate = ({ candidate }) => candidate && signal("ice", candidate);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState !== "failed") return;
      end(channel?.readyState === "open" ? "Lost the connection to the other device." : unreachable);
    };
    if (isHost) {
      attachChannel(pc.createDataChannel("file"));
      await pc.setLocalDescription();
      signal("offer", pc.localDescription);
    } else {
      pc.ondatachannel = (event) => attachChannel(event.channel);
    }
  };

  const handle = async ({ type, payload }) => {
    if (type === "offer" && !isHost) {
      await pc.setRemoteDescription({ type: "offer", sdp: payload.sdp });
      await pc.setLocalDescription();
      signal("answer", pc.localDescription);
    } else if (type === "answer" && isHost) {
      await pc.setRemoteDescription({ type: "answer", sdp: payload.sdp });
    } else if (type === "ice") {
      await pc.addIceCandidate(payload).catch((err) => console.warn("Ignored ICE candidate", err));
    }
  };

  const start = async () => {
    const { openRoom, signIn } = await import("./signaling.js");
    const uid = await signIn();
    if (ended) return;
    room = openRoom({
      uid,
      code,
      onGuest: () => next(connect),
      onMessage: (text) => next(() => handle(JSON.parse(text))),
      onClosed: () => {
        if (!pc) end(NO_SERVER);
        // Expected once both descriptions are exchanged: the other side leaves as soon as it is connected.
        else if (!pc.remoteDescription) end("The other device left.");
      },
    });
    const { code: roomCode } = await room;
    if (ended) return;
    if (!isHost) return connect();
    clearTimeout(timer);
    timer = setTimeout(() => end(EXPIRED), CODE_LIFETIME_MS);
    onChange({ phase: "waiting", roomCode });
  };

  let queue = start().catch((err) => {
    if (!isHost && err.code === "PERMISSION_DENIED") return end(BAD_CODE);
    console.error("Pairing failed", err);
    end(NO_SERVER);
  });
  // One at a time, so ICE candidates never overtake the offer or answer they belong to.
  const next = (task) => {
    queue = queue
      .then(() => ended || task())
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
