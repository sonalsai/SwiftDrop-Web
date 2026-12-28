# SwiftDrop Web

**SwiftDrop** is a modern, web-based file sharing application designed for high-speed, secure, and direct peer-to-peer file transfers. Files go straight from one browser to the other over WebRTC and are never uploaded. There is no server to run: Firebase introduces the two browsers to each other, and then steps aside.

## 🚀 Features

- **Peer-to-Peer Transfer**: Direct browser-to-browser file sharing using WebRTC.
- **No Backend**: Two browsers find each other through Firebase Realtime Database, guarded by security rules.
- **Single-Use Codes**: Share a 6-character code, then confirm a matching number on both screens before anything is sent.
- **Modern UI/UX**: Built with Material UI v9 and React 19 for a sleek, responsive experience.
- **Cross-Device**: Accessible from any modern web browser.

## 🛠️ Tech Stack

**Website**

- **Framework**: React 19
- **Build Tool**: Vite 8
- **Routing**: React Router v7
- **Styling**: Material UI (MUI) v9, Emotion
- **Real-time Protocol**: WebRTC

**Pairing**

- **Database**: Firebase Realtime Database, with Anonymous sign-in
- **Access control**: `database.rules.json`

## 📂 Project Structure

```
├── public/                 # Browser tab and phone icons
├── src/
│   ├── core/               # Theme
│   ├── layouts/            # Page frame with the navigation bar
│   ├── modules/            # Pages: Home, History, Profile
│   ├── routes/             # Addresses of the pages
│   ├── shared/
│   │   ├── components/     # Ticket, CodeForm, Navbar
│   │   ├── hooks/          # useWebRTC: connects the logic to React
│   │   └── webrtc/         # Pairing, connection and file transfer, with tests
│   └── styles/             # Global styles
├── database.rules.json     # Who may do what in Firebase, tested by database.rules.test.js
└── vercel.json             # Hosting rewrites and security headers
```

[ARCHITECTURE.md](ARCHITECTURE.md) explains how it works.

## 📦 Installation

You need Node.js 22.12 or newer.

Clone the repository and install the packages:

```bash
git clone https://github.com/sonalsai/SwiftDrop-Web.git
cd SwiftDrop-Web
npm install
```

## 🔥 Firebase Setup

The free Spark plan is enough.

1. Create a project in the [Firebase console](https://console.firebase.google.com).
2. Create a **Realtime Database** in locked mode.
3. In **Authentication > Sign-in method**, turn on **Anonymous**. Nothing else is needed.
4. In **Project settings > Your apps**, add a web app.
5. Copy `.env.example` to `.env` and fill in the app's settings:

   | Variable                     | Value         |
   | ---------------------------- | ------------- |
   | `VITE_FIREBASE_API_KEY`      | `apiKey`      |
   | `VITE_FIREBASE_DATABASE_URL` | `databaseURL` |

   Both end up in the public page. That is how Firebase works: they identify the project, and the database rules protect it.

6. Publish the security rules:

```bash
npx firebase-tools deploy --only database --project your-project-id
```

Until the rules are published, every code is refused.

If your database address ends in `firebaseio.com` instead of `firebasedatabase.app`, change `connect-src` in `vercel.json` to match.

## 🚀 Running the Project

```bash
./start.sh
```

It installs missing packages first. Open http://localhost:5173, and press `Ctrl+C` to stop. `npm run dev` does the same.

## ✅ Tests

```bash
npm test             # the app
npm run test:rules   # the database rules, on a local emulator. Needs Java 25
```

CI runs both, plus `npm run lint`, `npm run build` and a dependency audit, on every pull request.

## 🚢 Deployment

The website is a static site, hosted on Vercel. Set the two variables from [Firebase Setup](#-firebase-setup) in the Vercel project.

Vercel doesn't publish the database rules. After changing `database.rules.json`, run the `deploy` command from [Firebase Setup](#-firebase-setup).

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
