(function() {
  "use strict";
  const FACES = ["⚀","⚁","⚂","⚃","⚄","⚅"];
  const CHIPS = [1000, 5000, 25000, 100000, 250000];
  let currentChip = 1000;
  let selectedBet = null;
  let rolling = false;

  function $(id) { return document.getElementById(id); }
  function fmt(n) { return n.toLocaleString("ru-RU"); }
  function updateBalance() { $("dBalance").textContent = fmt(CASINO.getBalance()); }

  function buildChips() {
    const box = $("d-chips"); box.innerHTML = "";
    CHIPS.forEach(v => {
      const btn = document.createElement("button");
      btn.className = "d-chip-btn" + (v === currentChip ? " selected" : "");
      btn.textContent = (v/1000) + "k";
      btn.onclick = () => {
        currentChip = v;
        document.querySelectorAll(".d-chip-btn").forEach(x => x.classList.remove("selected"));
        btn.classList.add("selected");
        $("dBetTotal").textContent = fmt(currentChip);
      };
      box.appendChild(btn);
    });
    $("dBetTotal").textContent = fmt(currentChip);
  }

  function bindBets() {
    document.querySelectorAll(".d-bet").forEach(el => {
      el.onclick = () => {
        selectedBet = el.dataset.bet;
        document.querySelectorAll(".d-bet").forEach(x => x.classList.remove("selected"));
        el.classList.add("selected");
      };
    });
  }

  function roll() {
    if (rolling) return;
    if (!selectedBet) { $("d-result").textContent = "Выбери ставку"; $("d-result").className = "lose"; return; }
    const d = CASINO.load();
    if (currentChip > d.balance) { $("d-result").textContent = "Недостаточно фишек"; $("d-result").className = "lose"; return; }
    rolling = true;
    $("dRoll").disabled = true;
    $("d-result").textContent = "";
    CASINO.addBalance(-currentChip);
    updateBalance();
    const die1 = $("dDie1"), die2 = $("dDie2");
    die1.classList.add("rolling"); die2.classList.add("rolling");

    let ticks = 0;
    const interval = setInterval(() => {
      die1.textContent = FACES[Math.floor(Math.random()*6)];
      die2.textContent = FACES[Math.floor(Math.random()*6)];
      ticks++;
      if (ticks > 15) {
        clearInterval(interval);
        die1.classList.remove("rolling"); die2.classList.remove("rolling");
        const v1 = 1 + Math.floor(Math.random()*6);
        const v2 = 1 + Math.floor(Math.random()*6);
        die1.textContent = FACES[v1-1];
        die2.textContent = FACES[v2-1];
        $("dSum").textContent = v1 + v2;
        finish(v1, v2);
      }
    }, 80);
  }

  function finish(v1, v2) {
    rolling = false;
    $("dRoll").disabled = false;
    const sum = v1 + v2;
    let win = 0, msg = "";
    if (selectedBet === "low" && sum < 7) { win = currentChip * 2; msg = "Меньше 7!"; }
    else if (selectedBet === "high" && sum > 7) { win = currentChip * 2; msg = "Больше 7!"; }
    else if (selectedBet === "seven" && sum === 7) { win = currentChip * 5; msg = "Ровно 7!"; }
    else if (selectedBet === "double" && v1 === v2) { win = currentChip * 8; msg = "Дубль!"; }

    if (win > 0) {
      CASINO.addBalance(win);
      CASINO.recordSpin(win, 0, currentChip);
      $("d-result").textContent = "🎉 " + msg + " +" + fmt(win);
      $("d-result").className = "win";
      if (win >= 100000) CASINO.unlock("big_win");
    } else {
      CASINO.recordSpin(0, currentChip, currentChip);
      $("d-result").textContent = "Выпало " + sum + ". Мимо. -" + fmt(currentChip);
      $("d-result").className = "lose";
    }
    updateBalance();
  }

  function init() {
    buildChips();
    bindBets();
    updateBalance();
    $("dRoll").onclick = roll;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
