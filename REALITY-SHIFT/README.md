# REALITY SHIFT

A cooperative, real-time, two-player browser puzzle game built with HTML, CSS, Canvas, Node.js, Express and Socket.IO.

## Requirements
- Node.js 18 or newer
- npm
- Internet connection for installing packages

## Run locally
1. Extract the ZIP.
2. Open a terminal in the `REALITY-SHIFT` folder.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the server:
   ```bash
   npm start
   ```
5. Open http://localhost:3000 in two browser tabs (or two devices on the same network).
6. In the first tab, enter a nickname and click **Create Room**.
7. Copy the 5-character room code into the second tab, enter another nickname and click **Join Room**.
8. Use **WASD** or **arrow keys** to move. The blue player sees the bridge; the orange player sees the switch. Stand on the glowing switch together to open the bridge, then both players reach the exit.

## Same Wi-Fi testing
Find the computer's local IPv4 address (for example `192.168.1.10`) and open `http://192.168.1.10:3000` on the other device. Allow Node.js through the computer firewall if prompted.

## Controls
- Move: WASD / Arrow keys
- Restart level: R (host only)
- Leave room: Leave Room button

## Project structure
```text
REALITY-SHIFT/
├── frontend/
│   ├── index.html
│   ├── css/style.css
│   └── js/
│       ├── app.js
│       └── game.js
├── backend/
│   ├── server.js
│   └── rooms.js
├── package.json
└── README.md
```

## Notes
- This is a first playable prototype, not a production-hardened game.
- Rooms are held in server memory. Restarting the server clears them.
- For public deployment, use HTTPS, add rate limiting/input validation, and deploy the Node server to a host that supports persistent WebSocket connections.
