# SwiftDrop-Web: Complete Architecture & Workflow Documentation

## Table of Contents

- [System Overview](#system-overview)
- [Technology Stack](#technology-stack)
- [Architecture Diagram](#architecture-diagram)
- [Components Deep Dive](#components-deep-dive)
  - [Root Structure](#root-structure)
  - [Client Application](#client-application)
  - [Server (Signaling Server)](#server-signaling-server)
- [Protocols & APIs](#protocols--apis)
  - [WebRTC](#webrtc)
  - [WebSocket](#websocket)
  - [ICE, STUN, TURN](#ice-stun-turn)
  - [SDP (Session Description Protocol)](#sdp-session-description-protocol)
- [Complete Workflow](#complete-workflow)
  - [Connection Establishment](#connection-establishment)
  - [File Transfer Process](#file-transfer-process)
- [Message Flow & Signaling](#message-flow--signaling)
- [Data Structures](#data-structures)
- [Security & Privacy](#security--privacy)
- [Performance Considerations](#performance-considerations)
- [Error Handling](#error-handling)

---

## System Overview

**SwiftDrop-Web** is a peer-to-peer (P2P) file sharing application that enables direct browser-to-browser file transfers without uploading files to a server. It leverages WebRTC technology for P2P connections and uses a lightweight WebSocket signaling server for connection coordination.

### Key Features

- **Direct P2P File Transfer**: Files transfer directly between browsers
- **No File Storage**: Files never touch the server (privacy-first)
- **Single-Use Codes**: 6-character room codes, retired as soon as two devices connect
- **Check Number**: The sender confirms who connected before anything is sent
- **Real-time Progress**: Live transfer progress tracking
- **Accept/Reject Flow**: Receiver can accept or reject file offers, and either side can cancel
- **Cross-Platform**: Works on any modern browser

### High-Level Architecture

```
┌─────────────┐                      ┌─────────────┐
│   Sender    │                      │  Receiver   │
│  (Browser)  │                      │  (Browser)  │
└──────┬──────┘                      └──────┬──────┘
       │                                    │
       │   ┌──────────────────────────┐    │
       ├───┤  WebSocket Signaling     │◄───┤
       │   │  Server (Coordination)   │    │
       │   └──────────────────────────┘    │
       │                                    │
       │  ════════════════════════════════ │
       └──► Direct P2P Data Channel   ◄────┘
            (WebRTC - File Transfer)
```

---

## Technology Stack

### Client Application

```json
{
  "framework": "React 19.3",
  "build_tool": "Vite 8.4",
  "ui_library": "Material UI 9.6",
  "styling": "@emotion/react + @emotion/styled",
  "routing": "react-router-dom 7.18",
  "core_apis": ["WebRTC API", "WebSocket API", "File API"]
}
```

### Server (Signaling)

```json
{
  "runtime": "Node.js",
  "websocket": "ws 8.23",
  "logging": "pino 10.4 (pino-pretty 13.2 in development)",
  "http": "Node.js built-in http module"
}
```

### Protocols

- **WebRTC** (Real-Time Communication)
- **WebSocket** (Signaling Channel)
- **STUN** (NAT Traversal)
- **ICE** (Interactive Connectivity Establishment)
- **SDP** (Session Description Protocol)
- **SCTP** (Stream Control Transmission Protocol - underlying data channel)

---

## Architecture Diagram

### System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         ROOT PROJECT                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────┐         ┌─────────────────────────┐  │
│  │                      │         │                         │  │
│  │   CLIENT (Vite App)  │         │   SERVER (Node.js)      │  │
│  │                      │         │                         │  │
│  │  ┌────────────────┐  │         │  ┌──────────────────┐   │  │
│  │  │   src/         │  │         │  │   index.js       │   │  │
│  │  │   ├─ modules/  │  │         │  │   (WebSocket)    │   │  │
│  │  │   ├─ shared/   │  │         │  └──────────────────┘   │  │
│  │  │   ├─ layouts/  │  │         │                         │  │
│  │  │   ├─ routes/   │  │         │  ┌──────────────────┐   │  │
│  │  │   └─ styles/   │  │         │  │   Rooms Map      │   │  │
│  │  └────────────────┘  │         │  │   code → members │   │  │
│  │                      │         │  └──────────────────┘   │  │
│  └──────────────────────┘         └─────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

External Services:
┌─────────────────────────────────┐
│  STUN: stun.l.google.com:19302  │  (Google STUN Server)
└─────────────────────────────────┘
```

### Client Application Structure

```
client/
├── src/
│   ├── main.jsx                    # Application entry point
│   ├── core/
│   │   └── theme.js                # MUI theme configuration
│   ├── layouts/
│   │   └── MainLayout.jsx          # Main app layout wrapper
│   ├── routes/
│   │   └── Router.jsx              # React Router configuration
│   ├── modules/                    # Feature modules (pages)
│   │   ├── Home/
│   │   │   └── Home.jsx            # Main home page
│   │   ├── Profile/
│   │   └── History/
│   ├── shared/                     # Shared utilities & components
│   │   ├── hooks/
│   │   │   └── useWebRTC.js        # React state for the current session
│   │   ├── webrtc/                 # ⭐ Core logic, no React
│   │   │   ├── session.js          # Pairing, connection and disconnect
│   │   │   ├── fileTransfer.js     # File protocol over the data channel
│   │   │   └── checkCode.js        # Check number shown on both screens
│   │   └── components/
│   │       ├── Navbar/
│   │       ├── HeroSection/
│   │       ├── FileUploadZone/     # Drag-drop file upload
│   │       ├── ConnectionArea/     # Opens the join dialog
│   │       ├── SendDialog/         # Sender progress dialog
│   │       ├── ReceiveDialog/      # Receiver progress dialog
│   │       ├── WaitingDialog/      # Host: code, then check number
│   │       └── ConnectionDialog/   # Guest: enter code, then check number
│   └── styles/
│       └── index.css               # Global styles
├── index.html                      # HTML entry point
├── vite.config.js                  # Vite configuration
└── package.json                    # Dependencies
```

---

## Components Deep Dive

### Root Structure

The root project contains two independent applications:

#### `/client`

- **Type**: Single Page Application (SPA)
- **Purpose**: User interface for file sharing
- **Deployment**: Static hosting (Vercel, Netlify, etc.)
- **Environment**: Browser

#### `/server`

- **Type**: WebSocket signaling server
- **Purpose**: Coordinate peer connections (NOT file transfer)
- **Deployment**: Node.js hosting (Render, Railway, etc.)
- **Environment**: Server-side Node.js

---

### Client Application

#### 1. **Entry Point** (`main.jsx`)

```javascript
// Bootstraps React application
import React from "react";
import ReactDOM from "react-dom/client";
import Router from "./routes/Router";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>
);
```

#### 2. **Core logic** (`shared/webrtc/` and `useWebRTC.js`)

| File              | Responsibility                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `session.js`      | One connection to one device, from code to disconnect. Owns the WebSocket, the `RTCPeerConnection` and the timeout. Never reused.   |
| `fileTransfer.js` | Offers, accepts, sends, receives and cancels files over the data channel. Treats everything from the peer as untrusted.             |
| `checkCode.js`    | Derives the check number from the two certificate fingerprints.                                                                     |
| `useWebRTC.js`    | Exposes the current session to React and ends it when the page closes.                                                              |

There is one way to end a session: `end()` in `session.js`. Disconnecting, errors, timeouts and closing the tab all go through it, and the next connection starts from a new session.

`useWebRTC()` returns:

| Value                                       | Meaning                                                                                 |
| ------------------------------------------- | --------------------------------------------------------------------------------------- |
| `phase`                                     | `idle`, `starting`, `waiting`, `connecting`, `verifying` or `connected`                 |
| `isHost`, `roomCode`, `checkCode`, `error`  | Details of the current connection                                                       |
| `outgoing`                                  | `null` or `{ name, status, progress, message }`                                         |
| `incoming`                                  | `null` or `{ name, size, status, progress, message, url }`                              |
| `createRoom()`, `joinRoom(code)`            | Start a session as host or guest                                                        |
| `confirmPeer()`, `disconnect()`             | Host accepts the check number; either side hangs up                                     |
| `sendFile(file)`, `acceptFile()`            | Offer a file; accept an offer                                                           |
| `closeOutgoing()`, `closeIncoming()`        | Close a transfer's dialog, which also cancels or declines it if it is not finished      |

#### 3. **UI Components**

| Component              | Role                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------- |
| `Home.jsx`             | Holds the selected file and decides which dialog is open                            |
| `FileUploadZone.jsx`   | Picks a file by click or drag and drop                                              |
| `ConnectionArea.jsx`   | Opens the join dialog                                                               |
| `ConnectionDialog.jsx` | Guest: enter the code, then read out the check number                               |
| `WaitingDialog.jsx`    | Host: share the code, then confirm the check number                                 |
| `SendDialog.jsx`       | Outgoing file: waiting, progress, result, cancel                                    |
| `ReceiveDialog.jsx`    | Incoming file: accept or decline, progress, download, cancel                        |

---

### Server (Signaling Server)

**File**: `server/index.js`

#### Purpose

The server is a **lightweight signaling server** that:

1. ✅ Manages WebSocket connections
2. ✅ Maintains room memberships
3. ✅ Relays signaling messages (SDP, ICE)
4. ❌ **Does NOT** handle file transfers
5. ❌ **Does NOT** store any file data

#### State

```javascript
rooms; // code -> { members: [host, guest?], timer }
clients; // IP address -> { open, failedJoins, windowEnds }
```

Both live in memory, so run a single instance. Several instances would need shared storage.

#### Lifecycle of a room

1. The host sends `create`. The server picks an unused random code and starts a 10-minute timer.
2. A guest sends `join` with the code. The room is now full, and both sides get `iceServers`.
3. The server relays `offer`, `answer` and `ice` between the two members only.
4. When either side leaves, the room is deleted and the other side gets `peer-left`. Clients leave as soon as the data channel opens, so a used code is dead within moments.

#### Limits

| Limit                           | Default    | When exceeded                      |
| ------------------------------- | ---------- | ---------------------------------- |
| Message size                    | 64 KB      | Connection closed (1009)           |
| Messages per connection         | 200        | Connection closed (1008)           |
| Malformed or unknown message    | none       | Connection closed (1008)           |
| Open connections per IP address | 30         | HTTP 429                           |
| Open connections in total       | 5000       | HTTP 429                           |
| Wrong codes per IP address      | 10 / min   | `rate-limited` error               |
| Unused code                     | 10 minutes | `expired` error, connection closed |
| No reply to a ping              | 30 seconds | Connection dropped                 |

They are set in `DEFAULTS` in `server/index.js`. An IPv6 /64 network counts as one address.

---

## Protocols & APIs

### WebRTC

**WebRTC (Web Real-Time Communication)** enables P2P communication in browsers.

#### Core APIs Used

##### 1. **RTCPeerConnection**

The main WebRTC interface representing a connection between peers.

```javascript
pc = new RTCPeerConnection({ iceServers }); // iceServers comes from the signaling server
```

**Configuration:**

- `iceServers`: Array of STUN/TURN servers for NAT traversal

**Key Methods:**

- `createOffer()` - Generate SDP offer
- `createAnswer()` - Generate SDP answer
- `setLocalDescription(sdp)` - Set local SDP
- `setRemoteDescription(sdp)` - Set peer's SDP
- `addIceCandidate(candidate)` - Add ICE candidate
- `createDataChannel(name, options)` - Create data channel (sender only)

**Event Handlers:**

- `onicecandidate` - ICE candidate discovered
- `ondatachannel` - Data channel received (receiver only)
- `onconnectionstatechange` - Connection state changed

**Connection States:**

```
new → connecting → connected → disconnected → closed
                     ↓
                   failed
```

##### 2. **RTCDataChannel**

Bidirectional data channel for arbitrary data (files, messages, etc.)

```javascript
// Sender creates
channel = pc.createDataChannel("file"); // ordered and reliable by default

// Receiver receives via ondatachannel
pc.ondatachannel = (event) => {
  channel = event.channel;
};
```

**Options:**

- `ordered: true` - Maintain packet order (essential for files)
- `maxRetransmits: N` - Retry failed packets N times
- `maxPacketLifeTime: ms` - Max time to retry packets

**Properties:**

- `readyState` - "connecting" | "open" | "closing" | "closed"
- `binaryType` - "blob" | "arraybuffer"
- `bufferedAmount` - Bytes queued but not sent

**Methods:**

- `send(data)` - Send string, Blob, ArrayBuffer, or ArrayBufferView
- `close()` - Close the channel

**Event Handlers:**

- `onopen` - Channel ready
- `onmessage` - Data received
- `onclose` - Channel closed
- `onerror` - Error occurred

**Data Types:**

```javascript
channel.send("string message"); // String
channel.send(JSON.stringify({ type: "data" })); // JSON
channel.send(arrayBuffer); // Binary (file chunks)
```

---

### WebSocket

**WebSocket** provides full-duplex communication channel over a single TCP connection.

SwiftDrop uses it only to pair two browsers. The client opens it in `session.js` and closes it as soon as the data channel is open. All messages are JSON and are listed under [Message Flow & Signaling](#message-flow--signaling).

---

### ICE, STUN, TURN

#### ICE (Interactive Connectivity Establishment)

**ICE** is a framework for discovering the best path to connect peers.

**ICE Candidate Types:**

| Type    | Description                           | Example                |
| ------- | ------------------------------------- | ---------------------- |
| `host`  | Local network address                 | `192.168.1.5:54321`    |
| `srflx` | Server reflexive (public IP via STUN) | `203.0.113.45:49152`   |
| `relay` | Relayed via TURN server               | `turn-server.com:3478` |

**ICE Gathering Process:**

```
RTCPeerConnection created
        ↓
setLocalDescription() called
        ↓
ICE gathering starts
        ↓
onicecandidate fires (multiple times)
        ↓
Send each candidate to peer via signaling
        ↓
Peer calls addIceCandidate()
        ↓
ICE negotiation completes
        ↓
onicecandidate fires with null (gathering complete)
```

**Candidate Priority:**

```
host (local) > srflx (STUN) > relay (TURN)
```

#### STUN (Session Traversal Utilities for NAT)

**STUN servers** help discover your public IP address and NAT type.

**How it works:**

```
Browser ──► STUN Server
         └─ "What's my public IP?"

STUN ──► Browser
      └─ "You're 203.0.113.45:49152"
```

**Configuration:**

```javascript
{
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];
}
```

**Free Public STUN Servers:**

- `stun.l.google.com:19302` (Google)
- `stun1.l.google.com:19302` (Google)
- `stun.stunprotocol.org:3478`

#### TURN (Traversal Using Relays around NAT)

**TURN servers** relay traffic when direct P2P fails (symmetric NATs, strict firewalls).

**When needed:**

- ~5-10% of connections require TURN
- Symmetric NAT configurations
- Enterprise firewalls blocking UDP

**Configuration:**

```javascript
{
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    {
      urls: "turn:turn-server.example.com:3478",
      username: "user",
      credential: "password",
    },
  ];
}
```

⚠️ **Note**: SwiftDrop uses only STUN until you provide a TURN server, either hosted or self-hosted. Set `TURN_URLS` and `TURN_SECRET` on the signaling server, which then gives each pair credentials that expire after 6 hours. This is the scheme behind coturn's `use-auth-secret` option. Never put fixed TURN credentials in the client: anyone could copy them from the page.

---

### SDP (Session Description Protocol)

**SDP** describes multimedia communication sessions. In SwiftDrop, it describes the data channel configuration.

#### SDP Offer/Answer Exchange

```
Sender                           Receiver
  ├─ createOffer()
  ├─ setLocalDescription(offer)
  ├─ send offer via WebSocket ──►│
  │                               ├─ setRemoteDescription(offer)
  │                               ├─ createAnswer()
  │                               ├─ setLocalDescription(answer)
  │◄── send answer via WebSocket─┤
  ├─ setRemoteDescription(answer)
  │
  └─ Connection established
```

#### SDP Structure

```javascript
{
    type: "offer" | "answer",
    sdp: "v=0\r\n
          o=- 123456789 2 IN IP4 127.0.0.1\r\n
          s=-\r\n
          t=0 0\r\n
          a=group:BUNDLE 0\r\n
          a=msid-semantic: WMS\r\n
          m=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n
          ..."
}
```

**Key SDP Lines:**

- `v=0` - Protocol version
- `o=...` - Session origin
- `m=application` - Media type (data channel)
- `a=ice-ufrag` - ICE credentials
- `a=fingerprint` - DTLS certificate fingerprint
- `a=sctp-port` - SCTP port for data channel

---

## Complete Workflow

### Connection Establishment

```
HOST (sender)                  SIGNALING SERVER                GUEST (receiver)
     │                                │                               │
     ├─ create ──────────────────────►│                               │
     │◄───────────── created { room } ┤                               │
     │  shows the code                │                               │
     │                                │◄────────────── join { room } ─┤
     │◄── peer-joined { iceServers } ─┼─ joined { iceServers } ──────►│
     │                                │                               │
     ├─ offer ────────────────────────┼──────────────────────────────►│
     │◄───────────────────────────────┼────────────────────── answer ─┤
     │◄─ ice ─────────────────────────┼───────────────────────── ice ►│
     │                                │                               │
     │◄══════════════ data channel open (direct, encrypted) ═════════►│
     ├─ closes WebSocket              │              closes WebSocket ┤
     │                                                                │
     │  both screens show the same check number                       │
     ├─ "It matches" ═══════════════ verified ═══════════════════════►│
```

If the data channel is not open within 30 seconds, both sides give up and say so.

### File Transfer Process

```
SENDER                                                          RECEIVER
  ├─ file-offer { id, filename, size } ════════════════════════════►│  asks the user
  │◄═════════════════════════════════════════ file-accept { id } ═══┤
  ├─ binary chunks of 16 KB ═══════════════════════════════════════►│
  ├─ file-done { id } ═════════════════════════════════════════════►│  checks the size
  │◄═══════════════════════════════════════ file-received { id } ═══┤  offers the download
  │  shows "File Sent!"                                             │
```

- Either side can stop at any point: the sender with `file-cancel`, the receiver with `file-reject`.
- A device handles one incoming file at a time. An offer that arrives while another is still open is rejected with `busy: true`.
- Both devices can send over the same connection.

---

## Message Flow & Signaling

### Signaling Messages (via WebSocket)

| Message       | Direction                | Fields                                                  |
| ------------- | ------------------------ | ------------------------------------------------------- |
| `create`      | Host → server            |                                                         |
| `created`     | Server → host            | `room`                                                  |
| `join`        | Guest → server           | `room`                                                  |
| `joined`      | Server → guest           | `iceServers`                                            |
| `peer-joined` | Server → host            | `iceServers`                                            |
| `offer`       | Host → guest, relayed    | `payload`: session description                          |
| `answer`      | Guest → host, relayed    | `payload`: session description                          |
| `ice`         | Both ways, relayed       | `payload`: ICE candidate                                |
| `peer-left`   | Server → remaining peer  |                                                         |
| `error`       | Server → client          | `error`: `not-found`, `rate-limited` or `expired`       |

A full room answers `not-found`, the same as a missing one, so guessing codes reveals nothing.

### Data Channel Messages (Direct P2P)

| Message         | Direction          | Fields                               |
| --------------- | ------------------ | ------------------------------------ |
| `verified`      | Host → guest       | Sent as plain text, once             |
| `file-offer`    | Sender → receiver  | `id`, `filename`, `size`             |
| `file-accept`   | Receiver → sender  | `id`                                 |
| `file-reject`   | Receiver → sender  | `id`, optionally `busy`              |
| chunk           | Sender → receiver  | Binary, up to 16 KB                  |
| `file-done`     | Sender → receiver  | `id`                                 |
| `file-received` | Receiver → sender  | `id`                                 |
| `file-cancel`   | Sender → receiver  | `id`                                 |

---

## Security & Privacy

### What protects a transfer

| Risk                                     | Protection                                                                                                                                   |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Server reads files                       | Files go directly between browsers, encrypted with DTLS                                                                                      |
| Someone guesses a code                   | Random single-use codes that expire, limits on wrong guesses, and the check number: the sender must confirm it before anything is sent       |
| A third person joins                     | Rooms hold two clients. Others are told the code doesn't exist                                                                               |
| Peer pushes unwanted data                | Data is ignored unless the user accepted that file. Transfers that are too long or too short are discarded                                   |
| Disguised file names                     | Path separators, control characters and text-direction overrides are replaced                                                                |
| Malformed messages or floods             | Invalid clients are dropped without affecting others. See [Limits](#limits)                                                                  |
| Other websites using the server          | `ALLOWED_ORIGINS`                                                                                                                            |
| Script injection, framing                | Content Security Policy and related headers in `client/vercel.json`                                                                          |

### What it does not protect against

- **A malicious signaling server.** It could place itself between the two devices. The six-digit check number is too short to reliably expose a determined attacker who controls the server.
- **Harmful files.** Contents are not scanned. Only accept files from people you trust.
- **Exposed IP addresses.** Direct connections reveal each device's IP address to the other, and to the STUN server.
- **Distributed attacks.** Limits apply per IP address, so large attacks need protection from the hosting provider.

---

## Performance Considerations

- **Chunk size:** 16 KB, the largest message every browser accepts. Files are read 1 MB at a time.
- **Send queue:** browsers throw an error once about 16 MB is waiting to be sent. Sending pauses above 4 MB (`QUEUE_HIGH`) and resumes below 1 MB (`QUEUE_LOW`).
- **Receiver memory:** every 32 MB is moved into a `Blob`, which Chrome can keep on disk. Closing the dialog frees the file. If other browsers struggle with very large files, the next step is writing to the Origin Private File System.

---

## Error Handling

| Situation                            | What happens                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Wrong, used or expired code          | Message in the dialog, and the user can try again                                               |
| Server unreachable                   | "Couldn't reach the SwiftDrop server"                                                           |
| No direct route between the devices  | Gives up after 30 seconds at most. A TURN server fixes this                                     |
| Other tab closed or reloaded         | Noticed at once                                                                                 |
| Other device crashed or lost network | Noticed once the browser reports the connection as failed, about 16 seconds in our tests        |
| Connection lost during a transfer    | Both sides show "Transfer Failed". Transfers don't resume, but the file stays selected          |
| Connection lost after a transfer     | The received file can still be downloaded                                                       |
| File unreadable while sending        | Both sides are told                                                                             |

---

## Deployment

### Client Deployment

**Recommended Platforms:**

- **Vercel** (current)
- Netlify
- Cloudflare Pages
- GitHub Pages

**Build:**

```bash
cd client
npm run build
# Creates client/dist/ folder
```

**Environment Variables:**

```env
VITE_WS_SIGNALING_URL=wss://your-signaling-server.com
```

### Server Deployment

**Recommended Platforms:**

- **Render** (current)
- Railway
- Fly.io
- Heroku
- Google Cloud Run

**Start:**

```bash
cd server
npm start
# Runs: node index.js
```

**Environment Variables:**

See [server/README.md](server/README.md#configuration).

Deploy the client and server together. They must speak the same version of the signaling protocol.

### Production Checklist

- [ ] Set `VITE_WS_SIGNALING_URL` to a `wss://` address
- [ ] Set `ALLOWED_ORIGINS` and `TRUST_PROXY` on the server
- [ ] Set up a TURN server for networks that block direct connections
- [ ] Limit `connect-src` in `client/vercel.json` to your signaling server
- [ ] Add monitoring/logging (Sentry, LogRocket)
- [ ] Set up SSL/TLS certificates
- [ ] Configure firewall rules (allow WebSocket ports)
- [ ] Test across different networks (3G, 4G, WiFi, VPN)
- [ ] Test behind corporate firewalls
- [ ] Add analytics (connection success rate, transfer speeds)
- [ ] Create error dashboards

---

## Glossary

| Term                | Definition                                                            |
| ------------------- | --------------------------------------------------------------------- |
| **WebRTC**          | Web Real-Time Communication - Browser API for P2P connections         |
| **STUN**            | Session Traversal Utilities for NAT - Discovers public IP addresses   |
| **TURN**            | Traversal Using Relays around NAT - Relays traffic when P2P fails     |
| **ICE**             | Interactive Connectivity Establishment - Framework for peer discovery |
| **SDP**             | Session Description Protocol - Describes connection parameters        |
| **Data Channel**    | WebRTC feature for arbitrary data transfer (not just media)           |
| **Signaling**       | Process of exchanging SDP and ICE candidates before P2P connection    |
| **NAT**             | Network Address Translation - Router feature that hides local IPs     |
| **Peer Connection** | Direct connection between two browsers                                |
| **Chunk**           | Small piece of a file sent individually                               |
| **Blob**            | Binary Large Object - In-memory file representation                   |
| **ArrayBuffer**     | Raw binary data buffer                                                |

---

**Document Version**: 2.0  
**Last Updated**: 2026-12-27  
**Project**: SwiftDrop-Web  
**Repository**: https://github.com/sonalsai/SwiftDrop-Web
