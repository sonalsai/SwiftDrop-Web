# SwiftDrop Web - Client

The client-side application for SwiftDrop, built with React 19, Vite, and Material UI. It handles the user interface, WebRTC peer connections, and file processing.

## 📂 Project Structure

```
client/
├── src/
│   ├── core/              # Core configurations (Theme, Contexts)
│   ├── layouts/           # Layout components (MainLayout)
│   ├── modules/           # Feature-based modules
│   │   ├── History/       # Transfer history view
│   │   ├── Home/          # Main transfer interface
│   │   └── Profile/       # User profile settings
│   ├── routes/            # Application routing configuration
│   ├── shared/            # Shared utilities
│   │   ├── components/    # Reusable UI components (Ticket, CodeForm, Navbar)
│   │   ├── hooks/         # Custom hooks (useWebRTC)
│   │   └── webrtc/        # Connection and file transfer logic, with tests
│   ├── styles/            # Global styles (CSS/SCSS)
│   └── main.jsx           # App entry point
├── .env.example           # Environment variables to copy to .env
├── index.html             # HTML entry point
├── package.json           # Dependencies and scripts
├── vercel.json            # Hosting rewrites and security headers
└── vite.config.js         # Vite configuration
```

## 🏗️ Implementation Details

### Core Technologies

- **React 19**: Modern component-based UI library.
- **Vite**: Next-generation frontend tooling for fast builds.
- **Material UI (MUI) v9**: Comprehensive UI component library.
- **React Router v7**: Declarative routing for React.

### Key Logic: `src/shared/webrtc/`

- **`session.js`** pairs with one other device through the signaling server, opens the data channel and ends the connection.
- **`fileTransfer.js`** offers, sends, receives and cancels files over that channel.
- **`checkCode.js`** derives the number both people compare before anything is sent.

`src/shared/hooks/useWebRTC.js` exposes these to React. See [ARCHITECTURE.md](../ARCHITECTURE.md) for the protocol.

### Component Architecture

The application is modularized by feature:

- **Modules**: Each major view (Home, History, Profile) is a self-contained module.
- **Shared Components**: `Ticket` shows every step of a transfer on one claim ticket: your half on the left, the other device's on the right. `CodeForm` takes the 6-character code.
- **Look**: colours and fonts are CSS variables in `src/styles/index.css`; `src/core/theme.js` gives Material UI the same look.
- **Layouts**: `MainLayout` provides a persistent structure (Navbar) around the dynamic page content.

## 🚀 Development

### Prerequisites

- Node.js 22.12 or newer
- npm or yarn

### Scripts

- `npm run dev`: Start the development server (default port 5173).
- `npm run build`: Build the application for production.
- `npm run preview`: Preview the production build locally.
- `npm run lint`: Run ESLint checks.
- `npm test`: Run the tests.

### Environment Variables

| Variable                | Purpose                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `VITE_WS_SIGNALING_URL` | Address of the signaling server. Defaults to `ws://localhost:3001` in development. Required for production builds, where it must start with `wss://` |

To change it locally, copy `.env.example` to `.env`.
