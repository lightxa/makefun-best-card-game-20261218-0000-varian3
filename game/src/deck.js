// Moonmarket deck: the four moon suits, the eight auction lots, and the
// bid / bluff / peek cards a hand is dealt from. Pure data plus a seeded RNG
// so every market night is reproducible from its seed.

export const SUITS = [
  { id: 'crescent', name: 'Crescent', glyph: '☾', color: '#177a5c' },
  { id: 'comet', name: 'Comet', glyph: '★', color: '#c98a1b' },
  { id: 'tide', name: 'Tide', glyph: '◆', color: '#3153ad' },
  { id: 'ember', name: 'Ember', glyph: '●', color: '#a12c4e' },
];

const LOT_NAMES = [
  'Glass Moonfish', 'Singing Astrolabe', 'Bottled Eclipse', 'Velvet Comet Kite',
  'Pocket Observatory', 'Amber Tide Bell', 'Paper Star Dragon', 'Midnight Seed Vault',
  'Silver Rain Umbrella', 'Clockwork Firefly', 'Frozen Aurora Jar', 'Gilded Dream Map',
];

export const HAND_CARDS = {
  raise2: { kind: 'raise', amount: 2, icon: '▲', title: 'Nudge', desc: 'Raise the bid by 2 real coins.' },
  raise4: { kind: 'raise', amount: 4, icon: '▲▲', title: 'Push', desc: 'Raise the bid by 4 real coins.' },
  raise7: { kind: 'raise', amount: 7, icon: '▲▲▲', title: 'Surge', desc: 'Raise the bid by 7 real coins.' },
  bluff6: { kind: 'bluff', amount: 6, icon: '◐', title: 'Moon Bluff', desc: 'Looks +6, costs nothing. Caught: pay 3, lose lot.' },
  peek: { kind: 'peek', amount: 0, icon: '◎', title: 'Appraise', desc: 'Reveal the true value. Free move.' },
};

const HAND_DECK = [
  'raise2', 'raise2', 'raise2', 'raise4', 'raise4', 'raise4', 'raise7', 'raise7',
  'bluff6', 'bluff6', 'bluff6', 'peek', 'peek', 'raise2', 'raise4', 'bluff6',
];

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shuffled(items, rng) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function buildLots(rng) {
  const names = shuffled(LOT_NAMES, rng).slice(0, 8);
  // Two lots of each suit, so collecting a matching pair is always in reach.
  const suits = shuffled([...SUITS, ...SUITS], rng);
  return names.map((name, i) => {
    const value = 7 + Math.floor(rng() * 13); // true value 7..19
    const spread = 3 + Math.floor(rng() * 3);
    return {
      name, suit: suits[i], value,
      low: Math.max(3, value - spread), high: value + spread,
      appraised: false,
    };
  });
}

export function buildHandDeck(rng) {
  return shuffled(HAND_DECK, rng);
}

export function suitById(id) {
  return SUITS.find((s) => s.id === id);
}
