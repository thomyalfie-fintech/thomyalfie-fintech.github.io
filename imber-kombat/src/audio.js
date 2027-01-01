// Todo el sonido se fabrica en el teléfono, no hay archivos de audio.
let ac, out, noise, rainG, musicOn = false, next = 0, bar = 0, muted = false, tempo = 0;
try { muted = localStorage.getItem('ik-mute') === '1'; } catch {}
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; try { localStorage.setItem('ik-mute', muted ? '1' : '0'); } catch {} if (out) out.gain.value = muted ? 0 : .8; return muted; }
export function unlock() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : .8;
    const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const r = ac.createBufferSource(); r.buffer = noise; r.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .4;
    rainG = ac.createGain(); rainG.gain.value = .035; r.connect(f).connect(rainG).connect(out); r.start();
    setInterval(sched, 90);
  }
  if (ac.state !== 'running') ac.resume();
}
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume(); });
function tone(t, f0, f1, dur, vol, type = 'sine') {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
}
function hiss(t, dur, vol, f0, f1, type = 'bandpass', q = 1) {
  const s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .02);
}
export function sfx(k, l = 1) {
  if (!ac || muted || ac.state !== 'running') return; const t = ac.currentTime, v = 1 + (Math.random() - .5) * .14;
  if (k === 'swing') hiss(t, .13 + l * .02, .16 + l * .04, 700 * v, 2400 * v, 'bandpass', 1.4);
  else if (k === 'hit') { tone(t, (190 - l * 22) * v, 42, .14 + l * .06, .55 + l * .12); hiss(t, .06 + l * .03, .5 + l * .08, 2600 * v, 500, 'lowpass'); if (l >= 3) { tone(t, 72, 28, .5, .8); hiss(t, .35, .25, 900, 120, 'lowpass'); } }
  else if (k === 'yell') { const d = l > 2 ? .75 : .16; for (const m of [1, 1.5, 2.02]) tone(t, 300 * m * v, (l > 2 ? 520 : 380) * m, d, .13, 'sawtooth'); hiss(t, d, .18, 1200, 2600, 'bandpass', 2); }
  else if (k === 'key') { hiss(t, l > 2 ? .09 : .03, l > 2 ? .6 : .22, 3200 * v, 1800, 'bandpass', 2); if (l > 2) tone(t, 180, 70, .14, .4, 'square'); }
  else if (k === 'mind') { tone(t, 620 * v, 940, .3, .12); tone(t + .03, 930 * v, 470, .34, .08, 'triangle'); }
  else if (k === 'block') { tone(t, 420 * v, 210, .09, .22, 'square'); hiss(t, .07, .3, 3800, 1500); }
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
  while (next < ac.currentTime + .25) {
    const s = bar % 16, c = DRUM[s], st = 60 / tempo / 4;
    if (c === 'X') { tone(next, 96, 38, .3, .34); hiss(next, .05, .1, 500, 200, 'lowpass'); }
    if (c === 'x') tone(next, 170, 90, .13, .13);
    if (s % 4 === 2) hiss(next, .04, .045, 7000, 6000, 'highpass');
    if (s % 2 === 0) { const n = BASS[(bar >> 2) % 8]; tone(next, 55 * 2 ** (n / 12), 54 * 2 ** (n / 12), .2, .1, 'sawtooth'); }
    if ((bar >> 6) % 2 && [0, 3, 6, 10].includes(s)) { const n = [12, 15, 19, 17][(bar >> 1) % 4]; tone(next, 110 * 2 ** (n / 12), 109 * 2 ** (n / 12), .32, .035, 'triangle'); }
    next += st; bar++;
  }
}
