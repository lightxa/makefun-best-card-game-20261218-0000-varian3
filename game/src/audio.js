// Tiny WebAudio chimes, synthesized offline: no audio files, no network.
let ctx = null;

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ctx.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur);
}

export function chime(kind) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    if (kind === 'bid') { tone(660, 0, 0.12); tone(880, 0.07, 0.14); }
    if (kind === 'bluff') { tone(392, 0, 0.16, 'triangle'); tone(311, 0.1, 0.2, 'triangle'); }
    if (kind === 'win-lot') { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.22)); }
    if (kind === 'lose-lot') { [440, 349, 262].forEach((f, i) => tone(f, i * 0.11, 0.22, 'triangle')); }
    if (kind === 'fanfare') { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.4)); }
  } catch { /* sound is decoration; the game plays silently without it */ }
}
