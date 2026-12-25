(function() {
  "use strict";

  const RED = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
  const WHEEL_ORDER = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];

  const LS_KEY = "ROULETTE_DATA";
  let data = load();
  let spinning = false;
  let selectedBet = null;
  let selectedStake = 10;
  let rotation = 0;
  let history = data.history || [];

  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) return JSON.parse(raw);
    } catch(e) {}
    return { balance: 1000, history: [] };
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch(e) {}
  }
  function $(id) { return document.getElementById(id); }
  function isRed(n) { return RED.includes(n); }
  function colorOf(n) { return n === 0 ? "green" : (isRed(n) ? "red" : "black"); }

  function drawWheel() {
    const canvas = $("rWheel");
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    const cx = W/2, cy = H/2;
    const R = Math.min(W,H)/2 - 10;
    ctx.clearRect(0,0,W,H);

    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI*2);
    ctx.fillStyle = "#1a2b45";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#4779ad";
    ctx.stroke();

    const sectors = WHEEL_ORDER.length;
    const anglePer = (Math.PI*2) / sectors;

    for (let i = 0; i < sectors; i++) {
      const num = WHEEL_ORDER[i];
      const start = rotation + i * anglePer - Math.PI/2 - anglePer/2;
      const end = start + anglePer;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R - 6, start, end);
      ctx.closePath();
      const col = colorOf(num);
      ctx.fillStyle = col === "red" ? "#c0392b" : (col === "black" ? "#1a1a1a" : "#1a9b6f");
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.15)";
      ctx.lineWidth = 1;
      ctx.stroke();

      const mid = (start + end) / 2;
      const tx = cx + Math.cos(mid) * (R - 34);
      const ty = cy + Math.sin(mid) * (R - 34);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(mid + Math.PI/2);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(num), 0, 0);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI*2);
    ctx.fillStyle = "#0d1a2e";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffd27a";
    ctx.stroke();
  }

  function updateBalance() { $("rBalance").textContent = data.balance; }
  function renderHistory() {
    const box = $("rHistory");
    if (!box) return;
    box.innerHTML = "";
    history.slice(-12).forEach(n => {
      const el = document.createElement("div");
      el.className = "r-hist " + colorOf(n);
      el.textContent = n;
      box.appendChild(el);
    });
  }

  function selectBet(type) {
    selectedBet = type;
    document.querySelectorAll(".r-chip").forEach(el => el.classList.remove("selected"));
    if (type && type !== "number") {
      const btn = document.querySelector('.r-chip[data-bet="' + type + '"]');
      if (btn) btn.classList.add("selected");
    } else if (type === "number") {
      $("rBetNumber").classList.add("selected");
    }
  }

  function selectStake(v) {
    selectedStake = v;
    document.querySelectorAll(".r-stake-btn").forEach(el => el.classList.toggle("selected", parseInt(el.dataset.stake,10) === v));
  }

  function spin() {
    if (spinning) return;
    if (!selectedBet) { flashResult("Сначала выбери ставку", "lose"); return; }
    if (selectedStake > data.balance) { flashResult("Недостаточно фишек", "lose"); return; }

    let numberBet = null;
    if (selectedBet === "number") {
      const v = parseInt($("rNumberInput").value, 10);
      if (isNaN(v) || v < 0 || v > 36) { flashResult("Введи число 0–36", "lose"); return; }
      numberBet = v;
    }

    data.balance -= selectedStake;
    updateBalance();
    save();
    spinning = true;
    $("rSpin").disabled = true;
    $("rResult").textContent = "";
    $("rResult").className = "";

    const result = Math.floor(Math.random() * 37);
    const resultIndex = WHEEL_ORDER.indexOf(result);
    const sectors = WHEEL_ORDER.length;
    const anglePer = (Math.PI*2) / sectors;
    const targetRotation = -resultIndex * anglePer;
    const extraTurns = 6 + Math.floor(Math.random() * 4);
    const startRotation = rotation;
    const finalRotation = targetRotation + extraTurns * Math.PI * 2;
    const duration = 4200;
    const startTime = performance.now();

    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

    function animate(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = easeOut(t);
      rotation = startRotation + (finalRotation - startRotation) * eased;
      drawWheel();
      if (t < 1) requestAnimationFrame(animate);
      else {
        rotation = ((finalRotation % (Math.PI*2)) + Math.PI*2) % (Math.PI*2);
        finishSpin(result, numberBet);
      }
    }
    requestAnimationFrame(animate);
  }

  function finishSpin(result, numberBet) {
    spinning = false;
    $("rSpin").disabled = false;
    history.push(result);
    if (history.length > 50) history = history.slice(-50);
    data.history = history;
    renderHistory();

    let win = 0;
    let winText = "";
    const col = colorOf(result);
    if (selectedBet === "red" && col === "red") { win = selectedStake * 2; winText = "Красное!"; }
    else if (selectedBet === "black" && col === "black") { win = selectedStake * 2; winText = "Чёрное!"; }
    else if (selectedBet === "even" && result !== 0 && result % 2 === 0) { win = selectedStake * 2; winText = "Чёт!"; }
    else if (selectedBet === "odd" && result !== 0 && result % 2 === 1) { win = selectedStake * 2; winText = "Нечет!"; }
    else if (selectedBet === "low" && result >= 1 && result <= 18) { win = selectedStake * 2; winText = "1–18!"; }
    else if (selectedBet === "high" && result >= 19 && result <= 36) { win = selectedStake * 2; winText = "19–36!"; }
    else if (selectedBet === "number" && numberBet === result) { win = selectedStake * 36; winText = "Число " + result + "!"; }

    if (win > 0) {
      data.balance += win;
      updateBalance();
      save();
      flashResult("🎉 " + winText + " Выигрыш: +" + win, "win");
      playTone(880, 0.15); setTimeout(() => playTone(1320, 0.2), 120);
    } else {
      flashResult("Выпало " + result + " (" + (col === "red" ? "красное" : col === "black" ? "чёрное" : "зеро") + "). Мимо.", "lose");
      playTone(220, 0.2);
    }
    selectedBet = null;
    document.querySelectorAll(".r-chip").forEach(el => el.classList.remove("selected"));
  }

  function flashResult(text, cls) {
    const el = $("rResult");
    el.textContent = text;
    el.className = cls;
  }

  let audioCtx = null;
  function playTone(freq, dur) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = freq;
      o.connect(g); g.connect(audioCtx.destination);
      const now = audioCtx.currentTime;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.2, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.start(now); o.stop(now + dur + 0.05);
    } catch(e) {}
  }

  function bind() {
    document.querySelectorAll(".r-chip[data-bet]").forEach(el => {
      el.onclick = function() { selectBet(el.dataset.bet); };
    });
    $("rBetNumber").onclick = function() { selectBet("number"); };
    document.querySelectorAll(".r-stake-btn").forEach(el => {
      el.onclick = function() { selectStake(parseInt(el.dataset.stake, 10)); };
    });
    $("rSpin").onclick = spin;
  }

  function init() {
    bind();
    selectStake(10);
    updateBalance();
    renderHistory();
    drawWheel();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
