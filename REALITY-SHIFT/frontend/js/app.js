(() => {
  const socket = io();
  const $ = (id) => document.getElementById(id);
  const screens = ["homeScreen", "lobbyScreen", "gameScreen"];
  let currentRoom = null;
  let myId = null;
  let myRole = null;
  let toastTimer;

  function showScreen(id) {
    screens.forEach((screen) => $(screen).classList.toggle("hidden", screen !== id));
  }
  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }
  function nickname() {
    const value = $("nickname").value.trim();
    if (!value) {
      $("homeError").textContent = "Please enter a nickname.";
      $("nickname").focus();
      return null;
    }
    $("homeError").textContent = "";
    return value;
  }
  function renderLobby(room) {
    currentRoom = room;
    $("displayRoomCode").textContent = room.code;
    const slots = ["blue", "orange"].map((role) => {
      const player = room.players.find((p) => p.role === role);
      const label = role === "blue" ? "REALITY A / BLUE" : "REALITY B / ORANGE";
      return `<div class="player-slot ${role}-slot"><div class="slot-label">${label}</div>${
        player ? `<div class="slot-name">${escapeHtml(player.name)}</div><div class="slot-status">● CONNECTED / READY</div>` : `<div class="empty-slot">Waiting for teammate...</div>`
      }</div>`;
    }).join("");
    $("playerSlots").innerHTML = slots;
    $("lobbyStatus").textContent = room.started ? "Both players connected. Loading mission..." : "Waiting for another player to join...";
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
  function enterGame(room) {
    currentRoom = room;
    const me = room.players.find((p) => p.id === myId);
    if (me) myRole = me.role;
    $("roleBadge").textContent = myRole === "blue" ? "BLUE REALITY" : "ORANGE REALITY";
    $("roleBadge").classList.toggle("orange", myRole === "orange");
    $("realityTitle").textContent = myRole === "blue" ? "BLUE / A" : "ORANGE / B";
    $("realityTitle").className = "reality-title " + (myRole === "blue" ? "blue-text" : "orange-text");
    $("realityDescription").textContent = myRole === "blue"
      ? "You can see the bridge, but the activation switch is hidden from you. Guide your teammate!"
      : "You can see the activation switch, but the bridge is hidden from you. Find the glowing switch!";
    $("restartBtn").style.display = room.players[0]?.id === myId ? "inline-block" : "none";
    showScreen("gameScreen");
    window.RealityGame.start({ socket, getRoom: () => currentRoom, getMyId: () => myId, getMyRole: () => myRole });
    renderTeam(room);
  }
  function renderTeam(room) {
    $("teamList").innerHTML = room.players.map((p) =>
      `<div class="team-player"><span>${escapeHtml(p.name)} ${p.id === myId ? "(YOU)" : ""}</span><small style="color:${p.role === "blue" ? "#38bfff" : "#ff9b48"}">${p.role.toUpperCase()}</small></div>`
    ).join("");
  }

  $("createBtn").addEventListener("click", () => {
    const name = nickname();
    if (name) socket.emit("room:create", { name });
  });
  $("joinBtn").addEventListener("click", () => {
    const name = nickname();
    if (!name) return;
    const code = $("roomCode").value.trim().toUpperCase();
    if (code.length !== 5) {
      $("homeError").textContent = "Enter the 5-character room code.";
      return;
    }
    socket.emit("room:join", { name, code });
  });
  $("roomCode").addEventListener("input", (e) => e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5));
  $("copyCodeBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(currentRoom.code);
      toast("Room code copied!");
    } catch {
      toast("Your room code is " + currentRoom.code);
    }
  });
  function leaveRoom() {
    window.RealityGame?.stop();
    socket.emit("room:leave");
  }
  $("leaveLobbyBtn").addEventListener("click", leaveRoom);
  $("leaveGameBtn").addEventListener("click", leaveRoom);
  $("restartBtn").addEventListener("click", () => socket.emit("game:restart"));
  $("playAgainBtn").addEventListener("click", () => {
    $("winModal").classList.add("hidden");
    socket.emit("game:restart");
  });

  socket.on("room:joined", ({ room, you }) => {
    myId = you;
    currentRoom = room;
    renderLobby(room);
    showScreen("lobbyScreen");
    if (room.started) enterGame(room);
  });
  socket.on("room:update", (room) => {
    currentRoom = room;
    if (!$("lobbyScreen").classList.contains("hidden")) {
      renderLobby(room);
      if (room.started) enterGame(room);
    } else if (!$("gameScreen").classList.contains("hidden")) {
      renderTeam(room);
      window.RealityGame?.render();
    }
  });
  socket.on("game:started", (room) => enterGame(room));
  socket.on("game:won", ({ message }) => {
    $("gameMessage").textContent = message;
    $("winModal").classList.remove("hidden");
  });
  socket.on("game:restarted", () => {
    $("winModal").classList.add("hidden");
    $("gameMessage").textContent = "Mission restarted. Work together!";
  });
  socket.on("game:notice", toast);
  socket.on("room:left", () => {
    currentRoom = null;
    myRole = null;
    showScreen("homeScreen");
  });
  socket.on("game:error", (message) => {
    $("homeError").textContent = message;
    toast(message);
  });
  socket.on("connect", () => $("connectionText").textContent = "CONNECTED");
  socket.on("disconnect", () => $("connectionText").textContent = "RECONNECTING");
})();
