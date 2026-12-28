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

// Avatar Themes — FunFlower warm palette (yellow, brown, white)
const AVATARS = {
  penguin: {
    emoji: "🐧",
    label: "Penguin",
    skyTop: "#F9A825",
    skyBottom: "#FFF59D",
    ground: "#FFF8E1",
    wave: "sine",
    baseFreq: 587.33,
    melody: [587, 659, 784, 880, 784, 659]
  },
  bear: {
    emoji: "🐻‍❄️",
    label: "Polar Bear",
    skyTop: "#5D4037",
    skyBottom: "#A1887F",
    ground: "#EFEBE9",
    aurora: true,
    wave: "triangle",
    baseFreq: 330,
    melody: [330, 392, 494, 587, 494, 392]
  },
  snowman: {
    emoji: "⛄",
    label: "Snowman",
    skyTop: "#FBC02D",
    skyBottom: "#FFFDE7",
    ground: "#FFFFFF",
    wave: "sine",
    baseFreq: 659.25,
    melody: [659, 784, 987, 1046, 987, 784]
  },
  fox: {
    emoji: "🦊",
    label: "Arctic Fox",
    skyTop: "#4E342E",
    skyBottom: "#FDBA74",
    ground: "#FFEDD5",
    wave: "square",
    baseFreq: 440,
    melody: [440, 523, 659, 880, 659, 523]
  }
};

let selectedAvatar = "penguin";
let player, items, particles, bgSnow, score, combo, lives, gameOver, speed;
let nextSpeedUp = 100; // score milestone for difficulty ramp
let muted = false;
let bgMusicInterval = null;
let noteIndex = 0;

// Create ambient falling snow for background
function initSnow() {
  bgSnow = Array.from({ length: 35 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 2.5 + 1,
    vy: Math.random() * 1.2 + 0.5
  }));
}

// Avatar Selection Logic
avatarBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    avatarBtns.forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
    selectedAvatar = btn.dataset.avatar;
    playSound("select");
    drawThemeBackground();
  });
});

// Sound & Music Generator
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
  if (muted) return;
  if (audioCtx.state === "suspended") audioCtx.resume();

  const theme = AVATARS[selectedAvatar];
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;

  if (type === "select") {
    osc.type = theme.wave;
    osc.frequency.setValueAtTime(theme.baseFreq, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === "coin") {
    osc.type = theme.wave;
    osc.frequency.setValueAtTime(theme.baseFreq + combo * 45, now);
    osc.frequency.setValueAtTime(theme.baseFreq * 1.5 + combo * 45, now + 0.07);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.22);
  } else if (type === "powerup") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(350, now);
    osc.frequency.linearRampToValueAtTime(750, now + 0.28);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
    osc.start(now);
    osc.stop(now + 0.28);
  } else if (type === "hit") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(45, now + 0.35);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
    osc.start(now);
    osc.stop(now + 0.35);
  }
}

function startBackgroundMusic() {
  stopBackgroundMusic();
  noteIndex = 0;
  bgMusicInterval = setInterval(() => {
    if (muted || gameOver) return;
    if (audioCtx.state === "suspended") audioCtx.resume();

    const theme = AVATARS[selectedAvatar];
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;
    osc.type = theme.wave;
    osc.frequency.setValueAtTime(theme.melody[noteIndex % theme.melody.length], now);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.start(now);
    osc.stop(now + 0.35);
    noteIndex++;
  }, 420);
}

function stopBackgroundMusic() {
  if (bgMusicInterval) {
    clearInterval(bgMusicInterval);
    bgMusicInterval = null;
  }
}

muteBtn.addEventListener("click", () => {
  muted = !muted;
  muteBtn.textContent = muted ? "🔇" : "🔊";
});

function init() {
  player = {
    x: 180,
    y: 425,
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
  nextSpeedUp = 100;
  gameOver = false;

  scoreEl.textContent = score;
  comboEl.textContent = "x" + combo;
  livesEl.textContent = lives;
  startOverlay.style.display = "none";
  restartBtn.style.display = "none";
  saveBox.style.display = "none";
  saveBtn.disabled = false;
  saveBtn.textContent = "Save Score Online";

  startBackgroundMusic();
  loop();
}

// Keyboard Controls (PC) — preventDefault stops the page from scrolling
window.addEventListener("keydown", (e) => {
  if (!player || gameOver) return;
  if (e.key === "ArrowLeft") {
    player.vx = -6.8;
    e.preventDefault();
  }
  if (e.key === "ArrowRight") {
    player.vx = 6.8;
    e.preventDefault();
  }
});

// Smooth Touch & Drag Controls (Mobile Phone)
function movePlayerToTouch(clientX) {
  if (!player || gameOver) return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const targetX = (clientX - rect.left) * scaleX - player.size / 2;
  player.x = Math.max(0, Math.min(canvas.width - player.size, targetX));
  player.vx = 0;
}

canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  movePlayerToTouch(e.touches[0].clientX);
}, { passive: false });

canvas.addEventListener("touchmove", (e) => {
  e.preventDefault();
  movePlayerToTouch(e.touches[0].clientX);
}, { passive: false });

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
    else if (roll < 0.41 && !player.hasShield) type = "shield";
    else if (roll < 0.47 && player.magnetTimer <= 0) type = "magnet";
    else if (roll < 0.51 && lives < 5) type = "heart";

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

  // Update background snow
  bgSnow.forEach((s) => {
    s.y += s.vy;
    if (s.y > canvas.height) {
      s.y = 0;
      s.x = Math.random() * canvas.width;
    }
  });

  spawnItems();

  for (let i = items.length - 1; i >= 0; i--) {
    let item = items[i];
    item.y += speed;

    // Magnet pulls coins toward player
    if (item.type === "coin" && player.magnetTimer > 0) {
      const dx = (player.x + player.size / 2) - (item.x + item.size / 2);
      const dy = (player.y + player.size / 2) - (item.y + item.size / 2);
      const dist = Math.hypot(dx, dy);
      if (dist < 190) {
        item.x += (dx / dist) * 5.5;
        item.y += (dy / dist) * 5.5;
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
        createBurst(item.x + 14, item.y + 14, "#F9A825");
        if (score >= nextSpeedUp) {
          speed += 0.35;
          nextSpeedUp += 100;
        }
      } else if (item.type === "heart") {
        lives = Math.min(lives + 1, 5);
        livesEl.textContent = lives;
        playSound("powerup");
        createBurst(item.x + 14, item.y + 14, "#E53935");
      } else if (item.type === "shield") {
        player.hasShield = true;
        playSound("powerup");
        createBurst(item.x + 14, item.y + 14, "#8D6E63");
      } else if (item.type === "magnet") {
        player.magnetTimer = 360;
        playSound("powerup");
        createBurst(item.x + 14, item.y + 14, "#D84315");
      } else if (item.type === "ice") {
        combo = 1;
        comboEl.textContent = "x1";
        if (player.hasShield) {
          player.hasShield = false;
          playSound("powerup");
          createBurst(player.x + 20, player.y + 20, "#FBC02D");
        } else {
          lives--;
          livesEl.textContent = lives;
          playSound("hit");
          createBurst(player.x + 20, player.y + 20, "#FFFFFF");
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
  stopBackgroundMusic();
  restartBtn.style.display = "inline-block";
  if (score > 0) saveBox.style.display = "block";
}

function drawThemeBackground() {
  const theme = AVATARS[selectedAvatar];
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, theme.skyTop);
  grad.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Golden glow effect for Polar Bear (was aurora)
  if (theme.aurora) {
    ctx.fillStyle = "rgba(255, 213, 79, 0.25)";
    ctx.beginPath();
    ctx.ellipse(200, 120, 180, 45, -0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground Bank
  ctx.fillStyle = theme.ground;
  ctx.fillRect(0, canvas.height - 26, canvas.width, 26);
  // Background Snowflakes
  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  bgSnow.forEach((s) => {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  });
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawThemeBackground();
  // Draw Avatar
  const cx = player.x + player.size / 2;
  const cy = player.y + player.size / 2;
  ctx.font = "38px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(AVATARS[selectedAvatar].emoji, cx, cy);
  // Shield Ring
  if (player.hasShield) {
    ctx.strokeStyle = "#8D6E63";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Magnet Aura
  if (player.magnetTimer > 0) {
    ctx.strokeStyle = "#D84315";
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
    else if (item.type === "heart") ctx.fillText("❤️", ix, iy);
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
    ctx.fillStyle = "rgba(62, 39, 35, 0.75)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#FFF8E1";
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
  try {
    const res = await fetch(DB_URL, {
      method: "POST",
      body: JSON.stringify({
        name: name,
        avatar: AVATARS[selectedAvatar].emoji,
        score: score
      })
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    saveBtn.textContent = "Saved!";
    loadLeaderboard();
  } catch (err) {
    saveBtn.disabled = false;
    saveBtn.textContent = "Save Failed — Retry";
    console.error("Save score failed:", err);
  }
});

// Load Leaderboard
async function loadLeaderboard() {
  try {
    const res = await fetch(DB_URL);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (!data) {
      highScoresList.innerHTML = "<li>No scores yet — be the first!</li>";
      return;
    }
    const sorted = Object.values(data)
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);
    highScoresList.innerHTML = sorted
      .map((entry, idx) => `<li>#${idx + 1} ${entry.avatar || "🐧"} <b>${entry.name}</b>: ${entry.score} pts</li>`)
      .join("");
  } catch (err) {
    console.error("Leaderboard failed:", err);
    highScoresList.innerHTML = "<li>⚠️ Could not load scores.<br><small>Check Firebase database rules.</small></li>";
  }
}

startBtn.addEventListener("click", init);
restartBtn.addEventListener("click", () => {
  startOverlay.style.display = "flex";
  restartBtn.style.display = "none";
  saveBox.style.display = "none";
});

initSnow();
drawThemeBackground();
loadLeaderboard();
