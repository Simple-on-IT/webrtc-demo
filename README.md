# WebRTC P2P Demo

A minimal peer-to-peer video/audio/chat demo built with WebRTC. Two browser tabs (or two different devices) connect directly to each other — the server only handles signaling.

**Features:** live video & audio, text chat via DataChannel, real-time connection stats (bitrate, RTT, ICE state).

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Signaling server | NestJS + Socket.io |
| Client | React 19 + Vite + TypeScript |
| P2P transport | WebRTC (RTCPeerConnection + RTCDataChannel) |

## Architecture

```
Browser A  ──────────────────────────────────  Browser B
    │                                               │
    │   offer/answer/ICE candidates (Socket.io)     │
    └──────────────── NestJS server ───────────────┘
              (signaling only, no media)

After handshake: media and chat flow directly peer-to-peer.
```

## Prerequisites

- Node.js 18+
- npm 9+
- (Optional) A TURN server if you need to support clients behind strict corporate firewalls

## Local Setup

```bash
# 1. Clone
git clone <repo-url>
cd webrtc

# 2. Install dependencies
cd server && npm install && cd ..
cd client && npm install && cd ..

# 3. Configure environment (optional — only needed for TURN)
cp client/.env.example client/.env
# Edit client/.env and fill in your TURN server details if you have one

# 4. Start the signaling server
cd server
npm run start:dev

# 5. In a separate terminal, start the client dev server
cd client
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in **two browser tabs**. The tabs will connect automatically — you should see your own video in both and the remote video in each.

## Rooms

By default both tabs join the room `demo`. To use a custom room, pass `?room=<name>`:

```
http://localhost:5173?room=myroom
```

Share that URL with someone else to connect across different devices/networks.

## Docker

Build and run the whole app in a single container (server + pre-built client):

```bash
docker build -t webrtc-demo .
docker run -p 3001:3001 webrtc-demo
```

Open [http://localhost:3001](http://localhost:3001).

To pass environment variables:

```bash
docker run -p 3001:3001 \
  -e PORT=3001 \
  webrtc-demo
```

## Environment Variables

### `server/.env`

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | Port the NestJS server listens on |

### `client/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_TURN_URL` | No | TURN server URL, e.g. `turn:your-server:3478` |
| `VITE_TURN_USERNAME` | No | TURN username |
| `VITE_TURN_CREDENTIAL` | No | TURN password |

Without TURN variables the app uses Google's public STUN server only — sufficient for most home and mobile networks.

## Project Structure

```
webrtc/
├── server/                  # NestJS signaling server
│   └── src/
│       ├── main.ts          # Entry point, serves static client in production
│       └── signal/
│           └── signal.gateway.ts  # WebSocket events (join-room, offer, answer, ice-candidate)
├── client/                  # React + Vite frontend
│   └── src/
│       ├── hooks/
│       │   └── useWebRTC.ts # All WebRTC + Socket.io logic
│       └── components/
│           ├── VideoPanel.tsx
│           ├── Chat.tsx
│           └── Stats.tsx
└── Dockerfile               # Multi-stage build: client → server → runtime image
```
