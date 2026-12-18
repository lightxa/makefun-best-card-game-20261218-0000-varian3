// Moonmarket Auction engine: eight lots, one rival, a hand of bid cards.
// Shown bid is what the room sees; real bid is what the leader actually pays.
// A Moon Bluff inflates only the shown bid, for either side, until called.

import { buildLots, buildHandDeck, makeRng, HAND_CARDS } from './deck.js';
import { pickMood, rivalDecides } from './rival.js';

export const TOTAL_LOTS = 8;
export const PAIR_BONUS = 5;

export function newGame(seed = 20261218) {
  const rng = makeRng(seed);
  const state = {
    rng, lots: buildLots(rng), deck: buildHandDeck(rng),
    lotIndex: 0, hand: [], phase: 'title',
    youCoins: 36, vexCoins: 36, youScore: 0, vexScore: 0, // starting purses
    youWon: [], vexWon: [], mood: null,
    shownBid: 0, realBid: 0, leader: 'house',
    playerBluffed: false, vexBluffed: false, vexRaised: false,
    message: '', moodLine: '',
  };
  drawToFive(state);
  return state;
}

export function currentLot(state) {
  return state.lots[state.lotIndex];
}

function drawToFive(state) {
  while (state.hand.length < 5) {
    if (state.deck.length === 0) state.deck = buildHandDeck(state.rng);
    state.hand.push(state.deck.pop());
  }
}

export function startLot(state) {
  const lot = currentLot(state);
  state.mood = pickMood(state.rng);
  state.moodLine = state.mood.line;
  state.shownBid = Math.max(2, Math.floor(lot.low / 2));
  state.realBid = state.shownBid;
  state.leader = 'house';
  state.playerBluffed = false;
  state.vexBluffed = false;
  state.vexRaised = false;
  state.phase = 'bidding';
  state.message = `Lot ${state.lotIndex + 1}: ${lot.name}. The house opens at ${state.shownBid}.`;
  drawToFive(state);
}

// Play a hand card. Returns 'rival' when Vex must answer, else 'stay'.
export function playCard(state, index) {
  if (state.phase !== 'bidding') return 'stay';
  const card = HAND_CARDS[state.hand[index]];
  if (!card) return 'stay';
  if (card.kind === 'raise' && state.shownBid + card.amount > state.youCoins) {
    state.message = `Not enough coins for that raise — you hold ${state.youCoins}. Bluff, appraise, or pass.`;
    return 'stay';
  }
  state.hand.splice(index, 1);
  state.vexRaised = false;
  if (card.kind === 'peek') {
    currentLot(state).appraised = true;
    state.message = `Appraised! The ${currentLot(state).name} is truly worth ${currentLot(state).value}.`;
    drawToFive(state);
    return 'stay';
  }
  if (card.kind === 'bluff') {
    state.shownBid += card.amount;
    state.playerBluffed = true;
    state.leader = 'you';
    state.message = `You flash a Moon Bluff. The room sees ${state.shownBid}; your real bid stays ${state.realBid}.`;
    return 'rival';
  }
  state.shownBid += card.amount;
  state.realBid = state.shownBid;
  state.playerBluffed = false;
  state.leader = 'you';
  state.message = `You raise to ${state.shownBid} real coins.`;
  return 'rival';
}

// Vex answers the player's bid. Returns an event string for the UI.
export function rivalTurn(state) {
  const decision = rivalDecides({
    lot: currentLot(state), shownBid: state.shownBid, mood: state.mood,
    vexCoins: state.vexCoins, playerBluffed: state.playerBluffed,
  }, state.rng);
  state.moodLine = decision.tell;
  if (decision.move === 'call') {
    state.youCoins = Math.max(0, state.youCoins - 3);
    state.message = 'Caught! Your bluff is exposed: pay 3 coins, Vex takes the lot.';
    awardLot(state, 'vex', Math.min(state.vexCoins, Math.max(2, state.realBid - 2)));
    return 'lot-done';
  }
  if (decision.move === 'pass') {
    state.message = `Vex passes. The ${currentLot(state).name} is yours for ${state.realBid}.`;
    awardLot(state, 'you', state.realBid);
    return 'lot-done';
  }
  state.shownBid += decision.amount;
  state.realBid = decision.bluff ? state.realBid : state.shownBid;
  state.vexBluffed = decision.bluff;
  state.vexRaised = true;
  state.leader = 'vex';
  state.message = `Vex raises the room to ${state.shownBid}. Raise, call her bluff, or pass.`;
  drawToFive(state);
  return 'your-move';
}

export function passLot(state) {
  if (state.phase !== 'bidding') return 'stay';
  const price = state.leader === 'vex' ? state.realBid : currentLot(state).low;
  state.message = `You pass. Vex takes the ${currentLot(state).name} for ${price}.`;
  awardLot(state, 'vex', Math.min(state.vexCoins, price));
  return 'lot-done';
}

// Call Vex's bluff after her raise. Right: she pays and you take the lot at
// the pre-raise price. Wrong: you pay 3 and her bid stands.
export function callBluff(state) {
  if (state.phase !== 'bidding' || !state.vexRaised) return 'stay';
  if (state.vexBluffed) {
    state.vexCoins = Math.max(0, state.vexCoins - 4);
    state.message = 'Called it! Vex was bluffing: she pays 4, the lot is yours.';
    awardLot(state, 'you', Math.min(state.youCoins, state.realBid));
    return 'lot-done';
  }
  state.youCoins = Math.max(0, state.youCoins - 3);
  state.vexRaised = false;
  state.message = 'Her bid was honest. You pay 3 for the insult; the bid stands.';
  return 'your-move';
}

function awardLot(state, winner, price) {
  const lot = currentLot(state);
  const won = winner === 'you' ? state.youWon : state.vexWon;
  const pairBonus = won.some((l) => l.suit.id === lot.suit.id) ? PAIR_BONUS : 0;
  if (winner === 'you') {
    state.youCoins = Math.max(0, state.youCoins - price);
    state.youScore += lot.value + pairBonus;
    state.youWon.push(lot);
  } else {
    state.vexCoins = Math.max(0, state.vexCoins - price);
    state.vexScore += lot.value + pairBonus;
    state.vexWon.push(lot);
  }
  if (pairBonus) state.message += ` Matching ${lot.suit.name} pair: +${PAIR_BONUS} bonus!`;
  state.phase = 'lot-done';
}

export function nextLot(state) {
  state.lotIndex += 1;
  if (state.lotIndex >= TOTAL_LOTS) {
    state.phase = 'over';
    return 'over';
  }
  startLot(state);
  return 'bidding';
}

export function finalWealth(state) {
  return {
    you: state.youScore + state.youCoins,
    vex: state.vexScore + state.vexCoins,
  };
}
