import { test } from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { setImmediate } from "node:timers";
import { createFileTransfer, cleanFileName } from "./fileTransfer.js";

const MB = 1024 * 1024;

// An ordered in-memory link that, like Chrome, throws once 16 MB is queued.
class FakeChannel extends EventTarget {
  readyState = "open";
  bufferedAmount = 0;
  bufferedAmountLowThreshold = 0;
  binarySent = 0;
  queue = [];

  constructor(bytesPerTick) {
    super();
    this.bytesPerTick = bytesPerTick;
  }

  send(data) {
    if (this.readyState !== "open") throw new Error("channel is not open");
    const copy = typeof data === "string" ? data : data.slice(0);
    const size = copy.byteLength ?? copy.length;
    if (this.bufferedAmount + size > 16 * MB) throw new Error("RTCDataChannel send queue is full");
    if (typeof data !== "string") this.binarySent += size;
    this.bufferedAmount += size;
    this.queue.push([copy, size]);
    if (this.queue.length === 1) setImmediate(() => this.flush());
  }

  flush() {
    for (let sent = 0; this.queue.length && sent < this.bytesPerTick; ) {
      const [data, size] = this.queue.shift();
      const before = this.bufferedAmount;
      this.bufferedAmount -= size;
      sent += size;
      this.deliver(data);
      const low = this.bufferedAmountLowThreshold;
      if (before > low && this.bufferedAmount <= low) this.dispatchEvent(new Event("bufferedamountlow"));
    }
    if (this.queue.length) setImmediate(() => this.flush());
  }
}

function link({ bytesPerTick = 4 * MB } = {}) {
  const make = () => {
    const channel = new FakeChannel(bytesPerTick);
    const side = { channel, outgoing: null, incoming: null, watchers: [] };
    const changed = () => side.watchers.forEach((check) => check());
    side.transfer = createFileTransfer(channel, {
      onOutgoing: (view) => ((side.outgoing = view), changed()),
      onIncoming: (view) => ((side.incoming = view), changed()),
    });
    side.until = (what, condition) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`timed out waiting for ${what}: ${JSON.stringify([side.outgoing, side.incoming])}`)),
          3000
        );
        const check = () => {
          if (!condition(side)) return;
          clearTimeout(timer);
          side.watchers = side.watchers.filter((watcher) => watcher !== check);
          resolve();
        };
        side.watchers.push(check);
        check();
      });
    return side;
  };
  const a = make();
  const b = make();
  a.channel.deliver = (data) => b.transfer.receive(data);
  b.channel.deliver = (data) => a.transfer.receive(data);
  return [a, b];
}

const randomFile = (size, name = "file.bin") => {
  const bytes = new Uint8Array(size);
  for (let i = 0; i < size; i += 65536) crypto.getRandomValues(bytes.subarray(i, i + 65536));
  return new File([bytes], name);
};
const sameBytes = async (url, file) =>
  Buffer.from(await (await fetch(url)).arrayBuffer()).equals(Buffer.from(await file.arrayBuffer()));
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
const requested = (side) => side.until("an offer", (s) => s.incoming?.status === "request");
const incomingIs = (side, status) => side.until(`incoming ${status}`, (s) => s.incoming?.status === status);
const outgoingIs = (side, status) => side.until(`outgoing ${status}`, (s) => s.outgoing?.status === status);

async function sendAndCheck(from, to, file) {
  from.transfer.offer(file);
  await requested(to);
  to.transfer.accept();
  await Promise.all([incomingIs(to, "completed"), outgoingIs(from, "completed")]);
  assert.ok(await sameBytes(to.incoming.url, file));
}

test("delivers a file intact", async () => {
  const [a, b] = link();
  await sendAndCheck(a, b, randomFile(3 * MB + 17, "photo.jpg"));
  assert.equal(b.incoming.name, "photo.jpg");
  assert.equal(b.incoming.progress, 100);
  assert.equal(a.outgoing.size, 3 * MB + 17);
});

test("does not overflow the send queue on a slow link", async () => {
  const [a, b] = link({ bytesPerTick: 256 * 1024 });
  await sendAndCheck(a, b, randomFile(40 * MB));
});

test("finishes an empty file on both sides", async () => {
  const [a, b] = link();
  await sendAndCheck(a, b, new File([], "empty.txt"));
});

test("says sent only after the receiver has the whole file", async () => {
  const [a, b] = link();
  b.channel.send = () => {}; // the receiver's replies never arrive
  a.transfer.offer(randomFile(1000));
  await requested(b);
  b.transfer.accept();
  a.transfer.receive(JSON.stringify({ type: "file-accept", id: 1 }));
  await incomingIs(b, "completed");
  await settle();
  assert.equal(a.outgoing.status, "sending");
});

test("sends no file data before the receiver accepts", async () => {
  const [a, b] = link();
  a.transfer.offer(randomFile(1000));
  await requested(b);
  await settle();
  assert.equal(a.channel.binarySent, 0);
});

test("tells the sender when the receiver declines", async () => {
  const [a, b] = link();
  a.transfer.offer(randomFile(1000));
  await requested(b);
  b.transfer.dismissIncoming();
  await outgoingIs(a, "rejected");
  assert.equal(b.incoming, null);
  assert.equal(a.channel.binarySent, 0);
});

test("withdraws the offer when the sender closes while waiting", async () => {
  const [a, b] = link();
  a.transfer.offer(randomFile(1000));
  await requested(b);
  a.transfer.dismissOutgoing();
  b.transfer.accept(); // clicked before the cancellation arrived
  await incomingIs(b, "failed");
  await settle();
  assert.equal(a.outgoing, null);
  assert.equal(a.channel.binarySent, 0);
});

test("stops mid-transfer when the sender cancels, and the next file is intact", async () => {
  const [a, b] = link({ bytesPerTick: 256 * 1024 });
  a.transfer.offer(randomFile(30 * MB));
  await requested(b);
  b.transfer.accept();
  await b.until("some progress", (s) => s.incoming.progress > 5);
  a.transfer.dismissOutgoing();
  await incomingIs(b, "failed");
  assert.ok(a.channel.binarySent < 30 * MB);
  b.transfer.dismissIncoming();
  await sendAndCheck(a, b, randomFile(2 * MB));
});

test("stops mid-transfer when the receiver cancels, and the next file is intact", async () => {
  const [a, b] = link({ bytesPerTick: 256 * 1024 });
  a.transfer.offer(randomFile(30 * MB));
  await requested(b);
  b.transfer.accept();
  await b.until("some progress", (s) => s.incoming.progress > 5);
  b.transfer.dismissIncoming();
  await outgoingIs(a, "rejected");
  assert.ok(a.channel.binarySent < 30 * MB);
  await sendAndCheck(a, b, randomFile(2 * MB));
});

test("ignores file data the user never accepted", async () => {
  const [, b] = link();
  b.transfer.receive(JSON.stringify({ filename: "evil.exe", size: 3 }));
  b.transfer.receive(new ArrayBuffer(3));
  b.transfer.receive(JSON.stringify({ done: true }));
  assert.equal(b.incoming, null);

  b.transfer.receive(JSON.stringify({ type: "file-offer", id: 1, filename: "evil.exe", size: 3 }));
  b.transfer.receive(new ArrayBuffer(3));
  b.transfer.receive(JSON.stringify({ type: "file-done", id: 1 }));
  assert.equal(b.incoming.status, "request");
});

test("aborts when the sender sends more than it promised", async () => {
  const [, b] = link();
  b.transfer.receive(JSON.stringify({ type: "file-offer", id: 1, filename: "a", size: 10 }));
  b.transfer.accept();
  b.transfer.receive(new ArrayBuffer(11));
  assert.equal(b.incoming.status, "failed");
  assert.equal(b.incoming.url, undefined);
});

test("does not present a truncated file as complete", async () => {
  const [, b] = link();
  b.transfer.receive(JSON.stringify({ type: "file-offer", id: 1, filename: "a", size: 10 }));
  b.transfer.accept();
  b.transfer.receive(new ArrayBuffer(9));
  b.transfer.receive(JSON.stringify({ type: "file-done", id: 1 }));
  assert.equal(b.incoming.status, "failed");
});

test("ignores malformed messages", () => {
  const [, b] = link();
  const offer = (fields) => JSON.stringify({ type: "file-offer", id: 1, filename: "a", size: 1, ...fields });
  const bad = ["null", "7", "{oops", offer({ size: -1 }), offer({ size: 1.5 }), offer({ size: "9" }),
    offer({ size: null }), offer({ filename: 5 }), offer({ id: {} })];
  for (const message of bad) b.transfer.receive(message);
  assert.equal(b.incoming, null);
});

test("a second offer cannot replace a file that is still open", async () => {
  const [a, b] = link();
  const first = randomFile(1000, "first.txt");
  await sendAndCheck(a, b, first);
  a.transfer.dismissOutgoing();
  a.transfer.offer(randomFile(1000, "second.txt"));
  await outgoingIs(a, "rejected");
  assert.equal(b.incoming.name, "first.txt");
  assert.ok(await sameBytes(b.incoming.url, first));
});

test("reports a lost connection on both sides mid-transfer", async () => {
  const [a, b] = link({ bytesPerTick: 256 * 1024 });
  a.transfer.offer(randomFile(30 * MB));
  await requested(b);
  b.transfer.accept();
  await b.until("some progress", (s) => s.incoming.progress > 5);
  for (const side of [a, b]) {
    side.channel.readyState = "closed";
    side.transfer.close();
  }
  assert.equal(a.outgoing.status, "failed");
  assert.equal(b.incoming.status, "failed");
});

test("keeps a received file downloadable after the connection closes", async () => {
  const [a, b] = link();
  const file = randomFile(1000);
  await sendAndCheck(a, b, file);
  b.transfer.close();
  assert.equal(b.incoming.status, "completed");
  assert.ok(await sameBytes(b.incoming.url, file));
});

test("frees the received file when it is dismissed", async () => {
  const [a, b] = link();
  await sendAndCheck(a, b, randomFile(1000));
  const { url } = b.incoming;
  b.transfer.dismissIncoming();
  await assert.rejects(fetch(url));
});

test("tells both sides when the source file cannot be read", async (t) => {
  t.mock.method(console, "error", () => {});
  const [a, b] = link();
  const file = randomFile(1000);
  file.slice = () => ({ arrayBuffer: () => Promise.reject(new Error("NotReadableError")) });
  a.transfer.offer(file);
  await requested(b);
  b.transfer.accept();
  await Promise.all([outgoingIs(a, "failed"), incomingIs(b, "failed")]);
});

test("cleanFileName removes tricks that disguise a file", () => {
  assert.equal(cleanFileName("invoice\u202Efdp.exe"), "invoice_fdp.exe");
  assert.equal(cleanFileName("../../etc/passwd"), ".._.._etc_passwd");
  assert.equal(cleanFileName("C:\\a\u0000b\n.txt"), "C:_a_b_.txt");
  assert.equal(cleanFileName("résumé 👨‍👩‍👧 (1).pdf"), "résumé 👨‍👩‍👧 (1).pdf");
  assert.equal(cleanFileName("a".repeat(500) + ".exe").length, 255);
  assert.ok(cleanFileName("a".repeat(500) + ".exe").endsWith(".exe"));
  assert.equal(cleanFileName("  "), "file");
});
