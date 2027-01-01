// Todo el sonido se fabrica en el teléfono, no hay archivos de audio.
let ac, out, bus, room, curve, heat = 0, noise, rainG, musicOn = false, next = 0, bar = 0, muted = false, tempo = 0;
try { muted = localStorage.getItem('ik-mute') === '1'; } catch {}
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; try { localStorage.setItem('ik-mute', muted ? '1' : '0'); } catch {} if (out) out.gain.value = muted ? 0 : .8; return muted; }
export function unlock() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : .8;
    const cp = ac.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; cp.attack.value = .002; cp.release.value = .16; out.connect(cp).connect(ac.destination); bus = out;
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the arena's echo: a short burst of fading noise, made once
    const ir = ac.createBuffer(2, ac.sampleRate * 1.1 | 0, ac.sampleRate); for (const c of [0, 1]) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.4); }
    const cv = ac.createConvolver(); cv.buffer = ir; room = ac.createGain(); room.gain.value = .9; const rl = ac.createGain(); rl.gain.value = .32; room.connect(cv).connect(rl).connect(out);
    curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.6));
    const r = ac.createBufferSource(); r.buffer = noise; r.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .4;
    rainG = ac.createGain(); rainG.gain.value = .035; r.connect(f).connect(rainG).connect(out); r.start();
    setInterval(sched, 90);
  }
  if (ac.state !== 'running') ac.resume();
}
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume(); });
function tone(t, f0, f1, dur, vol, type = 'sine') {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02);
}
function hiss(t, dur, vol, f0, f1, type = 'bandpass', q = 1) {
  const s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + dur + .02);
}
// one channel per sound: its place from left to right, its echo and, for blows, some grit
function place(pan, echo, grit) {
  const g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = Math.max(-.75, Math.min(.75, pan * .24)); let last = g;
  if (grit) { const w = ac.createWaveShaper(); w.curve = curve; g.connect(w); last = w; } last.connect(p); p.connect(out); if (echo) { const e = ac.createGain(); e.gain.value = echo; p.connect(e); e.connect(room); } bus = g; setTimeout(() => { p.disconnect(); }, 4000);
}
// what each weapon is made of: [partials, length, volume, wave]
const STUFF = { wood: [[410, 655, 1180], .09, .3, 'triangle'], metal: [[780, 1290, 2140, 3350], .5, .11, 'sine'], rubber: [[900, 1500], .16, .16, 'sawtooth'], soft: [[210, 330], .07, .25, 'triangle'] };
const MADE = { pin: 'wood', bat: 'wood', chair: 'wood', knife: 'metal', pan: 'metal', sword: 'metal', selfie: 'metal', chicken: 'rubber', plunger: 'rubber', noodle: 'rubber', belt: 'soft', flop: 'soft', baguette: 'soft', fish: 'soft' };
export function sfx(k, l = 1, pan = 0, wpn = '') {
  if (!ac || muted || ac.state !== 'running') return; const t = ac.currentTime, v = 1 + (Math.random() - .5) * .14;
  place(pan, { hit: .2 + l * .14, block: .3, super: .6, ko: .9, gong: .8, crowd: .35, yell: .7, land: .2, wall: .5, break: .4, shot: .4, mind: .6 }[k] || 0, k === 'hit' && l > 1);
  if (k === 'swing') hiss(t, .13 + l * .02, .16 + l * .04, 700 * v, 2400 * v, 'bandpass', 1.4);
  else if (k === 'hit') {
    // a blow in layers: the crack of the touch, the slap of the body, the weight below and, for the big ones, the rumble after
    hiss(t, .018, .7 + l * .1, 5200 * v, 2600, 'highpass', .7); hiss(t + .004, .07 + l * .025, .55 + l * .1, 1500 * v, 420, 'bandpass', .8); tone(t, (205 - l * 20) * v, 44, .13 + l * .05, .5 + l * .12);
    if (l >= 2) tone(t + .006, 118 * v, 36, .2 + l * .04, .45, 'triangle'); if (l >= 3) { tone(t, 66, 26, .6, .9); hiss(t + .03, .42, .3, 950, 110, 'lowpass'); for (let n = 0; n < 4; n++) hiss(t + .05 + Math.random() * .16, .03, .16, 2600 + Math.random() * 2400, 1400, 'bandpass', 3); }
    const S = STUFF[MADE[wpn]]; if (S) S[0].forEach((f, n) => tone(t, f * v, f * v * (wpn === 'chicken' ? 1.6 : .96), S[1] / (1 + n * .35), S[2] / (1 + n * .5), S[3]));
  }
  else if (k === 'yell') { const d = l > 2 ? .75 : .16; for (const m of [1, 1.5, 2.02]) tone(t, 300 * m * v, (l > 2 ? 520 : 380) * m, d, .13, 'sawtooth'); hiss(t, d, .18, 1200, 2600, 'bandpass', 2); }
  else if (k === 'key') { hiss(t, l > 2 ? .09 : .03, l > 2 ? .6 : .22, 3200 * v, 1800, 'bandpass', 2); if (l > 2) tone(t, 180, 70, .14, .4, 'square'); }
  else if (k === 'mind') { tone(t, 620 * v, 940, .3, .12); tone(t + .03, 930 * v, 470, .34, .08, 'triangle'); }
  else if (k === 'block') { hiss(t, .03, .4, 3600 * v, 1900, 'bandpass', 1.5); tone(t, 300 * v, 120, .1, .34, 'triangle'); tone(t, 940 * v, 880, .07, .08 + l * .02, 'square'); }
  else if (k === 'step') { hiss(t, .05, .09, 1900 * v, 700, 'bandpass', 1.2); tone(t, 90, 55, .05, .1); }
  // the public: many voices at once, louder for the best moments
  else if (k === 'crowd') { if (l < 3 && t < heat) return; heat = t + 2.5; const d = .7 + l * .45; for (const [f, q, m] of [[520, 1.6, 1], [1050, 2.2, .7], [2300, 2, .32]]) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * .85, t); b.frequency.linearRampToValueAtTime(f * 1.15, t + d * .35); b.frequency.linearRampToValueAtTime(f * .9, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.1 * m * (.6 + l * .3), t + d * .25); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + d + .05); } }
  else if (k === 'land') { tone(t, 95, 40, .12, .3 * l); hiss(t, .1, .12 * l, 700, 200, 'lowpass'); }
  else if (k === 'shot') { tone(t, 260, 900, .22, .16, 'triangle'); hiss(t, .4, .3, 600, 3500); }
  else if (k === 'super') { tone(t, 60, 420, .65, .35, 'sawtooth'); hiss(t, .7, .3, 200, 5000); tone(t + .02, 110, 36, .8, .8); }
  else if (k === 'charge') { tone(t, 120, 700, .3, .22, 'sawtooth'); }
  else if (k === 'ko') { tone(t, 82, 24, 1.6, 1); hiss(t, 1.3, .35, 1600, 90, 'lowpass'); }
  else if (k === 'gong') { for (const [m, a] of [[1, .3], [2.02, .16], [2.74, .12], [4.1, .06]]) tone(t, 98 * m, 95 * m, 2.2 / Math.sqrt(m), a); hiss(t, .1, .2, 800, 300); }
  else if (k === 'ready') { tone(t, 520, 1040, .2, .14, 'triangle'); }
  else if (k === 'coin') { tone(t, 988, 988, .08, .12, 'square'); tone(t + .08, 1319, 1319, .3, .12, 'square'); }
  else if (k === 'break') { hiss(t, .22, .6, 3200, 500, 'bandpass', .8); tone(t, 320, 70, .16, .4, 'square'); }
  else if (k === 'no') tone(t, 160, 110, .16, .16, 'square');
  else if (k === 'ui') tone(t, 380, 520, .06, .14, 'triangle');
}
export function music(on, bpm = 104) { musicOn = on; tempo = bpm; if (ac) next = Math.max(next, ac.currentTime + .05); }
const DRUM = 'X..x..X.X..x.xx.', BASS = [0, 0, 3, 0, 0, 5, 3, -2];
function sched() {
  if (!musicOn || ac.state !== 'running' || muted) { next = ac.currentTime + .05; return; }
  bus = out; while (next < ac.currentTime + .25) {
    const s = bar % 16, c = DRUM[s], st = 60 / tempo / 4;
    if (c === 'X') { tone(next, 96, 38, .3, .34); hiss(next, .05, .1, 500, 200, 'lowpass'); }
    if (c === 'x') tone(next, 170, 90, .13, .13);
    if (s % 4 === 2) hiss(next, .04, .045, 7000, 6000, 'highpass');
    if (s % 2 === 0) { const n = BASS[(bar >> 2) % 8]; tone(next, 55 * 2 ** (n / 12), 54 * 2 ** (n / 12), .2, .1, 'sawtooth'); }
    if ((bar >> 6) % 2 && [0, 3, 6, 10].includes(s)) { const n = [12, 15, 19, 17][(bar >> 1) % 4]; tone(next, 110 * 2 ** (n / 12), 109 * 2 ** (n / 12), .32, .035, 'triangle'); }
    next += st; bar++;
  }
}
