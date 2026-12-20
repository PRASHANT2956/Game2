const crypto = require("crypto");

const rooms = new Map();
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeCode() {
  let code;
  do {
    code = Array.from({ length: 5 }, () =>
      CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)]
    ).join("");
  } while (rooms.has(code));
  return code;
}

function publicRoom(room) {
  return {
    code: room.code,
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      x: p.x,
      y: p.y,
      ready: p.ready,
      atExit: Boolean(p.atExit)
    })),
    started: room.started,
    bridgeOpen: room.bridgeOpen,
    completed: room.completed
  };
}

function createRoom(socket, name) {
  const code = makeCode();
  const room = {
    code,
    players: new Map(),
    started: false,
    bridgeOpen: false,
    completed: false,
    switchHold: new Set(),
    createdAt: Date.now()
  };
  room.players.set(socket.id, {
    id: socket.id,
    name,
    role: "blue",
    x: 90,
    y: 270,
    ready: true
  });
  rooms.set(code, room);
  socket.join(code);
  socket.data.roomCode = code;
  return room;
}

function joinRoom(socket, code, name) {
  const room = rooms.get(String(code || "").toUpperCase());
  if (!room) throw new Error("Room not found. Check the code.");
  if (room.players.size >= 2) throw new Error("This room is full. Each mission supports 2 players.");
  if (room.started) throw new Error("This mission has already started.");
  const role = room.players.size === 0 ? "blue" : "orange";
  room.players.set(socket.id, {
    id: socket.id,
    name,
    role,
    x: 90,
    y: 270,
    ready: true
  });
  socket.join(room.code);
  socket.data.roomCode = room.code;
  return room;
}

function removePlayer(socket) {
  const code = socket.data.roomCode;
  if (!code) return null;
  const room = rooms.get(code);
  socket.data.roomCode = null;
  if (!room) return null;
  room.players.delete(socket.id);
  room.switchHold.delete(socket.id);
  if (room.players.size === 0) {
    rooms.delete(code);
    return { code, deleted: true };
  }
  room.started = false;
  room.bridgeOpen = false;
  room.completed = false;
  room.switchHold.clear();
  return { code, deleted: false, room };
}

function getRoom(socket) {
  const code = socket.data.roomCode;
  return code ? rooms.get(code) : null;
}

module.exports = { rooms, publicRoom, createRoom, joinRoom, removePlayer, getRoom };
