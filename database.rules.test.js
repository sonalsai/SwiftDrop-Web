// Runs against the local database emulator: npm run test:rules
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const PROJECT = "demo-swiftdrop";
const NOW = { ".sv": "timestamp" };
const MINUTE = 60_000;

const base64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

// The emulator accepts unsigned tokens, so a test can be anyone.
const tokenFor = (uid) => {
  const iat = Math.floor(Date.now() / 1000);
  const claims = { sub: uid, user_id: uid, iat, exp: iat + 3600, aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}` };
  return `${base64({ alg: "none", typ: "JWT" })}.${base64({ ...claims, firebase: { sign_in_provider: "anonymous" } })}.`;
};

const request = async (method, path, value, headers, auth = "") => {
  const body = value === undefined ? undefined : JSON.stringify(value);
  const res = await fetch(`http://${HOST}/${path}.json?ns=${PROJECT}-default-rtdb${auth}`, { method, body, headers });
  return { allowed: res.ok, status: res.status, body: await res.json() };
};
const as = (uid) => {
  const auth = uid ? `&auth=${tokenFor(uid)}` : "";
  return {
    read: (path) => request("GET", path, undefined, {}, auth),
    write: (path, value) => request("PUT", path, value, {}, auth),
    remove: (path) => request("DELETE", path, undefined, {}, auth),
  };
};
const admin = (method, path, value) => request(method, path, value, { Authorization: "Bearer owner" });

const host = as("host");
const guest = as("guest");
const stranger = as("stranger");
const nobody = as(null);
const room = (changes) => ({ host: "host", createdAt: NOW, ...changes });

const allowed = async (attempt) => assert.equal((await attempt).allowed, true);
const denied = async (attempt) => {
  const { status, body } = await attempt;
  assert.deepEqual({ status, body }, { status: 401, body: { error: "Permission denied" } });
};

const openRoom = () => allowed(host.write("rooms/ABC123", room()));
const pair = async () => {
  await openRoom();
  await allowed(guest.write("rooms/ABC123/guest", "guest"));
};

beforeEach(async () => assert.ok((await admin("DELETE", "")).allowed));

test("anyone signed in can open a room, and only as themselves", async () => {
  await denied(nobody.write("rooms/ABC123", room()));
  await denied(stranger.write("rooms/ABC123", room()));
  await openRoom();
});

test("a room needs a proper code, the server's time and nothing else", async () => {
  for (const code of ["ABC12", "ABC1234", "abc123", "ABC-12"]) await denied(host.write(`rooms/${code}`, room()));
  await denied(host.write("rooms/ABC123", room({ createdAt: Date.now() + 60 * MINUTE })));
  await denied(host.write("rooms/ABC123", { host: "host" }));
  await denied(host.write("rooms/ABC123", room({ guest: "guest" })));
  await denied(host.write("rooms/ABC123", room({ note: "hello" })));
  await denied(host.write("anything", "hello"));
});

test("nobody can take over or change a room that is in use", async () => {
  await openRoom();
  await denied(stranger.write("rooms/ABC123", { host: "stranger", createdAt: NOW }));
  await denied(stranger.write("rooms/ABC123/host", "stranger"));
  await denied(host.write("rooms/ABC123/createdAt", NOW));
});

test("one guest can join, once", async () => {
  await openRoom();
  await denied(nobody.write("rooms/ABC123/guest", "guest"));
  await denied(guest.write("rooms/ABC123/guest", "stranger"));
  await allowed(guest.write("rooms/ABC123/guest", "guest"));
  await denied(stranger.write("rooms/ABC123/guest", "stranger"));
  await denied(guest.remove("rooms/ABC123/guest"));
});

test("a missing, full or expired code all look the same", async () => {
  await denied(guest.write("rooms/ZZZZZZ/guest", "guest"));
  await pair();
  await denied(stranger.write("rooms/ABC123/guest", "stranger"));
  await admin("PUT", "rooms/OLD123", { host: "host", createdAt: Date.now() - 11 * MINUTE });
  await denied(guest.write("rooms/OLD123/guest", "guest"));
  await admin("PUT", "rooms/NEW123", { host: "host", createdAt: Date.now() - 9 * MINUTE });
  await allowed(guest.write("rooms/NEW123/guest", "guest"));
});

test("an expired code can be used again", async () => {
  await admin("PUT", "rooms/ABC123", { host: "old", createdAt: Date.now() - 11 * MINUTE });
  await denied(stranger.write("rooms/ABC123/createdAt", NOW));
  await openRoom();
  await admin("PUT", "rooms/ABC123", { host: "old", guest: "older", createdAt: Date.now() - 11 * MINUTE });
  await openRoom();
  assert.equal((await host.read("rooms/ABC123/guest")).body, null);
});

test("only the two members can read a room, and nobody can list rooms", async () => {
  await pair();
  await allowed(host.read("rooms/ABC123"));
  await allowed(guest.read("rooms/ABC123"));
  await denied(stranger.read("rooms/ABC123"));
  await denied(nobody.read("rooms/ABC123"));
  // A missing room must not answer differently, or codes could be probed.
  await denied(stranger.read("rooms/ZZZZZZ"));
  await denied(nobody.read("rooms/ZZZZZZ"));
  await denied(stranger.remove("rooms/ZZZZZZ"));
  await denied(nobody.remove("rooms/ZZZZZZ"));
  await denied(host.read("rooms"));
  await denied(host.read(""));
});

test("each member writes only their own messages, after the guest has joined", async () => {
  await openRoom();
  await denied(host.write("rooms/ABC123/fromHost/0", "early"));
  await allowed(guest.write("rooms/ABC123/guest", "guest"));
  await allowed(host.write("rooms/ABC123/fromHost/0", "offer"));
  await allowed(guest.write("rooms/ABC123/fromGuest/0", "answer"));
  await denied(host.write("rooms/ABC123/fromGuest/1", "forged"));
  await denied(guest.write("rooms/ABC123/fromHost/1", "forged"));
  await denied(stranger.write("rooms/ABC123/fromGuest/1", "forged"));
  await denied(nobody.write("rooms/ABC123/fromGuest/1", "forged"));
});

test("messages are short text, limited in number and can't be changed", async () => {
  await pair();
  await allowed(host.write("rooms/ABC123/fromHost/99", "x".repeat(10_000)));
  await denied(host.write("rooms/ABC123/fromHost/99", "changed"));
  await denied(host.remove("rooms/ABC123/fromHost/99"));
  await denied(host.write("rooms/ABC123/fromHost/1", "x".repeat(10_001)));
  await denied(host.write("rooms/ABC123/fromHost/1", { nested: "x" }));
  await denied(host.write("rooms/ABC123/fromHost/1", 5));
  await denied(host.write("rooms/ABC123/fromHost/100", "too many"));
  await denied(host.write("rooms/ABC123/fromHost/-Nabc", "too many"));
});

test("either member can close the room, and nobody else", async () => {
  for (const member of [host, guest]) {
    await pair();
    await denied(stranger.remove("rooms/ABC123"));
    await denied(nobody.remove("rooms/ABC123"));
    await allowed(member.remove("rooms/ABC123"));
    await denied(guest.write("rooms/ABC123/guest", "guest"));
  }
});
