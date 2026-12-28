process.env.LOG_LEVEL = "silent";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { once } = require("node:events");
const WebSocket = require("ws");
const { createSignalingServer, clientIp, iceServers } = require("./index");

// Starts a real server on a free port and closes it when the test ends.
async function start(t, options) {
    const server = createSignalingServer(options);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.shutdown());
    return `ws://127.0.0.1:${server.address().port}`;
}

async function connect(url, options) {
    const ws = new WebSocket(url, options);
    const inbox = [];
    const waiting = [];
    ws.on("message", (raw) => {
        const msg = JSON.parse(raw);
        waiting.length ? waiting.shift()(msg) : inbox.push(msg);
    });
    ws.closed = new Promise((resolve) => ws.on("close", resolve));
    ws.inbox = inbox;
    ws.say = (msg) => ws.send(typeof msg === "string" ? msg : JSON.stringify(msg));
    ws.next = () =>
        inbox.length
            ? Promise.resolve(inbox.shift())
            : new Promise((resolve, reject) => {
                  const timer = setTimeout(() => reject(new Error("no message arrived")), 1000);
                  waiting.push((msg) => (clearTimeout(timer), resolve(msg)));
              });
    await new Promise((resolve, reject) => ws.on("open", resolve).on("error", reject));
    return ws;
}

async function pair(url) {
    const host = await connect(url);
    host.say({ type: "create" });
    const { room } = await host.next();
    const guest = await connect(url);
    guest.say({ type: "join", room });
    assert.equal((await guest.next()).type, "joined");
    assert.equal((await host.next()).type, "peer-joined");
    return { host, guest, room };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

test("pairs two clients by code and relays signaling between them", async (t) => {
    const { host, guest, room } = await pair(await start(t));
    assert.match(room, /^[0-9A-Z]{6}$/);

    host.say({ type: "offer", payload: { sdp: "o" } });
    assert.deepEqual(await guest.next(), { type: "offer", payload: { sdp: "o" } });
    guest.say({ type: "answer", payload: { sdp: "a" } });
    assert.deepEqual(await host.next(), { type: "answer", payload: { sdp: "a" } });
    guest.say({ type: "ice", payload: null });
    assert.deepEqual(await host.next(), { type: "ice", payload: null });
});

test("tells the client when a code does not exist", async (t) => {
    const guest = await connect(await start(t));
    guest.say({ type: "join", room: "ZZZZZ9" });
    assert.deepEqual(await guest.next(), { type: "error", error: "not-found" });
});

test("refuses a third client and never shows it the pair's traffic", async (t) => {
    const url = await start(t);
    const { host, guest, room } = await pair(url);
    const intruder = await connect(url);
    intruder.say({ type: "join", room });
    assert.deepEqual(await intruder.next(), { type: "error", error: "not-found" });

    host.say({ type: "offer", payload: "secret" });
    await guest.next();
    await settle();
    assert.deepEqual(intruder.inbox, []);
});

for (const bad of ["null", "42", '"text"', "[]", "{not json", '{"type":"nope"}', '{"type":"__proto__"}']) {
    test(`drops only the sender of ${bad}`, async (t) => {
        const url = await start(t);
        const { host, guest } = await pair(url);
        const attacker = await connect(url);
        attacker.say(bad);
        assert.equal(await attacker.closed, 1008);

        host.say({ type: "offer", payload: 1 });
        assert.equal((await guest.next()).payload, 1);
    });
}

test("rejects room codes that are not strings", async (t) => {
    const guest = await connect(await start(t));
    guest.say({ type: "join", room: { toString: "x" } });
    assert.deepEqual(await guest.next(), { type: "error", error: "not-found" });
});

test("drops a client that sends an oversized message", async (t) => {
    const ws = await connect(await start(t));
    ws.say({ type: "offer", payload: "x".repeat(100 * 1024) });
    assert.equal(await ws.closed, 1009);
});

test("drops a client that floods the server", async (t) => {
    const { host } = await pair(await start(t, { messagesPerConnection: 5 }));
    for (let i = 0; i < 10; i++) host.say({ type: "ice", payload: i });
    assert.equal(await host.closed, 1008);
});

test("retires the code and tells the other side when one leaves", async (t) => {
    const url = await start(t);
    const { host, guest, room } = await pair(url);
    guest.close();
    assert.deepEqual(await host.next(), { type: "peer-left" });

    const late = await connect(url);
    late.say({ type: "join", room });
    assert.deepEqual(await late.next(), { type: "error", error: "not-found" });
});

test("expires a code nobody used", async (t) => {
    const host = await connect(await start(t, { roomTtlMs: 50 }));
    host.say({ type: "create" });
    await host.next();
    assert.deepEqual(await host.next(), { type: "error", error: "expired" });
    await host.closed;
});

test("stops one address from guessing codes, even with new connections", async (t) => {
    const url = await start(t, { failedJoinsPerIp: 3 });
    const host = await connect(url);
    host.say({ type: "create" });
    const { room } = await host.next();
    for (let i = 0; i < 3; i++) {
        const guesser = await connect(url);
        guesser.say({ type: "join", room: "ZZZZZ9" });
        assert.equal((await guesser.next()).error, "not-found");
        guesser.close();
        await guesser.closed;
    }
    const guesser = await connect(url);
    guesser.say({ type: "join", room });
    assert.deepEqual(await guesser.next(), { type: "error", error: "rate-limited" });
});

test("lets an address try again after the guessing window", async (t) => {
    const url = await start(t, { failedJoinsPerIp: 1, failedJoinWindowMs: 50 });
    const guest = await connect(url);
    guest.say({ type: "join", room: "ZZZZZ9" });
    await guest.next();
    await settle();
    guest.say({ type: "join", room: "ZZZZZ9" });
    assert.equal((await guest.next()).error, "not-found");
});

test("limits open connections per address and frees them on close", async (t) => {
    const url = await start(t, { connectionsPerIp: 1 });
    const first = await connect(url);
    await assert.rejects(connect(url), /429/);
    first.close();
    await first.closed;
    await settle();
    await connect(url);
});

test("only accepts browsers from allowed origins", async (t) => {
    const url = await start(t, { allowedOrigins: ["https://swiftdrop.example"] });
    await assert.rejects(connect(url, { origin: "https://evil.example" }), /403/);
    await assert.rejects(connect(url), /403/);
    await connect(url, { origin: "https://swiftdrop.example" });
});

test("drops clients that stop answering pings", async (t) => {
    const url = await start(t, { heartbeatMs: 40 });
    const alive = await connect(url);
    const dead = await connect(url, { autoPong: false });
    await dead.closed;
    assert.equal(alive.readyState, WebSocket.OPEN);
});

test("clientIp ignores forwarded addresses a client could forge", () => {
    const req = (xff, remoteAddress = "10.0.0.1") => ({
        headers: xff ? { "x-forwarded-for": xff } : {},
        socket: { remoteAddress },
    });
    assert.equal(clientIp(req("6.6.6.6"), 0), "10.0.0.1");
    assert.equal(clientIp(req("6.6.6.6, 1.2.3.4"), 1), "1.2.3.4");
    assert.equal(clientIp(req("6.6.6.6, 1.2.3.4, 10.0.0.9"), 2), "1.2.3.4");
    assert.equal(clientIp(req(undefined), 1), "10.0.0.1");
    assert.equal(clientIp(req("1.2.3.4"), 3), "10.0.0.1");
    assert.equal(clientIp(req(undefined, "::ffff:1.2.3.4"), 0), "1.2.3.4");
});

test("clientIp treats one IPv6 /64 network as one address", () => {
    const req = (remoteAddress) => ({ headers: {}, socket: { remoteAddress } });
    assert.equal(clientIp(req("2001:db8:1:2:aaaa::1"), 0), clientIp(req("2001:db8:1:2:bbbb::2"), 0));
    assert.equal(clientIp(req("2001:db8::1"), 0), clientIp(req("2001:db8:0:0:5::"), 0));
    assert.notEqual(clientIp(req("2001:db8:1:2::1"), 0), clientIp(req("2001:db8:1:3::1"), 0));
});

test("iceServers hands out short-lived TURN credentials only when configured", () => {
    assert.equal(iceServers({}).length, 1);
    const [, turn] = iceServers({ TURN_URLS: "turn:a:3478,turns:a:5349", TURN_SECRET: "s3cret" });
    assert.deepEqual(turn.urls, ["turn:a:3478", "turns:a:5349"]);
    const expiresIn = Number(turn.username) - Date.now() / 1000;
    assert.ok(expiresIn > 0 && expiresIn <= 6 * 3600);
    const expected = crypto.createHmac("sha1", "s3cret").update(turn.username).digest("base64");
    assert.equal(turn.credential, expected);
    assert.ok(!JSON.stringify(turn).includes("s3cret"));
});
