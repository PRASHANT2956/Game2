const path = require("path");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const {
  publicRoom, createRoom, joinRoom, removePlayer, getRoom
} = require("./rooms");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

const PORT = process.env.PORT || 3000;
const WORLD = { width: 900, height: 540 };
const PLAYER_RADIUS = 15;
const SPEED = 4;
const SWITCH = { x: 430, y: 270, r: 38 };
const EXIT = { x: 815, y: 270, r: 32 };
const BRIDGE = { x: 480, y: 220, w: 170, h: 100 };

app.use(express.static(path.join(__dirname, "..", "frontend")));
app.get("/health", (_req, res) => res.json({ ok: true, game: "REALITY SHIFT" }));

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function overlapsRectCircle(p, rect) {
  const x = clamp(p.x, rect.x, rect.x + rect.w);
  const y = clamp(p.y, rect.y, rect.y + rect.h);
  return Math.hypot(p.x - x, p.y - y) < PLAYER_RADIUS + 2;
}
function canStandOnBridge(room, p) {
  return room.bridgeOpen || !overlapsRectCircle(p, BRIDGE);
}
function broadcast(room) {
  io.to(room.code).emit("room:update", publicRoom(room));
}
function fail(socket, message) {
  socket.emit("game:error", message);
}

io.on("connection", (socket) => {
  socket.emit("server:hello", { world: WORLD });

  socket.on("room:create", (payload = {}) => {
    try {
      if (socket.data.roomCode) throw new Error("Leave your current room first.");
      const name = cleanName(payload.name);
      const room = createRoom(socket, name);
      socket.emit("room:joined", { room: publicRoom(room), you: socket.id });
      broadcast(room);
    } catch (e) { fail(socket, e.message); }
  });

  socket.on("room:join", (payload = {}) => {
    try {
      if (socket.data.roomCode) throw new Error("Leave your current room first.");
      const name = cleanName(payload.name);
      const room = joinRoom(socket, payload.code, name);
      if (room.players.size === 2) room.started = true;
      socket.emit("room:joined", { room: publicRoom(room), you: socket.id });
      broadcast(room);
      if (room.started) io.to(room.code).emit("game:started", publicRoom(room));
    } catch (e) { fail(socket, e.message); }
  });

  socket.on("player:move", (payload = {}) => {
    const room = getRoom(socket);
    if (!room || !room.started || room.completed) return;
    const player = room.players.get(socket.id);
    if (!player) return;
    const dx = Number(payload.dx);
    const dy = Number(payload.dy);
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const length = Math.hypot(dx, dy) || 1;
    const stepX = (dx / length) * SPEED;
    const stepY = (dy / length) * SPEED;
    const next = {
      x: clamp(player.x + stepX, PLAYER_RADIUS + 8, WORLD.width - PLAYER_RADIUS - 8),
      y: clamp(player.y + stepY, PLAYER_RADIUS + 8, WORLD.height - PLAYER_RADIUS - 8)
    };

    if (canStandOnBridge(room, { x: next.x, y: player.y })) player.x = next.x;
    if (canStandOnBridge(room, { x: player.x, y: next.y })) player.y = next.y;

    if (player.role === "orange" && distance(player, SWITCH) < SWITCH.r + PLAYER_RADIUS) {
      room.switchHold.add(socket.id);
    } else {
      room.switchHold.delete(socket.id);
    }
    if (room.switchHold.size > 0 && room.players.size === 2) {
      room.bridgeOpen = true;
    }
    if (room.bridgeOpen && distance(player, EXIT) < EXIT.r + PLAYER_RADIUS) {
      player.atExit = true;
    }
    const allAtExit = [...room.players.values()].length === 2 &&
      [...room.players.values()].every((p) => p.atExit);
    if (allAtExit) {
      room.completed = true;
      io.to(room.code).emit("game:won", { message: "Reality restored. Mission complete!" });
    }
    broadcast(room);
  });

  socket.on("game:restart", () => {
    const room = getRoom(socket);
    if (!room) return;
    const host = [...room.players.values()][0];
    if (!host || host.id !== socket.id) return;
    room.bridgeOpen = false;
    room.completed = false;
    room.switchHold.clear();
    for (const p of room.players.values()) {
      p.x = 90;
      p.y = 270;
      p.atExit = false;
    }
    broadcast(room);
    io.to(room.code).emit("game:restarted");
  });

  socket.on("room:leave", () => {
    const result = removePlayer(socket);
    if (result && !result.deleted) {
      io.to(result.code).emit("room:update", publicRoom(result.room));
      io.to(result.code).emit("game:notice", "Your teammate left the room.");
    }
    socket.leave(result?.code || "");
    socket.emit("room:left");
  });

  socket.on("disconnect", () => {
    const result = removePlayer(socket);
    if (result && !result.deleted) {
      io.to(result.code).emit("room:update", publicRoom(result.room));
      io.to(result.code).emit("game:notice", "Your teammate disconnected.");
    }
  });
});

function cleanName(value) {
  const name = String(value || "").trim().replace(/[<>]/g, "").slice(0, 16);
  if (!name) throw new Error("Enter a nickname first.");
  return name;
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`REALITY SHIFT running at http://localhost:${PORT}`);
});
