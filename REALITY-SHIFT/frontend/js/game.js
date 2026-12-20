(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const keys = new Set();
  let socket = null;
  let getRoom = null;
  let getMyId = null;
  let getMyRole = null;
  let running = false;
  let animationId = null;
  let lastMove = 0;

  const W = canvas.width, H = canvas.height;
  const bridge = { x: 480, y: 220, w: 170, h: 100 };
  const switchPoint = { x: 430, y: 270, r: 30 };
  const exitPoint = { x: 815, y: 270, r: 27 };

  function roundedRect(x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function glowCircle(x, y, radius, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowBlur = 25;
    ctx.shadowColor = color;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function drawGrid() {
    ctx.fillStyle = "#091326";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(80,135,190,.10)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 30) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += 30) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    const grad = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, 520);
    grad.addColorStop(0, "rgba(27,80,130,.18)");
    grad.addColorStop(1, "rgba(2,8,20,.48)");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  }
  function drawPlatform() {
    roundedRect(25, 65, 850, 410, 20, "rgba(15,34,61,.58)", "rgba(92,145,205,.28)");
    roundedRect(45, 245, 120, 50, 9, "rgba(36,108,160,.22)", "rgba(56,191,255,.42)");
    roundedRect(735, 245, 105, 50, 9, "rgba(39,111,117,.2)", "rgba(105,236,211,.4)");
    ctx.fillStyle = "rgba(135,165,205,.65)";
    ctx.font = "10px Inter";
    ctx.fillText("START", 78, 235);
    ctx.fillText("EXIT ZONE", 755, 235);
  }
  function drawBridge(room, role) {
    if (role === "blue") {
      ctx.save();
      ctx.shadowColor = "#38bfff";
      ctx.shadowBlur = 16;
      roundedRect(bridge.x, bridge.y, bridge.w, bridge.h, 8,
        room.bridgeOpen ? "rgba(43,177,232,.42)" : "rgba(43,177,232,.13)",
        room.bridgeOpen ? "#65e5ff" : "rgba(56,191,255,.55)");
      ctx.restore();
      for (let x = bridge.x + 15; x < bridge.x + bridge.w; x += 28) {
        ctx.strokeStyle = room.bridgeOpen ? "rgba(110,230,255,.5)" : "rgba(56,191,255,.18)";
        ctx.beginPath(); ctx.moveTo(x, bridge.y + 8); ctx.lineTo(x, bridge.y + bridge.h - 8); ctx.stroke();
      }
      if (!room.bridgeOpen) {
        ctx.fillStyle = "#78dfff";
        ctx.font = "10px Orbitron";
        ctx.fillText("BRIDGE // INACTIVE", bridge.x + 20, bridge.y + 56);
      }
    } else if (room.bridgeOpen) {
      roundedRect(bridge.x, bridge.y, bridge.w, bridge.h, 8, "rgba(43,177,232,.2)", "rgba(101,229,255,.6)");
    } else {
      ctx.fillStyle = "rgba(255,155,72,.13)";
      ctx.fillRect(bridge.x, bridge.y, bridge.w, bridge.h);
      ctx.strokeStyle = "rgba(255,155,72,.3)";
      ctx.setLineDash([7, 7]);
      ctx.strokeRect(bridge.x, bridge.y, bridge.w, bridge.h);
      ctx.setLineDash([]);
    }
  }
  function drawSwitch(role, room) {
    if (role !== "orange") return;
    const pulse = 1 + Math.sin(Date.now() / 220) * .12;
    ctx.save();
    ctx.shadowColor = "#ff9b48";
    ctx.shadowBlur = 25;
    ctx.strokeStyle = "#ffb36c";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(switchPoint.x, switchPoint.y, switchPoint.r * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(255,145,65,.25)";
    ctx.beginPath(); ctx.arc(switchPoint.x, switchPoint.y, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd0a0";
    ctx.font = "10px Orbitron";
    ctx.fillText("ACTIVATE", switchPoint.x - 36, switchPoint.y + 54);
    ctx.restore();
    if (room.bridgeOpen) {
      ctx.fillStyle = "#71e6bd";
      ctx.font = "10px Orbitron";
      ctx.fillText("BRIDGE POWERED", switchPoint.x - 55, switchPoint.y - 50);
    }
  }
  function drawExit() {
    ctx.save();
    ctx.shadowColor = "#70e8c4"; ctx.shadowBlur = 24;
    ctx.strokeStyle = "#70e8c4"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(exitPoint.x, exitPoint.y, exitPoint.r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(75,225,180,.13)";
    ctx.beginPath(); ctx.arc(exitPoint.x, exitPoint.y, 19, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#9af4d9"; ctx.font = "9px Orbitron"; ctx.fillText("EXIT", exitPoint.x - 12, exitPoint.y + 49);
  }
  function drawPlayer(p, isMe) {
    const color = p.role === "blue" ? "#38bfff" : "#ff9b48";
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = isMe ? 22 : 12;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#081222";
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#e9f6ff"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#eaf3ff"; ctx.font = "10px Inter"; ctx.textAlign = "center";
    ctx.fillText(p.name + (isMe ? " (YOU)" : ""), p.x, p.y - 24);
    if (p.atExit) {
      ctx.fillStyle = "#70e8c4"; ctx.font = "9px Inter"; ctx.fillText("SAFE", p.x, p.y + 30);
    }
    ctx.restore();
  }
  function render() {
    const room = getRoom?.();
    const role = getMyRole?.();
    if (!room || !role) return;
    drawGrid();
    drawPlatform();
    drawBridge(room, role);
    drawSwitch(role, room);
    drawExit();
    room.players.forEach((p) => drawPlayer(p, p.id === getMyId?.()));
    ctx.fillStyle = role === "blue" ? "#38bfff" : "#ff9b48";
    ctx.font = "600 10px Orbitron";
    ctx.fillText(role === "blue" ? "REALITY A // BRIDGE VISION" : "REALITY B // SWITCH VISION", 48, 43);
    if (!room.bridgeOpen) {
      ctx.fillStyle = "rgba(225,235,255,.55)";
      ctx.font = "10px Inter";
      ctx.fillText(role === "blue" ? "Tell your teammate where the bridge is." : "Find the glowing switch at the center.", 48, 500);
    }
  }
  function tick() {
    if (!running) return;
    const now = performance.now();
    if (now - lastMove > 28) {
      let dx = 0, dy = 0;
      if (keys.has("ArrowLeft") || keys.has("a")) dx--;
      if (keys.has("ArrowRight") || keys.has("d")) dx++;
      if (keys.has("ArrowUp") || keys.has("w")) dy--;
      if (keys.has("ArrowDown") || keys.has("s")) dy++;
      if (dx || dy) {
        socket.emit("player:move", { dx, dy });
        lastMove = now;
      }
    }
    render();
    animationId = requestAnimationFrame(tick);
  }
  function keyDown(e) {
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
    keys.add(key);
  }
  function keyUp(e) { keys.delete(e.key.toLowerCase()); }

  // Pointer events support touchscreens, mouse and stylus. Holding a button
  // keeps the player moving; releasing it immediately stops that direction.
  function bindTouchControls() {
    const buttons = document.querySelectorAll(".touch-btn[data-key]");
    buttons.forEach((button) => {
      const key = button.dataset.key;
      const release = (event) => {
        if (event) event.preventDefault();
        keys.delete(key);
        button.classList.remove("is-pressed");
      };
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        keys.add(key);
        button.classList.add("is-pressed");
        try { button.setPointerCapture(event.pointerId); } catch (_) {}
      });
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
      button.addEventListener("contextmenu", (event) => event.preventDefault());
    });
  }

  bindTouchControls();
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  window.addEventListener("blur", () => keys.clear());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) keys.clear();
  });

  window.RealityGame = {
    start(config) {
      socket = config.socket;
      getRoom = config.getRoom;
      getMyId = config.getMyId;
      getMyRole = config.getMyRole;
      running = true;
      cancelAnimationFrame(animationId);
      tick();
    },
    render,
    stop() {
      running = false;
      keys.clear();
      cancelAnimationFrame(animationId);
      ctx.clearRect(0, 0, W, H);
    }
  };
})();
