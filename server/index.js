const http = require("http");
const crypto = require("crypto");
const WebSocket = require("ws");
const pino = require("pino");

const logger = pino({ level: process.env.LOG_LEVEL || "info" });

const CODE_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const CODE_LENGTH = 6;
const RELAYED = ["offer", "answer", "ice"];

const DEFAULTS = {
    allowedOrigins: [], // empty = any origin
    trustProxy: 0, // reverse proxies in front of this server that append to X-Forwarded-For
    roomTtlMs: 10 * 60 * 1000,
    heartbeatMs: 30 * 1000,
    maxPayload: 64 * 1024,
    messagesPerConnection: 200, // pairing needs about 20
    maxConnections: 5000,
    connectionsPerIp: 30,
    failedJoinsPerIp: 10,
    failedJoinWindowMs: 60 * 1000,
};

function createSignalingServer(options = {}) {
    const config = { ...DEFAULTS, ...options };
    const rooms = new Map(); // code -> { members: [host, guest?], timer }
    // ponytail: in-memory, so limits and rooms are per process. Move to Redis to run several instances.
    const clients = new Map(); // ip -> { open, failedJoins, windowEnds }
    let warnedAboutProxy = false;

    const server = http.createServer((req, res) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("X-Content-Type-Options", "nosniff");
        const found = req.method === "GET" && req.url === "/";
        res.writeHead(found ? 200 : 404, { "Content-Type": "text/plain" });
        res.end(found ? "Signaling Server Running" : undefined);
    });

    const wss = new WebSocket.Server({ noServer: true, maxPayload: config.maxPayload });

    server.on("upgrade", (req, socket, head) => {
        socket.on("error", () => socket.destroy());
        const refuse = (status) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);

        if (config.allowedOrigins.length && !config.allowedOrigins.includes(req.headers.origin)) {
            return refuse("403 Forbidden");
        }
        const ip = clientIp(req, config.trustProxy);
        const forwardedFor = req.headers["x-forwarded-for"];
        logger.debug({ ip, forwardedFor }, "Connection attempt");
        if (forwardedFor && !config.trustProxy && !warnedAboutProxy) {
            warnedAboutProxy = true;
            logger.warn("Behind a proxy but TRUST_PROXY is not set: all users share one rate limit (see README)");
        }
        if (wss.clients.size >= config.maxConnections || (clients.get(ip)?.open ?? 0) >= config.connectionsPerIp) {
            logger.warn({ ip }, "Too many connections");
            return refuse("429 Too Many Requests");
        }
        wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, ip));
    });

    function onConnection(ws, ip) {
        if (!clients.has(ip)) clients.set(ip, { open: 0, failedJoins: 0, windowEnds: 0 });
        const client = clients.get(ip);
        client.open++;
        ws.alive = true;
        let messages = 0;

        ws.on("pong", () => (ws.alive = true));
        ws.on("error", (err) => logger.warn({ ip, err: err.message }, "WebSocket error"));
        ws.on("close", () => {
            client.open--;
            closeRoom(ws, { type: "peer-left" });
        });
        ws.on("message", (raw, isBinary) => {
            if (ws.readyState !== WebSocket.OPEN) return; // already being dropped
            if (++messages > config.messagesPerConnection) return ws.close(1008, "Too many messages");
            const msg = isBinary ? null : parse(raw);
            if (msg?.type === "create") createRoom(ws);
            else if (msg?.type === "join") joinRoom(ws, msg.room, client);
            else if (RELAYED.includes(msg?.type)) send(peerOf(ws), { type: msg.type, payload: msg.payload });
            else ws.close(1008, "Bad message");
        });
    }

    function createRoom(ws) {
        if (ws.room) return;
        let code;
        do {
            code = Array.from({ length: CODE_LENGTH }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join("");
        } while (rooms.has(code));
        const timer = setTimeout(() => {
            send(ws, { type: "error", error: "expired" });
            closeRoom(ws, { type: "error", error: "expired" });
            ws.close();
        }, config.roomTtlMs);
        ws.room = code;
        rooms.set(code, { members: [ws], timer });
        send(ws, { type: "created", room: code });
    }

    function joinRoom(ws, code, client) {
        if (ws.room) return;
        if (Date.now() >= client.windowEnds) {
            client.failedJoins = 0;
            client.windowEnds = Date.now() + config.failedJoinWindowMs;
        }
        if (client.failedJoins >= config.failedJoinsPerIp) {
            return send(ws, { type: "error", error: "rate-limited" });
        }
        // A full room looks the same as a missing one, so guessing reveals nothing.
        const room = rooms.get(code);
        if (room?.members.length !== 1) {
            client.failedJoins++;
            return send(ws, { type: "error", error: "not-found" });
        }
        ws.room = code;
        room.members.push(ws);
        room.timer.refresh();
        const servers = iceServers();
        send(ws, { type: "joined", iceServers: servers });
        send(room.members[0], { type: "peer-joined", iceServers: servers });
    }

    const peerOf = (ws) => rooms.get(ws.room)?.members.find((member) => member !== ws);

    // Codes are single use: the room goes as soon as either side leaves.
    function closeRoom(ws, notice) {
        const room = rooms.get(ws.room);
        if (!room) return;
        clearTimeout(room.timer);
        send(peerOf(ws), notice);
        rooms.delete(ws.room);
        for (const member of room.members) member.room = null;
    }

    const heartbeat = setInterval(() => {
        for (const ws of wss.clients) {
            if (!ws.alive) {
                ws.terminate();
                continue;
            }
            ws.alive = false;
            ws.ping();
        }
        for (const [ip, client] of clients) {
            if (client.open === 0 && Date.now() >= client.windowEnds) clients.delete(ip);
        }
    }, config.heartbeatMs);

    server.shutdown = () => {
        clearInterval(heartbeat);
        for (const room of rooms.values()) clearTimeout(room.timer);
        for (const ws of wss.clients) ws.terminate();
        server.close();
    };
    return server;
}

function parse(raw) {
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function send(ws, message) {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
}

// Only the last `hops` X-Forwarded-For entries were written by our own proxies; anything before them can be forged.
function clientIp(req, hops) {
    const forwarded = (req.headers["x-forwarded-for"] ?? "").split(",");
    const ip = (hops > 0 && forwarded.at(-hops)?.trim()) || req.socket.remoteAddress || "unknown";
    if (/^(::ffff:)?\d+\.\d+\.\d+\.\d+$/i.test(ip)) return ip.replace(/^::ffff:/i, "");
    if (!ip.includes(":")) return ip;
    // One IPv6 customer usually controls a whole /64, so count that as one address.
    const [head, tail = ""] = ip.split("::");
    const start = head.split(":").filter(Boolean);
    const end = tail.split(":").filter(Boolean);
    const zeros = ip.includes("::") ? Array(Math.max(0, 8 - start.length - end.length)).fill("0") : [];
    return [...start, ...zeros, ...end].slice(0, 4).join(":");
}

// TURN credentials expire, so nobody can lift them from the page and use the relay for good.
// Works with coturn's `use-auth-secret` mode, which requires HMAC-SHA1.
function iceServers(env = process.env) {
    const servers = [{ urls: "stun:stun.l.google.com:19302" }];
    if (env.TURN_URLS && env.TURN_SECRET) {
        const username = String(Math.floor(Date.now() / 1000) + 6 * 60 * 60);
        const credential = crypto.createHmac("sha1", env.TURN_SECRET).update(username).digest("base64");
        servers.push({ urls: env.TURN_URLS.split(","), username, credential });
    }
    return servers;
}

module.exports = { createSignalingServer, clientIp, iceServers };

if (require.main === module) {
    const port = process.env.PORT || 3001;
    const allowedOrigins = (process.env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
    const trustProxy = Number(process.env.TRUST_PROXY) || 0;
    if (!allowedOrigins.length) logger.warn("ALLOWED_ORIGINS is not set: any website can use this server");
    createSignalingServer({ allowedOrigins, trustProxy }).listen(port, () => {
        logger.info({ port, allowedOrigins, trustProxy }, "Signaling server listening");
    });
}
