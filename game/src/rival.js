// Vex, the rival bidder. Her mood each lot is public information: it sets how
// far past the estimate she will chase, and how often her raise is a bluff.
// Reading the mood and her tell is how the player counters her.

export const MOODS = [
  { id: 'greedy', label: 'GREEDY', chase: 0.95, bluffRate: 0.18, line: 'Vex leans in, purse open. She wants this one.' },
  { id: 'cautious', label: 'CAUTIOUS', chase: 0.62, bluffRate: 0.1, line: 'Vex counts her coins twice. She will fold early.' },
  { id: 'showy', label: 'SHOWY', chase: 0.8, bluffRate: 0.45, line: 'Vex grins at the crowd. Half her raises may be theatre.' },
  // chase = how far toward the estimate she will follow a bid
];

export function pickMood(rng) {
  return MOODS[Math.floor(rng() * MOODS.length)];
}

// Decide Vex's answer to the player's current shown bid.
// Returns { move: 'raise'|'pass'|'call', amount, bluff, tell }.
export function rivalDecides(state, rng) {
  const { lot, shownBid, mood, vexCoins, playerBluffed } = state;
  const estimate = (lot.low + lot.high) / 2;
  const ceiling = Math.min(vexCoins, Math.round(estimate * mood.chase) + 2);

  // A shown bid far above the estimate smells like a Moon Bluff.
  if (playerBluffed && shownBid > estimate + 4 && rng() < 0.55) {
    return { move: 'call', amount: 0, bluff: false, tell: 'Vex squints at your bid… “Show me those coins.”' };
  }
  if (shownBid >= ceiling) {
    return { move: 'pass', amount: 0, bluff: false, tell: 'Vex lowers her paddle. Too rich for her.' };
  }
  const bluff = rng() < mood.bluffRate;
  const amount = bluff ? 6 : 2 + Math.floor(rng() * 4); // honest raise 2..5
  return {
    move: 'raise', amount, bluff,
    tell: bluff
      ? 'Vex raises with a flourish — and a grin a little too wide.'
      : 'Vex raises calmly, eyes on the lot, not on you.',
  };
}
