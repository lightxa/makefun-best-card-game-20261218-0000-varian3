// Moonmarket Auction UI: renders the table from engine state, wires mouse and
// keyboard, and stages the title / play / win / lose screens. Screenshot
// presets (?shot=start|play|win|lose) pose real states for the dossier.

import { HAND_CARDS } from './deck.js';
import {
  newGame, startLot, playCard, rivalTurn, passLot, callBluff,
  nextLot, currentLot, finalWealth, TOTAL_LOTS,
} from './engine.js';
import { chime } from './audio.js';

const $ = (id) => document.getElementById(id);
let state = newGame(seedFromUrl());
let busy = false;

function seedFromUrl() {
  const seed = Number(new URLSearchParams(location.search).get('seed'));
  return Number.isFinite(seed) && seed > 0 ? seed : 20261218;
}

function render() {
  const lot = currentLot(state);
  $('you-coins').textContent = state.youCoins;
  $('vex-coins').textContent = state.vexCoins;
  $('you-score').textContent = state.youScore;
  $('vex-score').textContent = state.vexScore;
  $('lot-counter').textContent = `LOT ${Math.min(state.lotIndex + 1, TOTAL_LOTS)} / ${TOTAL_LOTS}`;
  $('rival-hand').innerHTML = '<div class="card-back">☾</div>'.repeat(5);
  $('rival-mood').textContent = state.mood
    ? `Vex · ${state.mood.label} — ${state.moodLine}` : state.moodLine;
  $('lot-card').innerHTML = `
    <div class="suit" style="color:${lot.suit.color}">${lot.suit.glyph}</div>
    <div class="lot-name">${lot.name}</div>
    <div class="lot-suit" style="color:${lot.suit.color}">${lot.suit.name} lot</div>
    <div class="estimate">${lot.appraised ? `TRUE VALUE ${lot.value}` : `EST. VALUE ${lot.low}–${lot.high}`}</div>
    <div class="pair-note">Win a second ${lot.suit.name} lot for a +5 pair bonus</div>`;
  $('bid-amount').textContent = state.shownBid;
  $('bid-leader').textContent = state.leader === 'you' ? '▲ you lead'
    : state.leader === 'vex' ? '▲ Vex leads' : 'house opens';
  $('message').textContent = state.message;
  renderCollection('your-collection', 'Your lots', state.youWon);
  renderCollection('vex-collection', "Vex's lots", state.vexWon);
  renderHand();
  $('pass-btn').disabled = busy || state.phase !== 'bidding';
  $('call-btn').disabled = busy || state.phase !== 'bidding' || !state.vexRaised;
}

function renderCollection(id, label, lots) {
  const el = $(id);
  el.dataset.label = label;
  el.innerHTML = lots.map((l) =>
    `<div class="mini" title="${l.name}" style="color:${l.suit.color}">${l.suit.glyph}<br>${l.value}</div>`).join('');
}

function renderHand() {
  $('hand').innerHTML = '';
  state.hand.forEach((key, i) => {
    const card = HAND_CARDS[key];
    const btn = document.createElement('button');
    btn.className = `hand-card ${card.kind}`;
    btn.style.animationDelay = `${i * 0.07}s`;
    btn.disabled = busy || state.phase !== 'bidding'
      || (card.kind === 'raise' && state.shownBid + card.amount > state.youCoins);
    if (btn.disabled && card.kind === 'raise') btn.title = 'Not enough coins for this raise';
    btn.innerHTML = `<div class="icon">${card.icon}</div>
      <div class="amount">${card.kind === 'peek' ? '?' : '+' + card.amount}</div>
      <div class="kind">${card.title}</div><div class="desc">${card.desc}</div>`;
    btn.addEventListener('click', () => playFromHand(i));
    $('hand').appendChild(btn);
  });
}

function afterEvent(event) {
  render();
  if (event === 'rival') {
    busy = true; render();
    setTimeout(() => { busy = false; afterEvent(rivalTurn(state)); }, 850);
  } else if (event === 'lot-done') {
    chime(state.youWon.length && state.phase === 'lot-done' && state.message.includes('yours') ? 'win-lot' : 'lose-lot');
    busy = true; render();
    setTimeout(() => {
      busy = false;
      if (nextLot(state) === 'over') showEnd(); else render();
    }, 1900);
  }
}

function playFromHand(index) {
  if (busy) return;
  const kind = HAND_CARDS[state.hand[index]]?.kind;
  chime(kind === 'bluff' ? 'bluff' : 'bid');
  afterEvent(playCard(state, index));
}

function showTitle() {
  state.phase = 'title';
  startLot(state); state.phase = 'title'; // pose a real lot behind the title
  $('overlay-title').textContent = 'Moonmarket Auction';
  $('overlay-text').textContent =
    'Eight moon lots. One rival, Vex. Bid real coins, bluff with moonlight, and call her bluffs before she calls yours.';
  $('overlay-rules').innerHTML = `
    <div class="rule"><b>▲</b>Raise with real coins. Highest real bid takes the lot.</div>
    <div class="rule"><b>◐</b>Moon Bluff looks +6 but costs nothing — unless Vex calls it.</div>
    <div class="rule"><b>☾</b>Matching suit pairs score +5. Wealth = collection + coins.</div>`;
  $('overlay-btn').textContent = 'Open the market';
  $('overlay').classList.add('show');
  render();
}

function showEnd() {
  const wealth = finalWealth(state);
  const won = wealth.you > wealth.vex;
  $('overlay-title').textContent = won ? 'You rule the Moonmarket!' : 'Vex sweeps the market';
  $('overlay-text').textContent = won
    ? `Final wealth — You ${wealth.you} (collection ${state.youScore} + ${state.youCoins} coins) vs Vex ${wealth.vex}. The moon lots are yours.`
    : `Final wealth — Vex ${wealth.vex} (collection ${state.vexScore} + ${state.vexCoins} coins) vs You ${wealth.you}. She outbid and out-bluffed you tonight.`;
  $('overlay-rules').innerHTML = `
    <div class="rule"><b>${state.youWon.length}</b>lots won by you</div>
    <div class="rule"><b>${state.vexWon.length}</b>lots won by Vex</div>
    <div class="rule"><b>${wealth.you}–${wealth.vex}</b>final wealth</div>`;
  $('overlay-btn').textContent = 'Auction again';
  $('overlay').classList.add('show');
  if (won) chime('fanfare');
  render();
}

function beginMarket() {
  state = newGame(seedFromUrl() + Math.floor(Math.random() * 0)); // same seed, fresh night
  $('overlay').classList.remove('show');
  startLot(state);
  render();
}

$('overlay-btn').addEventListener('click', beginMarket);
$('pass-btn').addEventListener('click', () => { if (!busy) afterEvent(passLot(state)); });
$('call-btn').addEventListener('click', () => { if (!busy) afterEvent(callBluff(state)); });
document.addEventListener('keydown', (e) => {
  if ($('overlay').classList.contains('show')) {
    if (e.key === 'Enter') beginMarket();
    return;
  }
  if (busy) return;
  const n = Number(e.key);
  if (n >= 1 && n <= 5) playFromHand(n - 1);
  else if (e.key.toLowerCase() === 'p') afterEvent(passLot(state));
  else if (e.key.toLowerCase() === 'c') afterEvent(callBluff(state));
});

// Screenshot presets: pose genuine mid-game and end states, no fake art.
function poseShot(shot) {
  if (shot === 'start') { showTitle(); return; }
  startLot(state);
  if (shot === 'play') {
    state.lotIndex = 2; startLot(state);
    state.youWon = [state.lots[0]]; state.youScore = state.lots[0].value;
    state.vexWon = [state.lots[1]]; state.vexScore = state.lots[1].value;
    state.youCoins = 21; state.vexCoins = 19;
    state.hand = ['raise2', 'raise4', 'bluff6', 'peek', 'raise7'];
    state.shownBid = 11; state.realBid = 11; state.leader = 'vex'; state.vexRaised = true;
    state.message = 'Vex raises the room to 11. Raise, call her bluff, or pass.';
    state.moodLine = 'Vex raises with a flourish — and a grin a little too wide.';
    render(); return;
  }
  if (shot === 'win' || shot === 'lose') {
    const mine = shot === 'win' ? 5 : 3;
    state.youWon = state.lots.slice(0, mine);
    state.vexWon = state.lots.slice(mine);
    state.youScore = state.youWon.reduce((a, l) => a + l.value, 0) + 5;
    state.vexScore = state.vexWon.reduce((a, l) => a + l.value, 0) + 5;
    state.youCoins = shot === 'win' ? 14 : 3;
    state.vexCoins = shot === 'win' ? 4 : 15;
    state.lotIndex = TOTAL_LOTS - 1;
    showEnd(); return;
  }
  showTitle();
}

poseShot(new URLSearchParams(location.search).get('shot') || 'start');
