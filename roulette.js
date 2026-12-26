(function() {
  "use strict";

  const RED = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
  const WHEEL_ORDER = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
  const CHIP_VALUES = [
    { v: 1, cls: "red" },
    { v: 5, cls: "blue" },
    { v: 10, cls: "green" },
    { v: 50, cls: "purple" },
    { v: 100, cls: "gold" }
  ];
  const LS_KEY = "ROULETTE_DATA";

  let data = load();
  let spinning = false;
  let rotation = 0;
  let history = data.history || [];
  let currentChip = 10;
  let bets = [];
  let forcedNumber = null;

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
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    const cx = W/2, cy = H/2;
    const R = Math.min(W,H)/2 - 10;
    ctx.clearRect(0,0,W,H);

    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI*2);
    ctx.fillStyle = "#1a2b45"; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = "#4779ad"; ctx.stroke();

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
      ctx.strokeStyle = "rgba(255,255,255,.15)"; ctx.lineWidth = 1; ctx.stroke();

      const mid = (start + end) / 2;
      const tx = cx + Math.cos(mid) * (R - 34);
      const ty = cy + Math.sin(mid) * (R - 34);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(mid + Math.PI/2);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(num), 0, 0);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI*2);
    ctx.fillStyle = "#0d1a2e"; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "#ffd27a"; ctx.stroke();
  }

  function updateBalance() { const el = $("rBalance"); if (el) el.textContent = data.balance; }
  function renderHistory() {
    const box = $("rHistory"); if (!box) return;
    box.innerHTML = "";
    history.slice(-12).forEach(n => {
      const el = document.createElement("div");
      el.className = "r-hist " + colorOf(n);
      el.textContent = n;
      box.appendChild(el);
    });
  }

  function buildChips() {
    const box = $("r-chips"); if (!box) return;
    box.innerHTML = "";
    CHIP_VALUES.forEach(c => {
      const btn = document.createElement("button");
      btn.className = "r-chip-btn " + c.cls + (c.v === currentChip ? " selected" : "");
      btn.textContent = c.v;
      btn.onclick = () => {
        currentChip = c.v;
        document.querySelectorAll(".r-chip-btn").forEach(x => x.classList.remove("selected"));
        btn.classList.add("selected");
      };
      box.appendChild(btn);
    });
  }

  function buildNumbers() {
    const box = $("rNumbers"); if (!box) return;
    box.innerHTML = "";
    const rows = [
      [3,6,9,12,15,18,21,24,27,30,33,36],
      [2,5,8,11,14,17,20,23,26,29,32,35],
      [1,4,7,10,13,16,19,22,25,28,31,34]
    ];
    rows.forEach(row => {
      row.forEach(n => {
        const el = document.createElement("div");
        el.className = "r-num " + (isRed(n) ? "red" : "black");
        el.textContent = n;
        el.dataset.cell = "number";
        el.dataset.num = n;
        el.onclick = () => placeBet("number", n);
        box.appendChild(el);
      });
    });
  }

  function bindOutside() {
    document.querySelectorAll(".r-out").forEach(el => {
      el.onclick = () => placeBet(el.dataset.bet, null);
    });
    const zero = document.querySelector(".r-zero");
    if (zero) zero.onclick = () => placeBet("number", 0);
  }

  function placeBet(type, num) {
    if (spinning) return;
    if (currentChip > data.balance) { flashResult("Недостаточно фишек", "lose"); return; }
    const existing = bets.find(b => b.type === type && b.num === num);
    if (existing) existing.amount += currentChip;
    else bets.push({ type, num, amount: currentChip });
    data.balance -= currentChip;
    updateBalance();
    save();
    renderBetsOnTable();
    updateTotal();
  }

  function updateTotal() {
    const el = $("rTotal"); if (!el) return;
    el.textContent = bets.reduce((s,b) => s + b.amount, 0);
  }

  function renderBetsOnTable() {
    document.querySelectorAll(".r-num, .r-out, .r-zero").forEach(el => {
      el.classList.remove("has-chip");
      el.removeAttribute("data-chip");
    });
    bets.forEach(b => {
      let sel;
      if (b.type === "number") sel = document.querySelector('.r-num[data-num="' + b.num + '"]');
      else sel = document.querySelector('.r-out[data-bet="' + b.type + '"]');
      if (b.type === "number" && b.num === 0) sel = document.querySelector(".r-zero");
      if (sel) {
        sel.classList.add("has-chip");
        sel.setAttribute("data-chip", b.amount);
      }
    });
  }

  function clearBets() {
    if (spinning) return;
    const total = bets.reduce((s,b) => s + b.amount, 0);
    data.balance += total;
    bets = [];
    updateBalance(); save();
    renderBetsOnTable(); updateTotal();
    flashResult("Ставки очищены", "lose");
  }

  function spin() {
    if (spinning) return;
    if (bets.length === 0) { flashResult("Сделай ставку на столе", "lose"); return; }
    const spinBtn = $("rSpin"); if (spinBtn) spinBtn.disabled = true;
    spinning = true;
    const resEl = $("rResult");
    if (resEl) { resEl.textContent = ""; resEl.className = ""; }

    const result = (forcedNumber !== null) ? forcedNumber : Math.floor(Math.random() * 37);
    forcedNumber = null;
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
        finishSpin(result);
      }
    }
    requestAnimationFrame(animate);
  }

  function finishSpin(result) {
    spinning = false;
    const spinBtn = $("rSpin"); if (spinBtn) spinBtn.disabled = false;
    history.push(result);
    if (history.length > 50) history = history.slice(-50);
    data.history = history;
    renderHistory();

    let win = 0;
    let winText = "";
    const col = colorOf(result);
    bets.forEach(b => {
      let hit = false;
      if (b.type === "number" && b.num === result) { hit = true; win += b.amount * 36; winText = "Число " + result + "!"; }
      else if (b.type === "red" && col === "red") { hit = true; win += b.amount * 2; winText = "Красное!"; }
      else if (b.type === "black" && col === "black") { hit = true; win += b.amount * 2; winText = "Чёрное!"; }
      else if (b.type === "even" && result !== 0 && result % 2 === 0) { hit = true; win += b.amount * 2; winText = "Чёт!"; }
      else if (b.type === "odd" && result !== 0 && result % 2 === 1) { hit = true; win += b.amount * 2; winText = "Нечет!"; }
      else if (b.type === "low" && result >= 1 && result <= 18) { hit = true; win += b.amount * 2; winText = "1–18!"; }
      else if (b.type === "high" && result >= 19 && result <= 36) { hit = true; win += b.amount * 2; winText = "19–36!"; }
      else if (b.type === "1st12" && result >= 1 && result <= 12) { hit = true; win += b.amount * 3; winText = "1st 12!"; }
      else if (b.type === "2st12" && result >= 13 && result <= 24) { hit = true; win += b.amount * 3; winText = "2st 12!"; }
      else if (b.type === "3st12" && result >= 25 && result <= 36) { hit = true; win += b.amount * 3; winText = "3st 12!"; }
      if (hit) b.won = true;
    });

    if (win > 0) {
      data.balance += win;
      updateBalance(); save();
      flashResult("🎉 " + winText + " Выигрыш: +" + win, "win");
      playTone(880, 0.15); setTimeout(() => playTone(1320, 0.2), 120);
    } else {
      flashResult("Выпало " + result + " (" + (col === "red" ? "красное" : col === "black" ? "чёрное" : "зеро") + "). Мимо.", "lose");
      playTone(220, 0.2);
    }
    bets = [];
    renderBetsOnTable(); updateTotal();
  }

  function flashResult(text, cls) {
    const el = $("rResult"); if (!el) return;
    el.textContent = text; el.className = cls;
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

  function openAdmin() {
    const m = $("adminModal"); if (!m) return;
    m.classList.add("open");
    const st = $("adminStatus"); if (st) st.textContent = forcedNumber !== null ? "Задано: " + forcedNumber : "";
    const inp = $("adminNumber"); if (inp) inp.value = forcedNumber !== null ? forcedNumber : "";
  }
  function closeAdmin() { const m = $("adminModal"); if (m) m.classList.remove("open"); }
  function adminSet() {
    const inp = $("adminNumber"); const st = $("adminStatus");
    if (!inp) return;
    const v = parseInt(inp.value, 10);
    if (isNaN(v) || v < 0 || v > 36) { if (st) st.textContent = "Введи число 0–36"; return; }
    forcedNumber = v;
    if (st) st.textContent = "Следующее выпадет: " + v;
  }
  function adminRandom() {
    forcedNumber = null;
    const st = $("adminStatus"); if (st) st.textContent = "Случайно (без подкрутки)";
    const inp = $("adminNumber"); if (inp) inp.value = "";
  }

  function bind() {
    const spinBtn = $("rSpin"); if (spinBtn) spinBtn.onclick = spin;
    const clearBtn = $("rClear"); if (clearBtn) clearBtn.onclick = clearBets;
    const balBox = $("rBalanceBox"); if (balBox) balBox.onclick = openAdmin;
    const aSet = $("adminSet"); if (aSet) aSet.onclick = adminSet;
    const aRand = $("adminRandom"); if (aRand) aRand.onclick = adminRandom;
    const aClose = $("adminClose"); if (aClose) aClose.onclick = closeAdmin;
    const aModal = $("adminModal"); if (aModal) aModal.onclick = (e) => { if (e.target === aModal) closeAdmin(); };
  }

  function init() {
    buildChips();
    buildNumbers();
    bindOutside();
    bind();
    updateBalance();
    renderHistory();
    drawWheel();
    updateTotal();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
