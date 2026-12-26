(function() {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function fmt(n) { return n.toLocaleString("ru-RU"); }

  function render() {
    const d = CASINO.load();
    $("hBalance").textContent = fmt(d.balance);
    $("hSpins").textContent = d.stats.spins;
    $("hWins").textContent = d.stats.wins;
    $("hLoses").textContent = d.stats.loses;
    $("hTotalWin").textContent = fmt(d.stats.totalWin);
    $("hBestWin").textContent = fmt(d.stats.bestWin);

    const box = $("hAchList");
    box.innerHTML = "";
    CASINO.ACHIEVEMENTS.forEach(a => {
      const unlocked = d.achievements.includes(a.id);
      const el = document.createElement("div");
      el.className = "ach" + (unlocked ? "" : " locked");
      el.innerHTML = '<div class="ach-icon">' + a.icon + '</div><div class="ach-info"><div class="ach-name">' + a.name + '</div><div class="ach-desc">' + a.desc + '</div></div>';
      box.appendChild(el);
    });
  }

  function reset() {
    if (!confirm("Сбросить весь прогресс? Баланс станет 100 000, достижения сбросятся.")) return;
    try { localStorage.removeItem("CASINO_DATA"); } catch(e) {}
    render();
    alert("Прогресс сброшен");
  }

  function init() {
    render();
    $("hReset").onclick = reset;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
