(function() {
  "use strict";
  const SUITS = ["♠","♥","♦","♣"];
  const RANKS = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
  const CHIPS = [1000, 5000, 25000, 100000, 250000];

  let deck = [];
  let dealer = [];
  let player = [];
  let currentChip = 1000;
  let bet = 0;
  let inGame = false;
  let dealerHidden = true;

  function $(id) { return document.getElementById(id); }
  function fmt(n) { return n.toLocaleString("ru-RU"); }
  function load() { return CASINO.load(); }
  function save(d) { CASINO.save(d); }

  function buildDeck() {
    deck = [];
    SUITS.forEach(s => RANKS.forEach(r => deck.push({ r, s })));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  }
  function draw() { return deck.pop(); }
  function cardValue(c) {
    if (c.r === "A") return 11;
    if (["J","Q","K","10"].includes(c.r)) return 10;
    return parseInt(c.r, 10);
  }
  function handValue(hand) {
    let sum = 0, aces = 0;
    hand.forEach(c => { sum += cardValue(c); if (c.r === "A") aces++; });
    while (sum > 21 && aces > 0) { sum -= 10; aces--; }
    return sum;
  }
  function isRed(c) { return c.s === "♥" || c.s === "♦"; }

  function renderCards() {
    const pBox = $("bPlayerCards"); pBox.innerHTML = "";
    player.forEach(c => pBox.appendChild(cardEl(c)));
    const dBox = $("bDealerCards"); dBox.innerHTML = "";
    dealer.forEach((c, i) => {
      if (dealerHidden && i === 1) {
        const el = document.createElement("div"); el.className = "b-card hidden"; el.textContent = "🂠";
        dBox.appendChild(el);
      } else dBox.appendChild(cardEl(c));
    });
    $("bPlayerScore").textContent = player.length ? "(" + handValue(player) + ")" : "";
    $("bDealerScore").textContent = dealer.length ? (dealerHidden ? "(" + cardValue(dealer[0]) + "+?)" : "(" + handValue(dealer) + ")") : "";
  }
  function cardEl(c) {
    const el = document.createElement("div");
    el.className = "b-card" + (isRed(c) ? " red" : "");
    el.innerHTML = c.r + '<div class="b-suit">' + c.s + '</div>';
    return el;
  }

  function buildChips() {
    const box = $("b-chips"); box.innerHTML = "";
    CHIPS.forEach(v => {
      const btn = document.createElement("button");
      btn.className = "b-chip-btn" + (v === currentChip ? " selected" : "");
      btn.textContent = v >= 1000 ? (v/1000) + "k" : v;
      btn.onclick = () => {
        currentChip = v;
        document.querySelectorAll(".b-chip-btn").forEach(x => x.classList.remove("selected"));
        btn.classList.add("selected");
      };
      box.appendChild(btn);
    });
  }

  function placeBet() {
    if (inGame) return;
    const d = load();
    if (currentChip > d.balance) { $("b-result").textContent = "Недостаточно фишек"; $("b-result").className = "lose"; return; }
    bet += currentChip;
    d.balance -= currentChip;
    save(d);
    updateBalance();
    $("bBetTotal").textContent = fmt(bet);
  }

  function updateBalance() { $("bBalance").textContent = fmt(load().balance); }

  function deal() {
    if (inGame) return;
    if (bet === 0) { $("b-result").textContent = "Сделай ставку"; $("b-result").className = "lose"; return; }
    inGame = true;
    dealerHidden = true;
    buildDeck();
    player = [draw(), draw()];
    dealer = [draw(), draw()];
    renderCards();
    $("b-result").textContent = "";
    $("bDeal").disabled = true;
    $("bHit").disabled = false;
    $("bStand").disabled = false;

    if (handValue(player) === 21) {
      setTimeout(() => finish("blackjack"), 400);
    }
  }

  function hit() {
    if (!inGame) return;
    player.push(draw());
    renderCards();
    if (handValue(player) > 21) finish("bust");
  }

  function stand() {
    if (!inGame) return;
    dealerHidden = false;
    renderCards();
    while (handValue(dealer) < 17) {
      dealer.push(draw());
      renderCards();
    }
    setTimeout(() => finish("stand"), 400);
  }

  function finish(reason) {
    inGame = false;
    $("bDeal").disabled = false;
    $("bHit").disabled = true;
    $("bStand").disabled = true;
    dealerHidden = false;
    renderCards();
    const pv = handValue(player), dv = handValue(dealer);
    let win = 0, msg = "", cls = "push";
    if (reason === "blackjack") { win = Math.floor(bet * 2.5); msg = "🃏 Блэкджек! +" + fmt(win); cls = "win"; CASINO.unlock("blackjack"); }
    else if (pv > 21) { msg = "Перебор. -" + fmt(bet); cls = "lose"; }
    else if (dv > 21 || pv > dv) { win = bet * 2; msg = "Победа! +" + fmt(win); cls = "win"; }
    else if (pv === dv) { win = bet; msg = "Ничья. Возврат " + fmt(bet); cls = "push"; }
    else { msg = "Дилер выиграл. -" + fmt(bet); cls = "lose"; }
    if (win > 0) { CASINO.addBalance(win); CASINO.recordSpin(win, 0, bet); }
    else CASINO.recordSpin(0, bet, bet);
    if (win >= 100000) CASINO.unlock("big_win");
    updateBalance();
    $("b-result").textContent = msg;
    $("b-result").className = cls;
    bet = 0;
    $("bBetTotal").textContent = "0";
  }

  function init() {
    buildChips();
    updateBalance();
    $("bDeal").onclick = () => { if (!inGame) { if (bet === 0) { placeBet(); return; } deal(); } };
    $("bHit").onclick = hit;
    $("bStand").onclick = stand;
    document.getElementById("b-chips").addEventListener("click", (e) => {
      if (e.target.classList.contains("b-chip-btn")) placeBet();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
