(function() {
  "use strict";
  const KEY = "CASINO_DATA";

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (typeof d.balance !== "number") d.balance = 100000;
        if (!Array.isArray(d.achievements)) d.achievements = [];
        if (!d.stats) d.stats = { spins: 0, wins: 0, loses: 0, totalWin: 0, totalLose: 0, bestWin: 0 };
        if (!d.theme) d.theme = "classic";
        if (!d.sound) d.sound = true;
        return d;
      }
    } catch(e) {}
    return {
      balance: 100000,
      achievements: [],
      stats: { spins: 0, wins: 0, loses: 0, totalWin: 0, totalLose: 0, bestWin: 0 },
      theme: "classic",
      sound: true
    };
  }
  function save(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch(e) {}
  }

  const ACHIEVEMENTS = [
    { id: "first_win", name: "Первый выигрыш", desc: "Выиграть первый раз", icon: "🏆" },
    { id: "big_win", name: "Крупный выигрыш", desc: "Выиграть 100 000 за раз", icon: "💰" },
    { id: "millionaire", name: "Миллионер", desc: "Накопить 1 000 000", icon: "👑" },
    { id: "lucky_number", name: "Счастливчик", desc: "Угадать число в рулетке", icon: "🎯" },
    { id: "blackjack", name: "21!", desc: "Собрать блэкджек", icon: "🃏" },
    { id: "jackpot", name: "Джекпот", desc: "Сорвать джекпот в слотах", icon: "🎰" },
    { id: "ten_spins", name: "Азартный", desc: "Сделать 10 вращений", icon: "🔥" },
    { id: "hundred_spins", name: "Завсегдатай", desc: "Сделать 100 вращений", icon: "💎" }
  ];

  function unlock(id) {
    const d = load();
    if (!d.achievements.includes(id)) {
      d.achievements.push(id);
      save(d);
      return true;
    }
    return false;
  }
  function has(id) { return load().achievements.includes(id); }

  function recordSpin(win, lose, bet) {
    const d = load();
    d.stats.spins++;
    if (win > 0) { d.stats.wins++; d.stats.totalWin += win; if (win > d.stats.bestWin) d.stats.bestWin = win; }
    if (lose > 0) { d.stats.loses++; d.stats.totalLose += lose; }
    save(d);
    if (d.stats.spins >= 10) unlock("ten_spins");
    if (d.stats.spins >= 100) unlock("hundred_spins");
    if (win >= 100000) unlock("big_win");
  }
  function addBalance(v) {
    const d = load(); d.balance += v; save(d);
    if (d.balance >= 1000000) unlock("millionaire");
  }
  function getBalance() { return load().balance; }

  window.CASINO = {
    load, save, ACHIEVEMENTS, unlock, has, recordSpin, addBalance, getBalance
  };
})();
