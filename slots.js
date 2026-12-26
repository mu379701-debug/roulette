(function() {
  "use strict";
  const SYMBOLS = ["🍒","🍋","🍊","🔔","⭐","💎","7️⃣"];
  const WEIGHTS = [30,25,20,12,8,4,1];
  const CHIPS = [1000, 5000, 25000, 100000, 250000];
  let currentChip = 1000;
  let spinning = false;

  function $(id) { return document.getElementById(id); }
  function fmt(n) { return n.toLocaleString("ru-RU"); }
  function pickSymbol() {
    const total = WEIGHTS.reduce((a,b) => a+b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < SYMBOLS.length; i++) {
      r -= WEIGHTS[i];
      if (r <= 0) return SYMBOLS[i];
    }
    return SYMBOLS[0];
  }
  function buildChips() {
    const box = $("s-chips"); box.innerHTML = "";
    CHIPS.forEach(v => {
      const btn = document.createElement("button");
      btn.className = "s-chip-btn" + (v === currentChip ? " selected" : "");
      btn.textContent = (v/1000) + "k";
      btn.onclick = () => {
        currentChip = v;
        document.querySelectorAll(".s-chip-btn").forEach(x => x.classList.remove("selected"));
        btn.classList.add("selected");
        $("sBetTotal").textContent = fmt(currentChip);
      };
      box.appendChild(btn);
    });
    $("sBetTotal").textContent = fmt(currentChip);
  }
  function updateBalance() { $("sBalance").textContent = fmt(CASINO.getBalance()); }
  function renderReels(vals) {
    for (let i = 0; i < 3; i++) $("sReel" + i).textContent = vals[i] || "❓";
  }
  function spin() {
    if (spinning) return;
    const d = CASINO.load();
    if (currentChip > d.balance) { $("s-result").textContent = "Недостаточно фишек"; $("s-result").className = "lose"; return; }
    spinning = true;
    $("sSpin").disabled = true;
    $("s-result").textContent = "";
    CASINO.addBalance(-currentChip);
    updateBalance();

    const final = [pickSymbol(), pickSymbol(), pickSymbol()];
    const reels = [0,1,2].map(i => $("sReel"+i));
    reels.forEach(r => r.classList.add("spinning"));

    let ticks = 0;
    const interval = setInterval(() => {
      reels.forEach(r => r.textContent = pickSymbol());
      ticks++;
      if (ticks > 18) {
        clearInterval(interval);
        reels.forEach(r => r.classList.remove("spinning"));
        renderReels(final);
        finish(final);
      }
    }, 70);
  }
  function finish(vals) {
    spinning = false;
    $("sSpin").disabled = false;
    let mult = 0;
    if (vals[0] === vals[1] && vals[1] === vals[2]) {
      const sym = vals[0];
      if (sym === "7️⃣") mult = 50;
      else if (sym === "💎") mult = 20;
      else if (sym === "⭐") mult = 10;
      else if (sym === "🔔") mult = 5;
      else mult = 3;
    } else if (vals[0] === vals[1] || vals[1] === vals[2] || vals[0] === vals[2]) {
      mult = 1.5;
    }
    let win = Math.floor(currentChip * mult);
    if (win > 0) {
      CASINO.addBalance(win);
      CASINO.recordSpin(win, 0, currentChip);
      $("s-result").textContent = "🎉 Выигрыш: +" + fmt(win) + " (×" + mult + ")";
      $("s-result").className = "win";
      if (mult >= 50) CASINO.unlock("jackpot");
      if (win >= 100000) CASINO.unlock("big_win");
    } else {
      CASINO.recordSpin(0, currentChip, currentChip);
      $("s-result").textContent = "Мимо. -" + fmt(currentChip);
      $("s-result").className = "lose";
    }
    updateBalance();
  }
  function init() {
    buildChips();
    updateBalance();
    renderReels(["🍒","🍋","🍊"]);
    $("sSpin").onclick = spin;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
