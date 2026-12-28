const CHUNK_SIZE = 16 * 1024; // the largest message every browser accepts
const READ_SIZE = 1024 * 1024;
const QUEUE_HIGH = 4 * 1024 * 1024; // browsers throw once about 16 MB is queued
const QUEUE_LOW = 1024 * 1024;
const BLOB_SIZE = 32 * 1024 * 1024;

const UNSAFE_CHARS = /[\p{Cc}/\\\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;

// The peer picks the name, so drop path separators and the characters that can make "exe" read as "pdf".
export const cleanFileName = (name) => {
  const clean = name.replace(UNSAFE_CHARS, "_").trim() || "file";
  return clean.length > 255 ? clean.slice(0, 235) + clean.slice(-20) : clean;
};

const isActive = (transfer) => ["waiting", "sending", "request", "receiving"].includes(transfer?.view.status);
const isOffer = ({ id, filename, size }) =>
  Number.isSafeInteger(id) && typeof filename === "string" && Number.isSafeInteger(size) && size >= 0;

// Sends and receives files over one ordered data channel. Everything from the peer is untrusted.
// Outgoing: waiting -> sending -> completed | rejected | failed
// Incoming: request -> receiving -> completed | failed
export const createFileTransfer = (channel, { onOutgoing, onIncoming }) => {
  let lastId = 0;
  let outgoing = null; // { id, file, allSent, view }
  let incoming = null; // { id, received, chunks, chunkBytes, blobs, view }
  let wakeSender = [];

  channel.bufferedAmountLowThreshold = QUEUE_LOW;
  channel.addEventListener("bufferedamountlow", () => wake());

  const wake = () => wakeSender.splice(0).forEach((resume) => resume());
  const post = (message) => {
    if (channel.readyState === "open") channel.send(JSON.stringify(message));
  };
  const showOutgoing = (changes) => onOutgoing((outgoing.view = { ...outgoing.view, ...changes }));
  const showIncoming = (changes) => onIncoming((incoming.view = { ...incoming.view, ...changes }));

  const failIncoming = (message) => {
    incoming.chunks = incoming.blobs = [];
    showIncoming({ status: "failed", message });
  };

  const sendFile = async (transfer) => {
    const { id, file } = transfer;
    const stopped = () => outgoing !== transfer || transfer.view.status !== "sending";
    try {
      for (let offset = 0; offset < file.size; offset += READ_SIZE) {
        const block = await file.slice(offset, offset + READ_SIZE).arrayBuffer();
        for (let i = 0; i < block.byteLength; i += CHUNK_SIZE) {
          if (stopped()) return;
          if (channel.bufferedAmount > QUEUE_HIGH) {
            await new Promise((resume) => wakeSender.push(resume));
            if (stopped()) return;
          }
          channel.send(block.slice(i, i + CHUNK_SIZE));
        }
        if (stopped()) return;
        showOutgoing({ progress: Math.floor((Math.min(offset + READ_SIZE, file.size) / file.size) * 100) });
      }
      transfer.allSent = true;
      post({ type: "file-done", id });
    } catch (error) {
      if (stopped()) return;
      console.error("Sending failed", error);
      post({ type: "file-cancel", id });
      showOutgoing({ status: "failed", message: "The file couldn't be read or sent." });
    }
  };

  const receiveChunk = (chunk) => {
    if (incoming?.view.status !== "receiving") return;
    const { size, progress } = incoming.view;
    incoming.received += chunk.byteLength;
    if (incoming.received > size) {
      post({ type: "file-reject", id: incoming.id });
      return failIncoming("The sender sent more data than it said it would.");
    }
    incoming.chunks.push(chunk);
    incoming.chunkBytes += chunk.byteLength;
    if (incoming.chunkBytes >= BLOB_SIZE) {
      // ponytail: relies on the browser moving big blobs to disk (Chrome does). Stream to OPFS if others struggle.
      incoming.blobs.push(new Blob(incoming.chunks));
      incoming.chunks = [];
      incoming.chunkBytes = 0;
    }
    const percent = Math.floor((incoming.received / size) * 100);
    if (percent !== progress) showIncoming({ progress: percent });
  };

  const finishIncoming = () => {
    if (incoming.received !== incoming.view.size) {
      post({ type: "file-reject", id: incoming.id });
      return failIncoming("The file arrived incomplete.");
    }
    // A fixed type stops the browser from ever treating a received file as a page.
    const blob = new Blob([...incoming.blobs, ...incoming.chunks], { type: "application/octet-stream" });
    incoming.chunks = incoming.blobs = [];
    post({ type: "file-received", id: incoming.id });
    showIncoming({ status: "completed", progress: 100, url: URL.createObjectURL(blob) });
  };

  const receiveMessage = (message) => {
    const { type, id } = message;
    const forOutgoing = outgoing?.id === id && isActive(outgoing);
    const forIncoming = incoming?.id === id && isActive(incoming);

    if (type === "file-offer" && isOffer(message)) {
      // One at a time, so an offer can't replace a file that hasn't been saved yet.
      if (incoming) return post({ type: "file-reject", id, busy: true });
      incoming = { id, received: 0, chunks: [], chunkBytes: 0, blobs: [] };
      showIncoming({ name: cleanFileName(message.filename), size: message.size, status: "request", progress: 0 });
    } else if (type === "file-accept" && forOutgoing && outgoing.view.status === "waiting") {
      showOutgoing({ status: "sending" });
      sendFile(outgoing);
    } else if (type === "file-reject" && forOutgoing) {
      showOutgoing({
        status: "rejected",
        message: message.busy === true
          ? "The other device still has a file open. Try again in a moment."
          : "The other device declined or cancelled.",
      });
    } else if (type === "file-received" && forOutgoing && outgoing.allSent) {
      showOutgoing({ status: "completed", progress: 100 });
    } else if (type === "file-cancel" && forIncoming) {
      failIncoming("The sender cancelled.");
    } else if (type === "file-done" && forIncoming && incoming.view.status === "receiving") {
      finishIncoming();
    }
  };

  return {
    receive(data) {
      if (typeof data !== "string") return receiveChunk(data);
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      if (message) receiveMessage(message);
    },

    offer(file) {
      if (isActive(outgoing)) return;
      outgoing = { id: ++lastId, file, allSent: false };
      post({ type: "file-offer", id: outgoing.id, filename: file.name, size: file.size });
      showOutgoing({ name: file.name, size: file.size, status: "waiting", progress: 0 });
    },

    accept() {
      if (incoming?.view.status !== "request") return;
      post({ type: "file-accept", id: incoming.id });
      showIncoming({ status: "receiving" });
    },

    // Closing a dialog cancels whatever it was showing.
    dismissOutgoing() {
      if (isActive(outgoing)) post({ type: "file-cancel", id: outgoing.id });
      outgoing = null;
      onOutgoing(null);
    },

    dismissIncoming() {
      if (isActive(incoming)) post({ type: "file-reject", id: incoming.id });
      if (incoming?.view.url) URL.revokeObjectURL(incoming.view.url);
      incoming = null;
      onIncoming(null);
    },

    // The connection is gone. A finished file stays available until it is dismissed.
    close() {
      if (isActive(outgoing)) showOutgoing({ status: "failed", message: "The connection was lost." });
      if (isActive(incoming)) failIncoming("The connection was lost.");
      wake();
    },
  };
};
