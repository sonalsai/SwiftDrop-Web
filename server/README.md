# SwiftDrop Web - Server

The signaling server for SwiftDrop, built with Node.js and WebSockets. It acts as the intermediary to establish WebRTC connections between peers.

## 📂 Project Structure

```
server/
├── index.js               # Main entry point (HTTP & WebSocket server)
├── index.test.js          # Tests
├── package.json           # Dependencies (ws, pino)
└── .gitignore             # Git ignore rules
```

## 🏗️ Implementation Details

### Core Technologies

- **Node.js**: Server-side runtime.
- **ws**: Lightweight and fast WebSocket implementation.
- **Pino**: Low-overhead structured logger.

### Signaling Logic (`index.js`)

The server does not relay the actual files. It only relays the **signaling data** required to establish a direct Peer-to-Peer connection.

- **Rooms** hold exactly two clients. The server picks a random code, which works once and expires after 10 minutes.
- **Limits** cover message size, message count, connections and wrong codes. Invalid clients are dropped without affecting anyone else.
- **Health check**: `GET /` answers `Signaling Server Running`. The client also uses it to keep the server awake on hosts that sleep, such as Render's free tier.

Messages and limits are documented in [ARCHITECTURE.md](../ARCHITECTURE.md#message-flow--signaling).

## 🚀 Development

### Prerequisites

- Node.js 22.12 or newer

### Scripts

- `npm run dev`: Starts the server and restarts it when files change (default port 3001).
- `npm start`: Starts the production server using `node`.
- `npm test`: Runs the tests.

### Configuration

Set these as environment variables. All are optional, but set `ALLOWED_ORIGINS` and `TRUST_PROXY` in production.

| Variable          | Default | Purpose                                                                                                |
| ----------------- | ------- | ------------------------------------------------------------------------------------------------------ |
| `PORT`            | `3001`  | Port to listen on                                                                                      |
| `ALLOWED_ORIGINS` | any     | Comma-separated sites that may connect, such as `https://swiftdrop.example.com`. No trailing slash     |
| `TRUST_PROXY`     | `0`     | Number of proxies in front of the server. See below                                                    |
| `TURN_URLS`       | none    | Comma-separated TURN addresses, such as `turn:turn.example.com:3478`                                   |
| `TURN_SECRET`     | none    | Secret shared with the TURN server (coturn: `use-auth-secret` and `static-auth-secret`)                |
| `LOG_LEVEL`       | `info`  | `debug` also logs the IP address of every connection attempt                                           |

#### Finding the right `TRUST_PROXY`

Hosts such as Render put proxies in front of your server. With `0`, every visitor appears to come from the proxy, so all users share one rate limit. With a number that is too high, attackers can fake their address.

1. Deploy with `LOG_LEVEL=debug` and open the site from a device whose public IP address you know.
2. Start sending a file and find `forwardedFor` in the "Connection attempt" log line.
3. Count from the right to your address, starting at 1. That is the value: for `your-ip, 10.0.0.1` it is `2`.
4. Remove `LOG_LEVEL`.
