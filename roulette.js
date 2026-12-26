(function() {
  "use strict";

  const RED = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
  const WHEEL_ORDER = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
  const CHIP_VALUES = [
    { v: 1000, cls: "red", label: "1k" },
    { v: 5000, cls: "blue", label: "5k" },
    { v: 25000, cls: "green", label: "25k" },
    { v: 100000, cls: "purple", label: "100k" },
    { v: 250000, cls: "gold", label: "250k" }
  ];
  const BONUS_KEY = "ROULETTE_BONUS_DATE_V3";

  let data = CASINO.load();
  let spinning = false;
  let rotation = 0;
  let history = data.history || [];
  let currentChip = 1000;
  let bets = [];
  let lastBets = [];
  let lastSelectedCell = null;
  let forcedQueue = [];
  let sessionStats = { win: 0, lose: 0, spins: 0 };
  let ballAngle = 0;

  function $(id) { return document.getElementById(id); }
  function isRed(n) { return RED.includes(n); }
  function colorOf(n) { return n === 0 ? "green" : (isRed(n) ? "red" : "black"); }
  function fmt(n) { return n.toLocaleString("ru-RU"); }
  function save() { CASINO.save(data); }
  function updateBalance() { const el = $("rBalance"); if (el) el.textContent = fmt(CASINO.getBalance()); }

  function drawWheel() {
    const canvas = $("rWheel"); if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    const cx = W/2, cy = H/2;
    const R = Math.min(W,H)/2 - 10;
    ctx.clearRect(0,0,W,H);

    const grad = ctx.createRadialGradient(cx, cy, R*0.2, cx, cy, R);
    grad.addColorStop(0, "#2a4a75");
    grad.addColorStop(1, "#0d1a2e");
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI*2);
    ctx.fillStyle = grad; ctx.fill();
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
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 4;
      ctx.fillText(String(num), 0, 0);
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI*2);
    ctx.fillStyle = "#0d1a2e"; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "#ffd27a"; ctx.stroke();

    const ballR = R - 18;
    const bx = cx + Math.cos(ballAngle) * ballR;
    const by = cy + Math.sin(ballAngle) * ballR;
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI*2);
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "rgba(255,255,255,.8)"; ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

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
  function renderStats() {
    const w = $("rStatWin"), l = $("rStatLose"), s = $("rStatSpins");
    if (w) { w.textContent = fmt(sessionStats.win); w.className = "r-stat-val win"; }
    if (l) { l.textContent = fmt(sessionStats.lose); l.className = "r-stat-val lose"; }
    if (s) s.textContent = sessionStats.spins;
  }

  function buildChips() {
    const box = $("r-chips"); if (!box) return;
    box.innerHTML = "";
    CHIP_VALUES.forEach(c => {
      const btn = document.createElement("button");
      btn.className = "r-chip-btn " + c.cls + (c.v === currentChip ? " selected" : "");
      btn.textContent = c.label;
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
    if (currentChip > CASINO.getBalance()) { flashResult("Недостаточно фишек", "lose"); return; }
    lastSelectedCell = { type, num };
    const existing = bets.find(b => b.type === type && b.num === num);
    if (existing) existing.amount += currentChip;
    else bets.push({ type, num, amount: currentChip });
    CASINO.addBalance(-currentChip);
    updateBalance(); save();
    renderBetsOnTable(); updateTotal();
  }

  function updateTotal() {
    const el = $("rTotal"); if (!el) return;
    el.textContent = fmt(bets.reduce((s,b) => s + b.amount, 0));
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
        sel.setAttribute("data-chip", shortAmt(b.amount));
      }
    });
  }
  function shortAmt(v) {
    if (v >= 1000000) return Math.round(v/100000)/10 + "M";
    if (v >= 1000) return Math.round(v/100)/10 + "k";
    return String(v);
  }

  function clearBets() {
    if (spinning) return;
    const total = bets.reduce((s,b) => s + b.amount, 0);
    CASINO.addBalance(total);
    bets = [];
    updateBalance(); save();
    renderBetsOnTable(); updateTotal();
    flashResult("Ставки очищены", "lose");
  }

  function repeatBets() {
    if (spinning) return;
    if (lastBets.length === 0) { flashResult("Нет прошлых ставок", "lose"); return; }
    let need = 0;
    lastBets.forEach(b => need += b.amount);
    if (need > CASINO.getBalance()) { flashResult("Недостаточно фишек для повтора", "lose"); return; }
    bets = lastBets.map(b => Object.assign({}, b));
    CASINO.addBalance(-need);
    updateBalance(); save();
    renderBetsOnTable(); updateTotal();
    flashResult("Ставки повторены", "win");
  }

  function allIn() {
    if (spinning) return;
    const bal = CASINO.getBalance();
    if (bal <= 0) { flashResult("Нет фишек", "lose"); return; }
    if (!lastSelectedCell && bets.length === 0) {
      flashResult("Сначала выбери ставку на столе", "lose");
      return;
    }
    if (bets.length > 0) {
      const last = bets[bets.length - 1];
      last.amount += bal;
    } else {
      bets.push({ type: lastSelectedCell.type, num: lastSelectedCell.num, amount: bal });
    }
    CASINO.addBalance(-bal);
    updateBalance(); save();
    renderBetsOnTable(); updateTotal();
    flashResult("Всё поставлено: " + fmt(bal), "win");
  }

  function nextForced() {
    if (forcedQueue.length > 0) return forcedQueue.shift();
    return null;
  }

  function spin() {
    if (spinning) return;
    if (bets.length === 0) { flashResult("Сделай ставку на столе", "lose"); return; }
    spinning = true;
    const spinBtn = $("rSpin"); if (spinBtn) spinBtn.disabled = true;
    const resEl = $("rResult"); if (resEl) { resEl.textContent = ""; resEl.className = ""; }

    const forced = nextForced();
    const result = (forced !== null && forced !== undefined) ? forced : Math.floor(Math.random() * 37);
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

    let lastTick = 0;
    function animate(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = easeOut(t);
      rotation = startRotation + (finalRotation - startRotation) * eased;
      ballAngle = -rotation * 3.2 + Math.sin(now / 180) * 0.08;
      drawWheel();
      if (t < 1) {
        if (now - lastTick > 90) { lastTick = now; playTone(1200 - 400 * eased, 0.03, 0.05); }
        requestAnimationFrame(animate);
      } else {
        rotation = ((finalRotation % (Math.PI*2)) + Math.PI*2) % (Math.PI*2);
        ballAngle = rotation + Math.PI/2;
        drawWheel();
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

    let win = 0, winText = "";
    const col = colorOf(result);
    let totalBet = 0;
    bets.forEach(b => { totalBet += b.amount; });
    sessionStats.spins++;
    sessionStats.lose += totalBet;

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

    lastBets = bets.map(b => ({type: b.type, num: b.num, amount: b.amount}));

    if (win > 0) {
      sessionStats.win += win;
      CASINO.addBalance(win);
      CASINO.recordSpin(win, 0, totalBet);
      CASINO.unlock("first_win");
      if (win >= 100000) CASINO.unlock("big_win");
      updateBalance();
      flashResult("🎉 " + winText + " Выигрыш: +" + fmt(win), "win");
      playTone(880, 0.15); setTimeout(() => playTone(1320, 0.2), 120);
      if (navigator.vibrate) navigator.vibrate([50,30,50]);
      spawnConfetti();
      flashCell(result);
    } else {
      CASINO.recordSpin(0, totalBet, totalBet);
      flashResult("Выпало " + result + " (" + (col === "red" ? "красное" : col === "black" ? "чёрное" : "зеро") + "). Мимо.", "lose");
      playTone(220, 0.2);
    }
    bets = [];
    renderBetsOnTable(); updateTotal(); renderStats();
  }

  function flashCell(n) {
    let el;
    if (n === 0) el = document.querySelector(".r-zero");
    else el = document.querySelector('.r-num[data-num="' + n + '"]');
    if (el) {
      el.classList.add("flash");
      setTimeout(() => el.classList.remove("flash"), 700);
    }
  }

  function spawnConfetti() {
    const emojis = ["🎉","✨","💫","⭐","💰","🎊","🪙"];
    const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    for (let i = 0; i < 24; i++) {
      const p = document.createElement("div");
      p.className = "confetti";
      p.textContent = emojis[i % emojis.length];
      p.style.left = cx + "px";
      p.style.top = cy + "px";
      const angle = (Math.PI * 2 * i) / 24 + Math.random() * 0.3;
      const dist = 120 + Math.random() * 160;
      p.style.setProperty("--dx", Math.cos(angle) * dist + "px");
      p.style.setProperty("--dy", Math.sin(angle) * dist - 60 + "px");
      document.body.appendChild(p);
      setTimeout(() => { if (p.parentNode) p.parentNode.removeChild(p); }, 1100);
    }
  }

  function flashResult(text, cls) {
    const el = $("rResult"); if (!el) return;
    el.textContent = text; el.className = cls;
  }

  let audioCtx = null;
  function playTone(freq, dur, vol) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = freq;
      o.connect(g); g.connect(audioCtx.destination);
      const now = audioCtx.currentTime;
      const v = vol || 0.15;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(v, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.start(now); o.stop(now + dur + 0.05);
    } catch(e) {}
  }

  function openAdmin() {
    const m = $("adminModal"); if (!m) return;
    m.classList.add("open");
    const st = $("adminStatus"); if (st) st.textContent = forcedQueue.length ? "Очередь: " + forcedQueue.join(", ") : "";
    const inp = $("adminQueue"); if (inp) inp.value = "";
  }
  function closeAdmin() { const m = $("adminModal"); if (m) m.classList.remove("open"); }
  function adminSet() {
    const inp = $("adminQueue"); const st = $("adminStatus");
    if (!inp) return;
    const parts = inp.value.split(/[,\s]+/).map(x => parseInt(x, 10));
    const valid = parts.filter(v => !isNaN(v) && v >= 0 && v <= 36);
    if (valid.length === 0) { if (st) st.textContent = "Введи числа 0–36 через запятую"; return; }
    forcedQueue = valid;
    if (st) st.textContent = "Очередь: " + forcedQueue.join(", ");
  }
  function adminRandom() {
    forcedQueue = [];
    const st = $("adminStatus"); if (st) st.textContent = "Случайно (очередь очищена)";
    const inp = $("adminQueue"); if (inp) inp.value = "";
  }
  function adminAddBalance() {
    CASINO.addBalance(500000);
    updateBalance();
    const st = $("adminStatus"); if (st) st.textContent = "+500000 фишек";
  }

  function checkDailyBonus() {
    try {
      const today = new Date().toISOString().slice(0,10);
      const last = localStorage.getItem(BONUS_KEY);
      if (last !== today) {
        localStorage.setItem(BONUS_KEY, today);
        CASINO.addBalance(10000);
        updateBalance();
        const b = $("r-bonus");
        if (b) {
          b.textContent = "🎁 Ежедневный бонус: +10 000 фишек!";
          b.style.display = "block";
          setTimeout(() => b.classList.add("show"), 50);
          setTimeout(() => { b.classList.remove("show"); setTimeout(() => b.style.display = "none", 400); }, 3500);
        }
      }
    } catch(e) {}
  }

  function bind() {
    const spinBtn = $("rSpin"); if (spinBtn) spinBtn.onclick = spin;
    const clearBtn = $("rClear"); if (clearBtn) clearBtn.onclick = clearBets;
    const repBtn = $("rRepeat"); if (repBtn) repBtn.onclick = repeatBets;
    const allInBtn = $("rAllIn"); if (allInBtn) allInBtn.onclick = allIn;
    const balBox = $("rBalanceBox"); if (balBox) balBox.onclick = openAdmin;
    const aSet = $("adminSet"); if (aSet) aSet.onclick = adminSet;
    const aRand = $("adminRandom"); if (aRand) aRand.onclick = adminRandom;
    const aAdd = $("adminAddBalance"); if (aAdd) aAdd.onclick = adminAddBalance;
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
    renderStats();
    drawWheel();
    updateTotal();
    checkDailyBonus();
    setInterval(() => { if (!spinning) { ballAngle += 0.02; drawWheel(); } }, 50);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
