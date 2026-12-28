// PASTE YOUR FIREBASE DATABASE URL BELOW (keep /scores.json at the end)
const DB_URL = "https://icy-game-default-rtdb.asia-southeast1.firebasedatabase.app/scores.json";
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const comboEl = document.getElementById("combo");
const livesEl = document.getElementById("lives");
const muteBtn = document.getElementById("muteBtn");
const startOverlay = document.getElementById("startOverlay");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");
const saveBox = document.getElementById("saveBox");
const saveBtn = document.getElementById("saveBtn");
const playerNameInput = document.getElementById("playerName");
const highScoresList = document.getElementById("highScoresList");
const avatarBtns = document.querySelectorAll(".avatar-btn");

const AVATARS = {
  penguin: { emoji: "🐧", label: "Penguin" },
  bear: { emoji: "🐻‍❄️", label: "Polar Bear" },
  snowman: { emoji: "⛄", label: "Snowman" },
  fox: { emoji: "🦊", label: "Arctic Fox" }
};

let selectedAvatar = "penguin";
let player, items, particles, score, combo, lives, gameOver, speed, muted = false;

// Avatar Selection Logic
avatarBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    avatarBtns.forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
    selectedAvatar = btn.dataset.avatar;
  });
});

// Sound Generator
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(type) {
  if (muted) return;
  if (audioCtx.state === "suspended") audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;

  if (type === "coin") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33 + combo * 40, now);
    osc.frequency.setValueAtTime(880 + combo * 40, now + 0.08);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
    osc.start(now);
    osc.stop(now + 0.25);
  } else if (type === "powerup") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.linearRampToValueAtTime(680, now + 0.3);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (type === "hit") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(45, now + 0.35);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
    osc.start(now);
    osc.stop(now + 0.35);
  }
}

muteBtn.addEventListener("click", () => {
  muted = !muted;
  muteBtn.textContent = muted ? "🔇" : "🔊";
});

function init() {
  player = {
    x: 180,
    y: 430,
    size: 42,
    vx: 0,
    hasShield: false,
    magnetTimer: 0
  };
  items = [];
  particles = [];
  score = 0;
  combo = 1;
  lives = 3;
  speed = 4;
  gameOver = false;

  scoreEl.textContent = score;
  comboEl.textContent = "x" + combo;
  livesEl.textContent = lives;
  startOverlay.style.display = "none";
  restartBtn.style.display = "none";
  saveBox.style.display = "none";
  saveBtn.disabled = false;
  saveBtn.textContent = "Save Score Online";

  loop();
}

// Controls
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") player.vx = -6.8;
  if (e.key === "ArrowRight") player.vx = 6.8;
});

canvas.addEventListener("touchstart", (e) => {
  const touchX = e.touches[0].clientX - canvas.getBoundingClientRect().left;
  player.vx = touchX < canvas.width / 2 ? -6.8 : 6.8;
});

function createBurst(x, y, color) {
  for (let i = 0; i < 8; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      alpha: 1,
      color
    });
  }
}

function spawnItems() {
  if (Math.random() < 0.055) {
    const roll = Math.random();
    let type = "ice";
    if (roll < 0.35) type = "coin";
    else if (roll < 0.42 && !player.hasShield) type = "shield";
    else if (roll < 0.48 && player.magnetTimer <= 0) type = "magnet";

    items.push({
      x: Math.random() * (canvas.width - 30),
      y: -30,
      size: 28,
      type
    });
  }
}

function update() {
  player.x += player.vx;
  player.vx *= 0.92;

  if (player.x < 0) player.x = 0;
  if (player.x + player.size > canvas.width) player.x = canvas.width - player.size;

  if (player.magnetTimer > 0) player.magnetTimer--;

  spawnItems();

  for (let i = items.length - 1; i >= 0; i--) {
    let item = items[i];
    item.y += speed;

    // Magnet pulls coins toward player
    if (item.type === "coin" && player.magnetTimer > 0) {
      const dx = (player.x + player.size / 2) - (item.x + item.size / 2);
      const dy = (player.y + player.size / 2) - (item.y + item.size / 2);
      const dist = Math.hypot(dx, dy);
      if (dist < 180) {
        item.x += (dx / dist) * 5;
        item.y += (dy / dist) * 5;
      }
    }

    // Collision check
    if (
      player.x < item.x + item.size &&
      player.x + player.size > item.x &&
      player.y < item.y + item.size &&
      player.y + player.size > item.y
    ) {
      if (item.type === "coin") {
        score += 10 * combo;
        combo = Math.min(combo + 1, 5);
        scoreEl.textContent = score;
        comboEl.textContent = "x" + combo;
        playSound("coin");
        createBurst(item.x + 14, item.y + 14, "#ffb703");
        if (score % 60 === 0) speed += 0.4;
      } else if (item.type === "shield") {
        player.hasShield = true;
        playSound("powerup");
        createBurst(item.x + 14, item.y + 14, "#0077b6");
      } else if (item.type === "magnet") {
        player.magnetTimer = 360; // ~6 seconds
        playSound("powerup");
        createBurst(item.x + 14, item.y + 14, "#e63946");
      } else if (item.type === "ice") {
        combo = 1;
        comboEl.textContent = "x1";
        if (player.hasShield) {
          player.hasShield = false;
          playSound("powerup");
          createBurst(player.x + 20, player.y + 20, "#00b4d8");
        } else {
          lives--;
          livesEl.textContent = lives;
          playSound("hit");
          createBurst(player.x + 20, player.y + 20, "#ffffff");
          if (lives <= 0) endGame();
        }
      }
      items.splice(i, 1);
      continue;
    }

    if (item.y > canvas.height) {
      if (item.type === "coin") {
        combo = 1;
        comboEl.textContent = "x1";
      }
      items.splice(i, 1);
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.alpha -= 0.04;
    if (p.alpha <= 0) particles.splice(i, 1);
  }
}

function endGame() {
  gameOver = true;
  restartBtn.style.display = "inline-block";
  if (score > 0) saveBox.style.display = "block";
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw Avatar
  const cx = player.x + player.size / 2;
  const cy = player.y + player.size / 2;

  ctx.font = "38px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(AVATARS[selectedAvatar].emoji, cx, cy);

  // Shield Ring
  if (player.hasShield) {
    ctx.strokeStyle = "#0077b6";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Magnet Aura
  if (player.magnetTimer > 0) {
    ctx.strokeStyle = "#e63946";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 31, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Draw Items
  ctx.font = "26px Arial";
  items.forEach((item) => {
    const ix = item.x + item.size / 2;
    const iy = item.y + item.size / 2;
    if (item.type === "coin") ctx.fillText("🪙", ix, iy);
    else if (item.type === "shield") ctx.fillText("🛡️", ix, iy);
    else if (item.type === "magnet") ctx.fillText("🧲", ix, iy);
    else ctx.fillText("❄️", ix, iy);
  });

  // Draw Particles
  particles.forEach((p) => {
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  if (gameOver) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 32px Arial";
    ctx.fillText("Game Over!", canvas.width / 2, canvas.height / 2);
  }
}

function loop() {
  if (!gameOver) {
    update();
    draw();
    requestAnimationFrame(loop);
  }
}

// Save Score to Firebase
saveBtn.addEventListener("click", async () => {
  const name = playerNameInput.value.trim() || AVATARS[selectedAvatar].label;
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";

  await fetch(DB_URL, {
    method: "POST",
    body: JSON.stringify({
      name: name,
      avatar: AVATARS[selectedAvatar].emoji,
      score: score
    })
  });

  saveBtn.textContent = "Saved!";
  loadLeaderboard();
});

// Load Leaderboard
async function loadLeaderboard() {
  try {
    const res = await fetch(DB_URL);
    const data = await res.json();
    if (!data) {
      highScoresList.innerHTML = "<li>No scores yet!</li>";
      return;
    }

    const sorted = Object.values(data)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    highScoresList.innerHTML = sorted
      .map((entry, idx) => `<li>#${idx + 1} ${entry.avatar || "🐧"} <b>${entry.name}</b>: ${entry.score} pts</li>`)
      .join("");
  } catch (err) {
    highScoresList.innerHTML = "<li>Could not load scores</li>";
  }
}

  startBtn.addEventListener("click", init);
  restartBtn.addEventListener("click", () => {
  startOverlay.style.display = "flex";
  restartBtn.style.display = "none";
  saveBox.style.display = "none";
});

loadLeaderboard();
