const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayDesc = document.getElementById("overlay-desc");
const btnPlay = document.getElementById("btn-play");
const btnRevive = document.getElementById("btn-revive");
const scoreText = document.getElementById("score-text");
const highscoreText = document.getElementById("highscore-text");

// --- AUDIO & MUTE SAAT IKLAN POKI ---
let audioCtx = null;
let isMuted = false;

function setMute(muteState) {
  isMuted = muteState;
  if (audioCtx) {
    if (isMuted && audioCtx.state === "running") {
      audioCtx.suspend();
    } else if (!isMuted && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }
}

function playSound(type) {
  if (isMuted || isAdPlaying) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;
    if (type === "jump") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.15);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === "crash") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.35);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === "score") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(780, now + 0.06);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  } catch (e) {}
}

// --- PENYIMPANAN REKOR AMAN ---
function getHighScore() {
  try {
    return parseInt(localStorage.getItem("mobil_v3_run_earth_best") || "0", 10);
  } catch (e) {
    return 0;
  }
}

function setHighScore(val) {
  try {
    localStorage.setItem("mobil_v3_run_earth_best", val.toString());
  } catch (e) {}
}

// --- VARIABEL GAME ---
let state = "MENU";
let score = 0;
let highScore = getHighScore();
let isAdPlaying = false;
let hasRevived = false;
let pokiReady = false;
let gameSpeed = 7;
let groundY = 0;
let roadOffset = 0;

highscoreText.textContent = `Rekor: ${highScore} m`;

const car = {
  x: 90,
  y: 0,
  width: 68,
  height: 34,
  vy: 0,
  gravity: 0.72,
  jumpPower: -14.5,
  grounded: false
};

let obstacles = [];
let clouds = [];
let spawnTimer = 0;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  groundY = canvas.height - 95;
  if (state === "MENU") {
    car.y = groundY - car.height;
  }
}
window.addEventListener("resize", resize);
resize();

for (let i = 0; i < 5; i++) {
  clouds.push({
    x: Math.random() * canvas.width,
    y: 50 + Math.random() * 140,
    speed: 0.5 + Math.random() * 0.8,
    scale: 0.7 + Math.random() * 0.6
  });
}

// --- INISIALISASI POKI SDK ---
if (typeof PokiSDK !== "undefined") {
  PokiSDK.init().then(() => {
    pokiReady = true;
    PokiSDK.gameLoadingFinished();
  }).catch(() => {
    pokiReady = false;
  });
}

// --- KONTROL ---
function jump() {
  if (state === "PLAYING" && car.grounded && !isAdPlaying) {
    car.vy = car.jumpPower;
    car.grounded = false;
    playSound("jump");
  }
}

window.addEventListener("pointerdown", (e) => {
  if (e.target.tagName !== "BUTTON") jump();
});

window.addEventListener("keydown", (e) => {
  if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === "Space" || e.code === "ArrowUp") jump();
}, { passive: false });

// --- ALUR GAME & POKI SDK ---
function startGame(isRevive = false) {
  state = "PLAYING";
  overlay.classList.add("hidden");

  if (!isRevive) {
    score = 0;
    gameSpeed = 7;
    hasRevived = false;
    obstacles = [];
    spawnTimer = 0;
  } else {
    obstacles = obstacles.filter(obs => obs.x > car.x + 280);
  }

  car.y = groundY - car.height;
  car.vy = 0;
  car.grounded = true;
  scoreText.textContent = `Jarak: ${score} m`;

  if (pokiReady) {
    PokiSDK.gameplayStart();
  }
}

function triggerGameOver() {
  state = "GAMEOVER";
  playSound("crash");

  if (pokiReady) {
    PokiSDK.gameplayStop();
  }

  if (score > highScore) {
    highScore = score;
    setHighScore(highScore);
    highscoreText.textContent = `Rekor: ${highScore} m`;
  }

  overlayTitle.textContent = "MOBIL MENABRAK!";
  overlayDesc.textContent = `Jarak Tempuh: ${score} meter`;
  btnPlay.textContent = "BALAP LAGI";

  if (!hasRevived && pokiReady) {
    btnRevive.classList.remove("hidden");
  } else {
    btnRevive.classList.add("hidden");
  }

  overlay.classList.remove("hidden");
}

btnPlay.addEventListener("click", () => {
  if (isAdPlaying) return;

  if (state === "GAMEOVER" && pokiReady) {
    isAdPlaying = true;
    PokiSDK.commercialBreak(() => {
      setMute(true);
    }).then(() => {
      setMute(false);
      isAdPlaying = false;
      startGame(false);
    });
  } else {
    startGame(false);
  }
});

btnRevive.addEventListener("click", () => {
  if (isAdPlaying || !pokiReady) return;
  isAdPlaying = true;

  PokiSDK.rewardedBreak(() => {
    setMute(true);
  }).then((success) => {
    setMute(false);
    isAdPlaying = false;
    if (success) {
      hasRevived = true;
      startGame(true);
    }
  });
});

// --- LOGIKA UPDATE ---
function update() {
  for (const c of clouds) {
    c.x -= c.speed;
    if (c.x < -120) c.x = canvas.width + 80;
  }

  if (state !== "PLAYING" || isAdPlaying) return;

  roadOffset = (roadOffset + gameSpeed) % 60;

  car.vy += car.gravity;
  car.y += car.vy;

  if (car.y + car.height >= groundY) {
    car.y = groundY - car.height;
    car.vy = 0;
    car.grounded = true;
  }

  spawnTimer--;
  if (spawnTimer <= 0) {
    const isDouble = Math.random() > 0.72 && score > 10;
    obstacles.push({
      x: canvas.width,
      y: groundY - 36,
      width: isDouble ? 54 : 28,
      height: 36,
      isDouble: isDouble,
      passed: false
    });
    spawnTimer = Math.floor(62 + Math.random() * 52);
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    obs.x -= gameSpeed;

    if (!obs.passed && obs.x + obs.width < car.x) {
      obs.passed = true;
      score += 5;
      scoreText.textContent = `Jarak: ${score} m`;
      playSound("score");
      if (score % 25 === 0) gameSpeed += 0.45;
    }

    const pad = 6;
    if (
      car.x + pad < obs.x + obs.width - pad &&
      car.x + car.width - pad > obs.x + pad &&
      car.y + pad < obs.y + obs.height &&
      car.y + car.height - pad > obs.y + pad
    ) {
      triggerGameOver();
      return;
    }

    if (obs.x + obs.width < 0) {
      obstacles.splice(i, 1);
    }
  }
}

// --- RENDER GRAFIK ---
function drawCar(x, y, w, h) {
  ctx.save();
  if (!car.grounded) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(Math.max(-0.22, Math.min(0.22, car.vy * 0.018)));
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }

  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.roundRect(x, y + 12, w, h - 16, 6);
  ctx.fill();

  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.roundRect(x + 12, y, w - 28, 16, [8, 8, 0, 0]);
  ctx.fill();

  ctx.fillStyle = "#bae6fd";
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 3, w - 36, 10, 3);
  ctx.fill();

  ctx.fillStyle = "#fef08a";
  ctx.fillRect(x + w - 5, y + 15, 5, 6);

  const wheels = [x + 15, x + w - 15];
  for (const wx of wheels) {
    const wy = y + h - 3;
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(wx, wy, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.arc(wx, wy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCone(x, y, w, h) {
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(x, y + h - 5, w, 5);

  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h - 5);
  ctx.lineTo(x + w / 2, y);
  ctx.lineTo(x + w - 4, y + h - 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + w * 0.28, y + h * 0.45, w * 0.44, 5);
}

function draw() {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, "#0284c7");
  skyGrad.addColorStop(1, "#7dd3fc");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvas.width, groundY);

  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  for (const c of clouds) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 22 * c.scale, 0, Math.PI * 2);
    ctx.arc(c.x + 18 * c.scale, c.y - 6 * c.scale, 26 * c.scale, 0, Math.PI * 2);
    ctx.arc(c.x + 38 * c.scale, c.y, 20 * c.scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#16a34a";
  ctx.fillRect(0, groundY, canvas.width, 14);

  ctx.fillStyle = "#334155";
  ctx.fillRect(0, groundY + 14, canvas.width, canvas.height - groundY - 14);

  ctx.fillStyle = "#f8fafc";
  for (let rx = -roadOffset; rx < canvas.width; rx += 60) {
    ctx.fillRect(rx, groundY + 45, 32, 6);
  }

  drawCar(car.x, car.y, car.width, car.height);

  for (const obs of obstacles) {
    if (obs.isDouble) {
      drawCone(obs.x, obs.y, 26, obs.height);
      drawCone(obs.x + 28, obs.y, 26, obs.height);
    } else {
      drawCone(obs.x, obs.y, obs.width, obs.height);
    }
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

loop();
