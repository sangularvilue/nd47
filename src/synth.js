// Sound synthesis for src/audio.js: plain functions from numbers to samples. This file is also its own worker, so building the
// sound bank (a few seconds of work, most of it the crowd) never touches the frame rate. It must not import anything.
export const SR = 24000; const TAU = Math.PI * 2;
export const rngOf = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- synthesis ----------
export function level(a, rms = 0.1) { let s = 0; for (const v of a) s += v * v; const k = rms / (Math.sqrt(s / a.length) || 1); for (let i = 0; i < a.length; i++) a[i] *= k; return a; }
export function peak(a, p = 0.9) { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); const k = p / (m || 1); for (let i = 0; i < a.length; i++) a[i] *= k; return a; }
// make a seamless loop: the tail is cross-faded into the head (equal power), and dropped
export function loopable(a, sec = 0.6) { const n = Math.floor(sec * SR), L = a.length - n, o = a.slice(0, L); for (let i = 0; i < n; i++) { const t = i / n; o[i] = a[i] * Math.sin(t * Math.PI / 2) + a[L + i] * Math.cos(t * Math.PI / 2); } return o; }
export function pink(sec, rng) { const a = new Float32Array(sec * SR); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < a.length; i++) { const w = rng() * 2 - 1; b0 = 0.997 * b0 + w * 0.0299; b1 = 0.963 * b1 + w * 0.0963; b2 = 0.57 * b2 + w * 0.2526; a[i] = b0 + b1 + b2 + w * 0.05; } return level(loopable(a)); }
// two-pole resonator, unity-ish gain at the centre
const reso = () => ({ a: 0, b: 0, c1: 0, c2: 0, g: 0, set(f, bw) { const r = Math.exp(-Math.PI * bw / SR); this.c1 = 2 * r * Math.cos(TAU * f / SR); this.c2 = -r * r; this.g = (1 - r * r) * 0.7; }, run(x) { const y = this.g * x + this.c1 * this.a + this.c2 * this.b; this.b = this.a; this.a = y; return y; } });

const VOWELS = [[730, 1090, 2440], [270, 2290, 3010], [530, 1840, 2480], [660, 1720, 2410], [570, 840, 2410], [440, 1020, 2240], [300, 870, 2240], [640, 1190, 2390], [490, 1350, 1690]];
// One talker: glottal pulses through moving formants, broken into syllables, phrases and breaths. Not speech, just its shape.
export function talker(out, rng, gain) {
  const f0 = rng() < 0.55 ? 95 + rng() * 45 : 170 + rng() * 60, tract = f0 > 160 ? 1.16 : 1, R = [reso(), reso(), reso()];
  let i = Math.floor(-rng() * SR), ph = 0, F = VOWELS[0].slice(), lp = 0;
  while (i < out.length) {
    const words = 4 + Math.floor(rng() * 12), loud = gain * (0.6 + rng() * 0.7);
    for (let w = 0; w < words && i < out.length; w++) {
      const n = Math.floor((0.11 + rng() * 0.14) * SR), v = VOWELS[Math.floor(rng() * VOWELS.length)], stress = 0.55 + rng() * 0.6, hiss = rng() < 0.35 ? Math.floor(0.05 * SR) : 0, pit = f0 * (1.12 - 0.22 * w / words + (stress - 0.8) * 0.25);
      const F0 = F.slice();
      for (let k = 0; k < n; k++, i++) {
        if (k % 48 === 0) { const t = Math.min(1, k / (n * 0.45)); for (let q = 0; q < 3; q++) { F[q] = F0[q] + (v[q] * tract - F0[q]) * t; R[q].set(F[q], [80, 110, 170][q]); } }
        ph += pit * (1 + 0.012 * Math.sin(i * 0.0016)) / SR; let x = 0; if (ph >= 1) { ph -= 1; x = 9; }
        const env = Math.sin(Math.PI * (k + 0.5) / n) ** 0.7 * stress; x += (rng() - 0.5) * 0.35; lp += (x - lp) * 0.5;
        const y = R[0].run(lp) + R[1].run(lp) * 0.55 + R[2].run(lp) * 0.28 + (k < hiss ? (rng() - 0.5) * 0.1 : 0);
        if (i >= 0 && i < out.length) out[i] += y * env * loud;
      }
      if (rng() < 0.3) i += Math.floor(rng() * 0.07 * SR);
    }
    i += Math.floor((0.25 + rng() * rng() * 3.2) * SR);
  }
  return out;
}
// a hall-ish noise tail, used for the bells and indoor steps
export function impulse(sec, rng) { const a = new Float32Array(sec * SR); let l = 0; for (let i = 0; i < a.length; i++) { const t = i / a.length; l += ((rng() * 2 - 1) - l) * (0.75 - 0.6 * t); a[i] = l * (1 - t) ** 3.2 * Math.min(1, i / 180); } return level(a, 1 / Math.sqrt(a.length)); } // unit energy
// whistles and calls: segments of [seconds, f0, f1, amplitude, harmonics, roughness]; f = 0 is silence
export function call(segs, rng) {
  const a = new Float32Array(Math.ceil(segs.reduce((s, q) => s + q[0], 0.05) * SR)); let i = 0, ph = 0;
  for (const [sec, f0, f1, amp = 1, harm = 1, rough = 0] of segs) { const n = Math.floor(sec * SR); let nz = 0;
    for (let k = 0; k < n; k++, i++) { const t = k / n; if (!f0) continue; nz += ((rng() - 0.5) - nz) * 0.25; const f = f0 * (f1 / f0) ** t * (1 + nz * rough * 0.6); ph += TAU * f / SR; let y = 0; for (let h = 1; h <= harm && f * h < SR * 0.45; h++) y += Math.sin(ph * h) / h ** (harm > 3 ? 0.55 : 1.4); a[i] = y * amp * Math.min(1, t * 9, (1 - t) * 5) * (1 - rough * 0.5 + nz * rough * 3); } }
  return peak(a, 0.8);
}
export const BIRDS = {
  chickadee: (r) => { const k = 0.97 + r() * 0.06; return call([[0.38, 3900 * k, 3820 * k], [0.09, 0], [0.42, 3350 * k, 3300 * k, 0.8]], r); },
  cardinal: (r) => { const s = [], n = 4 + Math.floor(r() * 5), k = 0.95 + r() * 0.1; for (let i = 0; i < n; i++) s.push([0.17, 4300 * k, 2050 * k, 0.6 + 0.4 * i / n, 2], [0.09, 0]); return call(s, r); },
  jay: (r) => { const s = []; for (let i = 0, n = 1 + Math.floor(r() * 3); i < n; i++) s.push([0.3 + r() * 0.12, 1500, 1180, 1, 6, 0.55], [0.18, 0]); return call(s, r); },
  crow: (r) => { const s = []; for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) s.push([0.06, 420, 540, 0.7, 7, 0.8], [0.22, 540, 450, 1, 7, 0.8], [0.26 + r() * 0.1, 0]); return call(s, r); },
  sparrow: (r) => { const s = []; for (let i = 0, n = 4 + Math.floor(r() * 7); i < n; i++) { const f = 3300 + r() * 1500; s.push([0.035, f, f * 1.25, 0.8, 2], [0.045, f * 1.25, f * 0.85, 1, 2], [0.12 + r() * 0.25, 0]); } return call(s, r); },
  goose: (r) => { const s = []; for (let i = 0, n = 2 + Math.floor(r() * 4); i < n; i++) s.push([0.1, 330, 360, 0.7, 8, 0.25], [0.2, 520, 450, 1, 7, 0.3], [0.25 + r() * 0.5, 0]); return call(s, r); },
};
// a swinging bronze bell: hum, prime, minor-third tierce, quint, nominal and the upper partials, each with its own decay and a slow beat
export function bell(f, rng, sec = 7) {
  const a = new Float32Array(sec * SR), P = [[0.5, 0.45, 6.5], [1, 0.7, 4.2], [1.19, 0.6, 3.2], [1.5, 0.25, 2.2], [2, 1, 2.4], [2.51, 0.28, 1.3], [2.66, 0.25, 1.1], [3.01, 0.4, 1], [4.17, 0.3, 0.6], [5.43, 0.2, 0.4], [6.8, 0.12, 0.25]];
  for (const [m, g, d] of P) for (const s of [-1, 1]) { const w = TAU * f * m * (1 + s * (0.0006 + rng() * 0.0008)) / SR; if (w > 2.8) continue; const c = 2 * Math.cos(w), k = Math.exp(-3.2 / (d * SR)); let y1 = 0, y2 = -Math.sin(w), e = g; for (let i = 0; i < a.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; a[i] += y * e; e *= k; } }
  for (let i = 0; i < 240; i++) a[i] *= i / 240; for (let i = 0; i < 2400; i++) a[a.length - 1 - i] *= i / 2400;
  return peak(a, 0.85);
}
// small waves meeting a stone edge: slow swells of dark noise plus scattered bubbles
export function lapping(sec, rng) {
  const a = new Float32Array(sec * SR); let l = 0, m = 0;
  for (let t = 0; t < sec; t += 0.7 + rng() * 1.3) { const n = Math.floor((0.7 + rng() * 0.8) * SR), g = 0.4 + rng() * 0.6, s = Math.floor(t * SR); for (let k = 0; k < n && s + k < a.length; k++) { const u = k / n, e = Math.min(1, u * 7) * (1 - u) ** 2; l += ((rng() * 2 - 1) - l) * (0.05 + 0.16 * e); m += (l - m) * 0.012; a[s + k] += (l - m) * e * g; }
    for (let b = 0, q = 1 + rng() * 4; b < q; b++) { const f = 380 + rng() * 900, i0 = s + Math.floor(rng() * 0.6 * SR), dn = Math.floor((0.03 + rng() * 0.05) * SR), bg = (0.04 + rng() * 0.09) * g; let ph = 0; for (let k = 0; k < dn && i0 + k < a.length; k++) { ph += TAU * f * (1 + 0.5 * k / dn) / SR; a[i0 + k] += Math.sin(ph) * bg * Math.sin(Math.PI * k / dn) ** 2; } } }
  return level(loopable(a, 0.8), 0.09);
}
export function splash(sec, rng) { const a = new Float32Array(sec * SR); let l = 0, h = 0; for (let i = 0; i < a.length; i++) { const w = rng() * 2 - 1; l += (w - l) * 0.45; h += (l - h) * 0.05; a[i] = l - h; } for (let b = 0; b < sec * 70; b++) { const f = 700 + rng() * 2600, i0 = Math.floor(rng() * (a.length - 900)), g = rng() * 0.5; for (let k = 0; k < 700; k++) a[i0 + k] += Math.sin(TAU * f * k / SR) * g * Math.exp(-k / 130); } return level(loopable(a), 0.09); }
// one footfall: heel, then a softer toe. grass and leaves are mostly friction, stone mostly click.
const STEP = { grass: { thump: 0.5, tf: 70, click: 0, fric: 0.5, lo: 0.25, hi: 0.03, toe: 0.09, crackle: 0.12 }, leaves: { thump: 0.35, tf: 70, click: 0, fric: 0.7, lo: 0.55, hi: 0.12, toe: 0.1, crackle: 0.9 }, paved: { thump: 0.6, tf: 95, click: 0.55, fric: 0.16, lo: 0.4, hi: 0.08, toe: 0.085, crackle: 0.04 }, stone: { thump: 0.45, tf: 110, click: 0.9, fric: 0.1, lo: 0.5, hi: 0.1, toe: 0.085, crackle: 0 }, gravel: { thump: 0.5, tf: 80, click: 0.1, fric: 0.6, lo: 0.6, hi: 0.15, toe: 0.09, crackle: 0.7 } };
export function footstep(kind, rng) {
  const s = STEP[kind] || STEP.paved, n = Math.floor(0.34 * SR), a = new Float32Array(n); let l = 0, h = 0;
  const hit = (t0, g) => { const i0 = Math.floor(t0 * SR), f = s.tf * (0.9 + rng() * 0.2), cf = 1500 + rng() * 700;
    for (let k = 0; i0 + k < n; k++) { const t = k / SR; l += ((rng() * 2 - 1) - l) * s.lo; h += (l - h) * s.hi; a[i0 + k] += g * Math.min(1, k / 24) * (s.thump * Math.sin(TAU * f * t * (1 - t)) * Math.exp(-t * 42) + s.click * (Math.sin(TAU * cf * t) * 0.35 + (l - h)) * Math.exp(-t * 190) + s.fric * (l - h) * Math.exp(-t * 26) * 1.6); } };
  hit(0, 1); hit(s.toe * (0.9 + rng() * 0.25), 0.45);
  for (let c = 0, m = s.crackle * 26; c < m; c++) { const i0 = Math.floor(rng() ** 1.4 * 0.2 * SR), g = rng() * 0.35 * s.crackle, d = 18 + rng() * 40; for (let k = 0; k < d * 4 && i0 + k < n; k++) a[i0 + k] += (rng() * 2 - 1) * g * Math.exp(-k / d); }
  for (let i = 0; i < 600; i++) a[n - 1 - i] *= i / 600;
  return peak(a, 0.8);
}
// doors: a latch and a breath of air, a heavy leaf coming home, a locked one rattling, a sliding pair on its track
export function doorSound(kind, rng) {
  const D = { open: 0.55, shut: 0.7, locked: 0.5, slide: 1.1 }[kind], n = Math.floor(D * SR), a = new Float32Array(n);
  const tick = (t0, g, f) => { const i0 = Math.floor(t0 * SR); for (let k = 0; k < 900 && i0 + k < n; k++) { const t = k / SR; a[i0 + k] += g * ((rng() * 2 - 1) * 0.5 * Math.exp(-t * 420) + (Math.sin(TAU * f * t) + 0.6 * Math.sin(TAU * f * 1.73 * t)) * 0.4 * Math.exp(-t * 190)); } };
  const thud = (t0, g, f) => { const i0 = Math.floor(t0 * SR); let l = 0; for (let k = 0; i0 + k < n; k++) { const t = k / SR; l += ((rng() * 2 - 1) - l) * 0.08; a[i0 + k] += g * (Math.sin(TAU * f * t * (1 - 0.6 * t)) * Math.exp(-t * 19) + l * 2.4 * Math.exp(-t * 34)); } };
  const air = (g, k0) => { let l = 0; for (let k = 0; k < n; k++) { l += ((rng() * 2 - 1) - l) * k0; a[k] += l * g * Math.sin(Math.PI * k / n) ** 1.5; } };
  const j = () => 0.93 + rng() * 0.14;
  if (kind === 'open') { tick(0, 0.7, 1500 * j()); tick(0.055, 0.45, 1100 * j()); air(0.35, 0.07); }
  else if (kind === 'shut') { thud(0.01, 1, 74 * j()); tick(0.028, 0.6, 1250 * j()); tick(0.075, 0.25, 1700 * j()); }
  else if (kind === 'locked') { for (let i = 0; i < 3; i++) { tick(i * 0.095, 0.7 - i * 0.12, 900 * j()); thud(i * 0.095, 0.3, 120 * j()); } }
  else { air(1, 0.12); for (let k = 0; k < n; k++) a[k] += 0.12 * Math.sin(TAU * 118 * k / SR) * Math.sin(Math.PI * k / n); thud(0.9, 0.35, 95 * j()); }
  for (let i = 0; i < 480; i++) a[n - 1 - i] *= i / 480;
  return peak(a, 0.8);
}
// an original eight-bar street cadence: bass, snares with rim accents and rolls, a cymbal every other bar
export function cadence(rng) {
  const beat = 60 / 116, bars = 8, a = new Float32Array(Math.ceil((bars * 4 * beat + 1.2) * SR));
  const add = (t, sec, f) => { const i0 = Math.floor(t * SR), n = Math.floor(sec * SR); for (let k = 0; k < n && i0 + k < a.length; k++) a[i0 + k] += f(k / SR); };
  const bass = (t, g, f) => add(t, 0.4, (s) => g * Math.sin(TAU * f * s * (1 - 0.5 * s)) * Math.exp(-s * 13));
  const snare = (t, g) => { for (let p = 0; p < 3; p++) { let l = 0; add(t + rng() * 0.008, 0.13, (s) => { l += ((rng() * 2 - 1) - l) * 0.7; return g * 0.4 * (l + 0.5 * Math.sin(TAU * 330 * s)) * Math.exp(-s * 34); }); } };
  const crash = (t, g) => { let h = 0; add(t, 1.1, (s) => { const w = rng() * 2 - 1; h += (w - h) * 0.4; return g * (w - h) * Math.exp(-s * 5); }); };
  const S = ['x.xxx.xxx.x.xoxo', 'x..xx..xx.xxoooo'], Bd = ['x..x..x.x...x.x.', 'x...x...x.x.x...'];
  for (let b = 0; b < bars; b++) { const v = b % 4 === 3 ? 1 : 0; for (let i = 0; i < 16; i++) { const t = (b * 4 + i / 4) * beat, c = S[v][i]; if (c === 'x') snare(t, i % 4 === 0 ? 0.75 : 0.42); if (c === 'o') { snare(t, 0.4); snare(t + beat / 8, 0.3); } if (Bd[v][i] === 'x') bass(t, i % 8 === 0 ? 1 : 0.7, [58, 70, 84][(i / 2 + b) % 3 | 0]); } if (b % 2 === 0) crash(b * 4 * beat, 0.22); }
  return peak(a, 0.85);
}

// ---------- the bank ----------
export const DOORS = ['open', 'shut', 'locked', 'slide'];
export const SURFACES = ['grass', 'paved', 'leaves', 'stone', 'gravel'];
export function synthesize(job, seed) {
  const r = rngOf(seed), [k, a, b] = job;
  if (k === 'pink') return pink(a, r); if (k === 'impulse') return impulse(a, r); if (k === 'lap') return lapping(a, r); if (k === 'splash') return splash(a, r);
  if (k === 'bird') return BIRDS[a](r); if (k === 'step') return footstep(a, r); if (k === 'door') return doorSound(a, r); if (k === 'bell') return bell(a, r); if (k === 'cadence') return cadence(r);
  if (k === 'crowd') { const o = new Float32Array(b * SR); for (let i = 0; i < a; i++) talker(o, r, 0.35 + r() * r()); return level(loopable(o, 1), 0.1); } // a talkers, b seconds
  throw new Error('unknown sound ' + k);
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = (e) => { const a = synthesize(e.data.job, e.data.seed); self.postMessage({ id: e.data.id, a }, [a.buffer]); };
