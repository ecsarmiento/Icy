// PASTE YOUR FIREBASE DATABASE URL BELOW (keep /scores.json at the end)
const DB_URL = "https://icy-game-default-rtdb.asia-southeast1.firebasedatabase.app/scores.json";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const livesEl = document.getElementById("lives");
const restartBtn = document.getElementById("restartBtn");
const saveBox = document.getElementById("saveBox");
const saveBtn = document.getElementById("saveBtn");
const playerNameInput = document.getElementById("playerName");
const highScoresList = document.getElementById("highScoresList");

let player, items, score, lives, gameOver, speed;

function init() {
  player = { x: 180, y: 440, size: 35, vx: 0 };
  items = [];
  score = 0;
  lives = 3;
  speed = 4;
  gameOver = false;
  
  scoreEl.textContent = score;
  livesEl.textContent = lives;
  restartBtn.style.display = "none";
  saveBox.style.display = "none";
  saveBtn.disabled = false;
  saveBtn.textContent = "Save Score Online";
  
  loadLeaderboard();
  loop();
}

// Controls
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") player.vx = -6;
  if (e.key === "ArrowRight") player.vx = 6;
});

canvas.addEventListener("touchstart", (e) => {
  const touchX = e.touches[0].clientX - canvas.getBoundingClientRect().left;
  player.vx = touchX < canvas.width / 2 ? -6 : 6;
});

function spawnItems() {
  if (Math.random() < 0.05) {
    // 60% chance for Ice, 40% chance for Coin
    const isCoin = Math.random() < 0.4;
    items.push({
      x: Math.random() * (canvas.width - 30),
      y: -30,
      size: isCoin ? 25 : 30,
      type: isCoin ? "coin" : "ice"
    });
  }
}

function update() {
  player.x += player.vx;
  player.vx *= 0.92;

  if (player.x < 0) player.x = 0;
  if (player.x + player.size > canvas.width) player.x = canvas.width - player.size;

  spawnItems();

  for (let i = items.length - 1; i >= 0; i--) {
    let item = items[i];
    item.y += speed;

    // Check collision
    if (
      player.x < item.x + item.size &&
      player.x + player.size > item.x &&
      player.y < item.y + item.size &&
      player.y + player.size > item.y
    ) {
      if (item.type === "coin") {
        score += 10;
        scoreEl.textContent = score;
        if (score % 50 === 0) speed += 0.5;
      } else {
        lives--;
        livesEl.textContent = lives;
        if (lives <= 0) endGame();
      }
      items.splice(i, 1);
      continue;
    }

    if (item.y > canvas.height) {
      items.splice(i, 1);
    }
  }
}

function endGame() {
  gameOver = true;
  restartBtn.style.display = "inline-block";
  if (score > 0) saveBox.style.display = "block";
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw Player
  ctx.fillStyle = "#023047";
  ctx.fillRect(player.x, player.y, player.size, player.size);

  // Draw Falling Ice & Coins
  items.forEach((item) => {
    if (item.type === "coin") {
      ctx.fillStyle = "#ffb703"; // Gold coin
      ctx.beginPath();
      ctx.arc(item.x + item.size / 2, item.y + item.size / 2, item.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#ffffff"; // White ice block
      ctx.fillRect(item.x, item.y, item.size, item.size);
    }
  });

  if (gameOver) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.font = "30px Arial";
    ctx.fillText("Game Over!", 120, 250);
  }
}

function loop() {
  if (!gameOver) {
    update();
    draw();
    requestAnimationFrame(loop);
  }
}

// Save score to Firebase using fetch
saveBtn.addEventListener("click", async () => {
  const name = playerNameInput.value.trim() || "Anonymous";
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";

  await fetch(DB_URL, {
    method: "POST",
    body: JSON.stringify({ name: name, score: score })
  });

  saveBtn.textContent = "Saved!";
  loadLeaderboard();
});

// Load top 5 scores from Firebase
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
      .map((entry, idx) => `<li>#${idx + 1} <b>${entry.name}</b>: ${entry.score} pts</li>`)
      .join("");
  } catch (err) {
    highScoresList.innerHTML = "<li>Connect Firebase URL to view scores</li>";
  }
}

restartBtn.addEventListener("click", init);
init();
