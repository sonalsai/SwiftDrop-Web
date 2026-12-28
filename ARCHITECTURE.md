# SwiftDrop-Web: Complete Architecture & Workflow Documentation

## Table of Contents

- [System Overview](#system-overview)
- [Technology Stack](#technology-stack)
- [Architecture Diagram](#architecture-diagram)
- [Components Deep Dive](#components-deep-dive)
  - [Root Structure](#root-structure)
  - [Client Application](#client-application)
  - [Pairing (Firebase)](#pairing-firebase)
- [Protocols & APIs](#protocols--apis)
  - [WebRTC](#webrtc)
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

**SwiftDrop-Web** is a peer-to-peer (P2P) file sharing application that enables direct browser-to-browser file transfers without uploading files to a server. It uses WebRTC for the direct connection, and Firebase Realtime Database to introduce the two browsers to each other. There is no server of our own.

### Key Features

- **Direct P2P File Transfer**: Files transfer directly between browsers
- **No File Storage**: Files are never uploaded anywhere (privacy-first)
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
       ├───┤  Firebase Realtime DB    │◄───┤
       │   │  (Introduction only)     │    │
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
  "pairing": "firebase 13.5 (Realtime Database, Anonymous sign-in)",
  "core_apis": ["WebRTC API", "File API"]
}
```

### Protocols

- **WebRTC** (Real-Time Communication)
- **STUN** (NAT Traversal)
- **ICE** (Interactive Connectivity Establishment)
- **SDP** (Session Description Protocol)
- **SCTP** (Stream Control Transmission Protocol - underlying data channel)

---

## Architecture Diagram

### System Architecture

```
┌──────────────────────┐        ┌───────────────────────────────┐
│  Vercel              │        │  Firebase                     │
│  Static website      │        │  Realtime Database: rooms     │
│  (dist/)             │        │  Anonymous sign-in            │
└──────────┬───────────┘        │  database.rules.json          │
           │ loads              └───────────────┬───────────────┘
           ▼                                    │ pairing only
     ┌───────────┐                              │
     │ Browser A │◄─────────────────────────────┤
     └─────┬─────┘                              │
           ║ files, direct and encrypted        │
     ┌─────╨─────┐                              │
     │ Browser B │◄─────────────────────────────┘
     └───────────┘

STUN: stun.l.google.com:19302 (tells each browser its public address)
```

### Client Application Structure

```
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
│   │   │   ├── session.js          # One connection, from code to disconnect
│   │   │   ├── signaling.js        # Pairing through Firebase
│   │   │   ├── fileTransfer.js     # File protocol over the data channel
│   │   │   └── checkCode.js        # Check number shown on both screens
│   │   ├── format.js               # File sizes and long file names
│   │   └── components/
│   │       ├── Navbar/
│   │       ├── Ticket/             # Every step of sending and receiving
│   │       └── CodeForm/           # Guest: type or paste the code
│   └── styles/
│       └── index.css               # Global styles
├── index.html                      # HTML entry point
├── vite.config.js                  # Vite configuration
└── package.json                    # Dependencies
```

---

## Components Deep Dive

### Root Structure

One repository with one website, plus the rules for its database.

#### Website (`src/`)

- **Type**: Single Page Application (SPA)
- **Purpose**: User interface for file sharing
- **Deployment**: Static hosting on Vercel
- **Environment**: Browser

#### `database.rules.json`

- **Type**: Firebase security rules
- **Purpose**: Decides who may open, join, read and close a room
- **Deployment**: `npx firebase-tools deploy --only database`
- **Tests**: `npm run test:rules`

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
| `session.js`      | One connection to one device, from code to disconnect. Owns the `RTCPeerConnection` and the timeouts. Never reused.                 |
| `signaling.js`    | Opens or joins a room in Firebase and passes messages through it. The only file that knows about Firebase. Loaded on demand.        |
| `fileTransfer.js` | Offers, accepts, sends, receives and cancels files over the data channel. Treats everything from the peer as untrusted.             |
| `checkCode.js`    | Derives the check number from the two certificate fingerprints.                                                                     |
| `useWebRTC.js`    | Exposes the current session to React and ends it when the page closes.                                                              |

There is one way to end a session: `end()` in `session.js`. Disconnecting, errors, timeouts and closing the tab all go through it, and the next connection starts from a new session.

`useWebRTC()` returns:

| Value                                       | Meaning                                                                                 |
| ------------------------------------------- | --------------------------------------------------------------------------------------- |
| `phase`                                     | `idle`, `starting`, `waiting`, `connecting`, `verifying` or `connected`                 |
| `isHost`, `roomCode`, `checkCode`, `error`  | Details of the current connection                                                       |
| `outgoing`                                  | `null` or `{ name, size, status, progress, message }`                                    |
| `incoming`                                  | `null` or `{ name, size, status, progress, message, url }`                              |
| `createRoom()`, `joinRoom(code)`            | Start a session as host or guest                                                        |
| `confirmPeer()`, `disconnect()`             | Host accepts the check number; either side hangs up                                     |
| `sendFile(file)`, `acceptFile()`            | Offer a file; accept an offer                                                           |
| `closeOutgoing()`, `closeIncoming()`        | Clear a transfer from the ticket, which also cancels or declines it if it is not finished |

#### 3. **UI Components**

| Component              | Role                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------- |
| `Home.jsx`             | Holds the chosen file and the typed code, and starts, confirms or stops a session   |
| `Ticket.jsx`           | Shows the current step. Left half: this device. Right half: the other device        |
| `CodeForm.jsx`         | Guest: type or paste the code                                                       |

Nothing opens in a dialog. The barcode across both halves is the progress bar. When files go both ways at once, each half shows its own file and progress. The file input stays on the page during every step, because an offer can arrive while the browser's file window is open.

---

### Pairing (Firebase)

**Files**: `src/shared/webrtc/signaling.js`, `database.rules.json`

Two browsers can't find each other on their own. They meet in a short-lived database record, swap connection details, and leave. No file or file name ever goes through it.

#### A room

```javascript
rooms: {
  "K7P2QX": {              // the code
    host: "uid",           // anonymous account of the sender
    createdAt: 1798444155762, // server time
    guest: "uid",          // the first person who enters the code
    fromHost: { 0: "…", 1: "…" },  // JSON text, see Message Flow
    fromGuest: { 0: "…" },
  },
}
```

#### Lifecycle

1. The host signs in anonymously, picks a random code and writes the room.
2. The guest signs in and writes their id to `guest`. The rules allow that once, within 10 minutes.
3. Each side writes messages to its own list and listens to the other's.
4. Both leave as soon as the data channel opens. Firebase deletes the room when either side leaves or drops off (`onDisconnect`), so a used code is dead within moments.

#### What the rules enforce

| Rule                                                    | Why                                                         |
| ------------------------------------------------------- | ----------------------------------------------------------- |
| Only the two members can read a room                    | Connection details contain IP addresses                     |
| A missing, full or expired code gives the same refusal  | Guessing reveals nothing                                    |
| One guest, once                                         | A third person can't join                                   |
| Each side writes only its own messages, and only once   | Nobody can pose as the other side                           |
| 100 messages per side, 10,000 characters each           | Pairing needs about 10, so a room stays small               |
| Either member can delete the room, nobody else          |                                                             |
| A code older than 10 minutes can be reused              | A room left behind never blocks a code                      |

#### Free plan limits

The Spark plan allows 100 connections at once, 1 GB stored and 10 GB downloaded a month. Browsers stay connected only while pairing, so that is about 50 pairs at the same moment. When a monthly limit is passed, Firebase stops the database until the next month instead of charging.

---

## Protocols & APIs

### WebRTC

**WebRTC (Web Real-Time Communication)** enables P2P communication in browsers.

#### Core APIs Used

##### 1. **RTCPeerConnection**

The main WebRTC interface representing a connection between peers.

```javascript
pc = new RTCPeerConnection({ iceServers: ICE_SERVERS }); // ICE_SERVERS is in session.js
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

⚠️ **Note**: SwiftDrop uses only STUN. To add TURN, create a small server function (on Vercel, for example) that hands out credentials which expire within hours, and fetch them in `session.js`. This is the scheme behind coturn's `use-auth-secret` option. Never put fixed TURN credentials in the client: anyone could copy them from the page.

---

### SDP (Session Description Protocol)

**SDP** describes multimedia communication sessions. In SwiftDrop, it describes the data channel configuration.

#### SDP Offer/Answer Exchange

```
Sender                           Receiver
  ├─ createOffer()
  ├─ setLocalDescription(offer)
  ├─ send offer via Firebase ───►│
  │                               ├─ setRemoteDescription(offer)
  │                               ├─ createAnswer()
  │                               ├─ setLocalDescription(answer)
  │◄── send answer via Firebase ─┤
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
HOST (sender)                      FIREBASE                    GUEST (receiver)
     │                                │                               │
     ├─ writes rooms/CODE ───────────►│                               │
     │  shows the code                │                               │
     │                                │◄──────── writes guest: uid ───┤
     │◄───────── guest has joined ────┤                               │
     │                                │                               │
     ├─ offer ────────────────────────┼──────────────────────────────►│
     │◄───────────────────────────────┼────────────────────── answer ─┤
     │◄─ ice ─────────────────────────┼───────────────────────── ice ►│
     │                                │                               │
     │◄══════════════ data channel open (direct, encrypted) ═════════►│
     ├─ leaves Firebase               │              leaves Firebase ─┤
     │                                │  room deleted                 │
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

### Pairing Messages (via Firebase)

Each is a JSON text `{ type, payload }` in `fromHost` or `fromGuest`, numbered from 0.

| Message  | Direction     | `payload`           |
| -------- | ------------- | ------------------- |
| `offer`  | Host → guest  | Session description |
| `answer` | Guest → host  | Session description |
| `ice`    | Both ways     | ICE candidate       |

Everything else is a change to the room itself: `guest` appears when someone joins, and the room disappears when someone leaves.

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
| Firebase reads files                     | Files go directly between browsers, encrypted with DTLS                                                                                      |
| Someone guesses a code                   | 2 billion random single-use codes that expire, and the check number: the sender must confirm it before anything is sent                      |
| A third person joins                     | The rules allow one guest. Others are told the code doesn't exist                                                                            |
| Peer pushes unwanted data                | Data is ignored unless the user accepted that file. Transfers that are too long or too short are discarded                                   |
| Disguised file names                     | Path separators, control characters and text-direction overrides are replaced                                                                |
| Someone reads or changes another room    | The rules in `database.rules.json`                                                                                                           |
| Script injection, framing                | Content Security Policy and related headers in `vercel.json`                                                                             |

### What it does not protect against

- **A compromised Firebase project.** Whoever controls it could place themselves between the two devices. The six-digit check number is too short to reliably expose a determined attacker there.
- **Harmful files.** Contents are not scanned. Only accept files from people you trust.
- **Exposed IP addresses.** Direct connections reveal each device's IP address to the other, and to Google through STUN and Firebase.
- **Floods and repeated guessing.** Database rules can't count attempts per visitor, so one person could try many codes or use up the free limits. If that happens, turn on [App Check](https://firebase.google.com/docs/app-check), which keeps scripts out.

---

## Performance Considerations

- **Chunk size:** 16 KB, the largest message every browser accepts. Files are read 1 MB at a time.
- **Send queue:** browsers throw an error once about 16 MB is waiting to be sent. Sending pauses above 4 MB (`QUEUE_HIGH`) and resumes below 1 MB (`QUEUE_LOW`).
- **Receiver memory:** every 32 MB is moved into a `Blob`, which Chrome can keep on disk. Closing the transfer frees the file. If other browsers struggle with very large files, the next step is writing to the Origin Private File System.

---

## Error Handling

| Situation                            | What happens                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Wrong, used or expired code          | Message under the code, and the user can try again                                              |
| Firebase unreachable                 | "Couldn't reach the SwiftDrop server", after 15 seconds at most                                 |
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
npm run build
# Creates the dist/ folder
```

**Environment Variables:**

```env
VITE_FIREBASE_API_KEY=your-web-api-key
VITE_FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com
```

### Database Rules

```bash
npx firebase-tools deploy --only database --project your-project-id
```

Publish the rules whenever `database.rules.json` changes. Vercel doesn't do this.

### Production Checklist

- [ ] Set `VITE_FIREBASE_API_KEY` and `VITE_FIREBASE_DATABASE_URL`
- [ ] Publish `database.rules.json`, and turn on Anonymous sign-in only
- [ ] Set up a TURN server for networks that block direct connections
- [ ] Turn on App Check if the free limits are being abused
- [ ] Add monitoring/logging (Sentry, LogRocket)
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

**Document Version**: 3.0  
**Last Updated**: 2026-12-28  
**Project**: SwiftDrop-Web  
**Repository**: https://github.com/sonalsai/SwiftDrop-Web
