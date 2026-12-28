# SwiftDrop Web

**SwiftDrop** is a modern, web-based file sharing application designed for high-speed, secure, and direct peer-to-peer file transfers. By leveraging WebRTC for data streaming and specific WebSocket signaling for connection establishment, SwiftDrop eliminates the need for third-party cloud storage for ephemeral sharing.

## 🚀 Features

- **Peer-to-Peer Transfer**: Direct browser-to-browser file sharing using WebRTC.
- **Real-time Connection**: Instant signaling via a custom WebSocket server.
- **Single-Use Codes**: Share a 6-character code, then confirm a matching number on both screens before anything is sent.
- **Modern UI/UX**: Built with Material UI v9 and React 19 for a sleek, responsive experience.
- **Cross-Device**: Accessible from any modern web browser.

## 🛠️ Tech Stack

**Client**

- **Framework**: React 19
- **Build Tool**: Vite 8
- **Routing**: React Router v7
- **Styling**: Material UI (MUI) v9, Emotion
- **Real-time Protocol**: WebRTC

**Server**

- **Runtime**: Node.js
- **WebSockets**: `ws` library
- **Logging**: Pino (Pino-pretty in development)

## 📦 Installation

You need Node.js 22.12 or newer.

Clone the repository:

```bash
git clone https://github.com/sonalsai/SwiftDrop-Web.git
cd SwiftDrop-Web
```

### Server Setup

Navigate to the server directory and install dependencies:

```bash
cd server
npm install
```

### Client Setup

Navigate to the client directory and install dependencies:

```bash
cd ../client
npm install
```

## 🚀 Running the Project

Start the server and the client together from the project folder:

```bash
./start.sh
```

It installs missing packages first. Open http://localhost:5173, and press `Ctrl+C` to stop both.

To run them separately, use two terminals:

### 1. Start Signaling Server

```bash
cd server
npm run dev
```

_Runs on port 3001 by default._

### 2. Start Client Application

Open a new terminal:

```bash
cd client
npm run dev
```

_The application will launch in your browser (usually at http://localhost:5173)._

_In development the client uses `ws://localhost:3001` unless `client/.env` says otherwise. See `client/.env.example`._

## ✅ Tests

Run `npm test` in `client` or `server`. CI runs the tests, lint, build and a dependency audit on every pull request.

## 🚢 Deployment

Deploy the client and server together, because they must speak the same version of the signaling protocol. Settings are described in [client/README.md](client/README.md#environment-variables) and [server/README.md](server/README.md#configuration).

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
