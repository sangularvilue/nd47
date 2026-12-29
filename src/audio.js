// Sound: everything is synthesised here, no recordings. Layers: wind and leaves, birds, lakes and fountains, crowd at the stadium and
// tailgates, a far-off drumline (an original cadence), the Basilica's bells and the agent's footsteps by surface.
// Nothing is created until the first user gesture; mute and volume are remembered in this browser.
import { inPoly, centroid } from './geo.js';
import { SR, rngOf, BIRDS, DOORS, SURFACES, synthesize } from './synth.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---------- what is underfoot ----------
export function surfaceMap(data) {
  const C = 20, g = new Map(), key = (x, y) => Math.floor(x / C) * 100003 + Math.floor(y / C);
  const put = (x0, y0, x1, y1, v) => { for (let x = Math.floor(x0 / C); x <= Math.floor(x1 / C); x++) for (let y = Math.floor(y0 / C); y <= Math.floor(y1 / C); y++) { const k = x * 100003 + y; let l = g.get(k); if (!l) g.set(k, l = []); l.push(v); } };
  const KIND = { parking: 'paved', asphalt: 'paved', plaza: 'paved', paved: 'paved', court: 'paved', track: 'paved', wood: 'leaves', sand: 'gravel', playground: 'leaves' };
  for (const r of data.roads) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], w = r.w / 2 + 0.2; put(Math.min(a[0], b[0]) - w, Math.min(a[1], b[1]) - w, Math.max(a[0], b[0]) + w, Math.max(a[1], b[1]) + w, { a, b, w, s: r.t === 'steps' ? 'stone' : 'paved' }); }
  for (const q of data.areas) if (KIND[q.t]) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of q.o) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } put(x0, y0, x1, y1, { q, s: KIND[q.t] }); }
  return (x, y) => {
    let area = null; const l = g.get(key(x, y)); if (!l) return 'grass';
    for (const v of l) { if (v.q) { if (!area && inPoly([x, y], v.q.o, v.q.hl || [])) area = v.s; continue; } const ex = v.b[0] - v.a[0], ey = v.b[1] - v.a[1], t = clamp(((x - v.a[0]) * ex + (y - v.a[1]) * ey) / (ex * ex + ey * ey || 1)); if (Math.hypot(x - v.a[0] - ex * t, y - v.a[1] - ey * t) < v.w) return v.s; }
    return area || 'grass';
  };
}
// nearest point on a set of rings: where the water meets the bank closest to the listener
export function nearestEdge(rings, x, y) { let bd = 1e18, bx = 0, by = 0; for (const o of rings) for (let i = 0, k = o.length - 1; i < o.length; k = i++) { const a = o[k], ex = o[i][0] - a[0], ey = o[i][1] - a[1], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1)), px = a[0] + ex * t, py = a[1] + ey * t, d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; bx = px; by = py; } } return [bx, by, Math.sqrt(bd)]; }

// Footfalls from the walk animation itself (a foot bone that has swung up and come down again); by distance walked if there is no skeleton
export class Feet {
  constructor() { this.for = null; this.f = []; this.gone = 0; this.t = 9; }
  bind(agent) { this.for = agent; this.f = []; agent.traverse((o) => { if (o.isBone && /[LR][_ ]?Foot$/i.test(o.name)) this.f.push({ o, y: 0, up: false, min: 9, max: -9 }); }); }
  // true when a foot lands this frame
  update(dt, agent, speed, ground) {
    if (this.for !== agent) this.bind(agent);
    this.t += dt; if (speed < 0.4 || dt <= 0) { this.gone = 0; return false; }
    this.gone += speed * dt; let hit = false; const stride = speed > 3.2 ? 1.35 : 0.78;
    for (const f of this.f) { const y = f.o.matrixWorld.elements[13] - ground, v = (y - f.y) / dt; f.min += (Math.min(f.min, y) - f.min) + dt * 0.03; f.max = Math.max(f.max - dt * 0.03, y); const u = (y - f.min) / (f.max - f.min + 1e-4); if (u > 0.55) f.up = true; else if (f.up && v < 0 && (u < 0.2 || (u < 0.4 && v > -0.35))) { f.up = false; hit = true; } f.y = y; }
    if ((hit && this.t > 0.2 && this.gone > stride * 0.45) || this.gone > stride * (this.f.length ? 1.5 : 1)) { this.gone = 0; this.t = 0; return true; }
    return false;
  }
}

// ---------- the mix ----------
const KEY = 'nd.sound';
export function makeAudio({ data, L, ground, lite = false, makeContext = null, paved = null, seed = 1842 }) {
  const rng = rngOf(seed); let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const st = { muted: !!saved.muted, volume: clamp(saved.volume ?? 0.7), running: false };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ muted: st.muted, volume: st.volume })); } catch (e) {} };
  const under = surfaceMap(data), surface = (x, y) => (paved && paved(x, y) ? 'paved' : under(x, y));
  let ctx = null, N = null, t = 0, slow = 0, gust = 0.5, bird = 4, bellT = 26, cheer = 18, drum = 14, tone = [];
  const steps = {}, buf = (a) => { const b = ctx.createBuffer(1, a.length, SR); b.copyToChannel(a, 0); return b; };
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filt = (type, f, to, q = 0.5) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const loop = (b, to, rate = 1, off = rng()) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, off * b.duration); return s; };
  const pan = (ref, roll, to) => { const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.connect(to); return p; };
  const place = (p, x, h, y) => { if (p.positionX) { p.positionX.value = x; p.positionY.value = h; p.positionZ.value = -y; } else p.setPosition(x, h, -y); };
  const glide = (param, v, tc = 0.2) => param.setTargetAtTime(v, ctx.currentTime, tc);
  const once = (b, to, { at = 0, rate = 1, g = 1 } = {}) => { const s = ctx.createBufferSource(), a = gain(g, to); s.buffer = b; s.playbackRate.value = rate; s.connect(a); s.onended = () => { s.disconnect(); a.disconnect(); to.numberOfOutputs && to._once && to.disconnect(); }; s.start(ctx.currentTime + at); return s; };

  // places
  const water = data.areas.filter((a) => a.t === 'water' && a.o.length > 24).map((a) => a.o), jets = data.areas.filter((a) => a.t === 'fountain').map((a) => centroid(a.o));
  const lots = []; for (const a of data.areas) if (a.t === 'parking' || a.n === 'Irish Green') { const c = centroid(a.o); if (Math.hypot(c[0] - L.stadium.x, c[1] - L.stadium.y) > 1100) continue; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of a.o) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } for (let x = x0 + 12; x < x1; x += 32) for (let y = y0 + 12; y < y1; y += 32) if (inPoly([x, y], a.o, a.hl || [])) lots.push([x, y]); }
  const TC = 30, trees = new Map(); for (const q of data.trees) { const k = Math.floor(q[0] / TC) * 100003 + Math.floor(q[1] / TC); let l = trees.get(k); if (!l) trees.set(k, l = []); l.push(q); }
  const near = (x, y) => { const o = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = trees.get((Math.floor(x / TC) + i) * 100003 + Math.floor(y / TC) + j); if (l) for (const q of l) o.push(q); } return o; };

  // a convolver only takes a buffer at the context's own rate
  const atRate = (a) => { const r = ctx.sampleRate, k = SR / r, o = new Float32Array(Math.floor((a.length - 1) / k)), b = ctx.createBuffer(1, o.length, r), g = Math.sqrt(k); for (let i = 0; i < o.length; i++) { const q = i * k, j = q | 0; o[i] = (a[j] + (a[j + 1] - a[j]) * (q - j)) * g; } b.copyToChannel(o, 0); return b; };
  // the bank is synthesised in a worker; without one, in slices on this thread
  let worker = null, jobs = 0; const wait = new Map();
  const make = (...job) => {
    const id = ++jobs, sd = seed + id * 7919, here = () => new Promise((r) => setTimeout(() => r(synthesize(job, sd)), 0));
    if (worker === null) try { worker = new Worker(new URL('./synth.js', import.meta.url), { type: 'module' }); worker.onmessage = (e) => { wait.get(e.data.id)?.ok(e.data.a); wait.delete(e.data.id); }; worker.onerror = () => { worker = false; for (const w of wait.values()) w.here().then(w.ok); wait.clear(); }; } catch (e) { worker = false; }
    return (worker ? new Promise((ok) => { wait.set(id, { ok, here }); worker.postMessage({ id, job, seed: sd }); }) : here()).then(buf);
  };
  async function build() {
    const out = (N.out = filt('lowpass', 15000, N.master, 0.3)), pk = await make('pink', 9);
    // wind: a stereo bed, plus leaves in the nearest crowns
    N.wind = gain(0, out); for (const s of [-1, 1]) { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1); if (p.pan) p.pan.value = s * 0.8; p.connect(N.wind); const f = filt('lowpass', 420, p); (N.windF ||= []).push(f); loop(pk, f, s < 0 ? 0.92 : 1.05); }
    N.rustle = []; for (let i = 0; i < (lite ? 2 : 4); i++) { const p = pan(7, 1.1, out), g = gain(0, p), f = filt('highpass', 1700, filt('lowpass', 7200, g)); loop(pk, f, 1 + i * 0.07); N.rustle.push({ p, g, t: i * 0.7, ph: rng() * 9, q: null }); }
    N.room = gain(0, N.master); loop(pk, filt('lowpass', 210, N.room), 0.6);
    for (const k of SURFACES) steps[k] = await Promise.all([0, 1, 2, 3, 4].map(() => make('step', k)));
    const D = {}; for (const k of DOORS) D[k] = await Promise.all([0, 1, 2].map(() => make('door', k))); N.doors = D;
    N.verb = ctx.createConvolver(); N.verb.normalize = false; N.verb.buffer = atRate((await make('impulse', lite ? 1.6 : 2.6)).getChannelData(0)); N.verb.connect(N.master);
    N.lapP = pan(5, 1.5, out); N.lap = gain(0, N.lapP); loop(await make('lap', 12), N.lap);
    if (jets.length) { N.jetP = pan(3.2, 1.7, out); N.jet = gain(0, N.jetP); loop(await make('splash', 5), N.jet); }
    N.birds = {}; for (const k in BIRDS) N.birds[k] = await Promise.all([0, 1, 2].map(() => make('bird', k)));
    N.bells = await Promise.all([196, 233.1, 261.6, 311.1].map((f) => make('bell', f)));
    N.cad = await make('cadence');
    // the crowd: dozens of talkers, two takes so near and far voices do not repeat together
    const [far, close] = await Promise.all([make('crowd', lite ? 22 : 44, lite ? 11 : 17), make('crowd', lite ? 6 : 9, lite ? 11 : 20)]);
    N.stadP = pan(85, 1.25, out); place(N.stadP, L.stadium.x, ground(L.stadium.x, L.stadium.y) + 18, L.stadium.y); N.stad = gain(0, N.stadP); N.stadF = filt('lowpass', 1500, N.stad); loop(far, N.stadF); loop(far, N.stadF, 0.87); N.roar = gain(0, N.stad); loop(pk, filt('bandpass', 900, N.roar, 0.6), 1.2);
    N.lot = [0, 1].map((i) => { const p = pan(9, 1.35, out), g = gain(0, p); loop(close, g, i ? 0.94 : 1.03); if (!lite) loop(far, filt('lowpass', 2400, gain(0.5, g)), 1.02); return { p, g }; });
    worker && worker.terminate(); worker = null; N.ready = true;
  }
  function start() {
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume?.(); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!makeContext && !AC) return;
    ctx = makeContext ? makeContext() : new AC({ latencyHint: 'interactive' }); N = {};
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.2; lim.connect(ctx.destination);
    N.master = gain(0, lim); st.running = true; if (!makeContext) ctx.resume?.(); apply(1.6);
    return build().catch((e) => console.warn('sound', e));
  }
  function apply(tc = 0.08) { if (ctx) glide(N.master.gain, st.muted ? 0 : st.volume ** 1.6 * 2, tc); }
  // a passing voice with its own panner, removed again when it ends
  function at(b, x, h, y, ref, roll, o = {}) { const p = pan(ref, roll, o.dry ? N.master : N.out); p._once = true; place(p, x, h, y); if (o.wet) { const w = gain(o.wet, N.verb); p.connect(w); } once(b, p, o); }

  // the engine raises no door events, so its awake doors are watched: `moves` counts openings, `ring` is set as a leaf latches or a locked one is tried
  const seen = new WeakMap();
  function doorway(doors, x, y, inside, floor) {
    for (const d of doors) {
      let s = seen.get(d); if (!s) { seen.set(d, { moves: d.moves, ring: d.ring, t: d.ringT }); continue; }
      const kind = d.moves !== s.moves ? (d.type === 'sliding' ? 'slide' : 'open') : d.ring && (!s.ring || d.ringT < s.t) ? (d.locked ? 'locked' : 'shut') : null;
      s.moves = d.moves; s.ring = d.ring; s.t = d.ringT; if (!kind || Math.hypot(d.x - x, d.y - y) > 35) continue;
      at(N.doors[kind][Math.floor(rng() * 3)], d.x, floor + 1.1, d.y, 3.5, 1.4, { g: kind === 'shut' ? 0.5 : 0.36, rate: 0.95 + rng() * 0.1, wet: inside ? 0.35 : 0.06, dry: inside }); }
  }
  function update(dt, { cam, dir, inside = false, paused = false, doors = null, floor = 0 }) {
    if (!ctx || !N.ready) return; t += dt; slow -= dt; if (doors && !paused) doorway(doors, cam.x, -cam.z, inside, floor);
    const l = ctx.listener, x = cam.x, y = -cam.z, h = cam.y, now = ctx.currentTime;
    if (l.positionX) { l.positionX.value = cam.x; l.positionY.value = h; l.positionZ.value = cam.z; l.forwardX.value = dir.x; l.forwardY.value = dir.y; l.forwardZ.value = dir.z; } else { l.setPosition(cam.x, h, cam.z); l.setOrientation(dir.x, dir.y, dir.z, 0, 1, 0); }
    if (slow > 0) return; slow = 0.12;
    const up = Math.max(0, h - ground(x, y));
    gust = clamp(0.42 + 0.3 * Math.sin(t * 0.21) + 0.2 * Math.sin(t * 0.083 + 2) + 0.16 * Math.sin(t * 0.61 + 1), 0.08, 1);
    glide(N.out.frequency, inside ? 480 : 15000, 0.25); glide(N.room.gain, inside ? 0.3 : 0, 0.4);
    glide(N.wind.gain, 0.10 + 0.22 * gust + clamp(up / 120) * 0.3, 0.5); for (const f of N.windF) glide(f.frequency, 260 + 520 * gust + clamp(up / 150) * 300, 0.6);
    // leaves: each emitter lives in one crown and fades over to another when the listener has moved on
    let nt = null;
    for (const r of N.rustle) { r.t -= 0.12; const d = r.q ? Math.hypot(r.q[0] - x, r.q[1] - y) : 1e9; if (r.t < 0 && (d > 34 || !r.q)) { glide(r.g.gain, 0, 0.25); if (r.t < -0.8) { nt ||= near(x, y).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) / a[2] - Math.hypot(b[0] - x, b[1] - y) / b[2]); r.q = nt.find((q) => !N.rustle.some((o) => o !== r && o.q === q)) || null; r.t = 1.5; if (r.q) place(r.p, r.q[0], ground(r.q[0], r.q[1]) + r.q[2] * 10, r.q[1]); } } else if (r.q) glide(r.g.gain, 0.5 * gust ** 1.6 * (0.7 + 0.3 * Math.sin(t * 1.3 + r.ph)) * clamp(r.q[2], 0.4, 1.3), 0.5); }
    if (water.length) { const [wx, wy, wd] = nearestEdge(water, x, y); place(N.lapP, wx, ground(wx, wy), wy); glide(N.lap.gain, wd < 120 ? 0.75 : 0, 0.4); }
    if (N.jetP) { let b = jets[0]; for (const j of jets) if (Math.hypot(j[0] - x, j[1] - y) < Math.hypot(b[0] - x, b[1] - y)) b = j; place(N.jetP, b[0], ground(b[0], b[1]) + 0.6, b[1]); glide(N.jet.gain, 0.5, 0.5); }
    // the crowd opens up as you get closer: distance takes the top off first
    const sd = Math.hypot(L.stadium.x - x, L.stadium.y - y); glide(N.stad.gain, 0.55, 0.8); glide(N.stadF.frequency, 380 + 2600 * Math.exp(-sd / 170), 0.5);
    const near2 = lots.slice().sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y)); let k = 0;
    for (const o of N.lot) { const q = near2[k]; k = near2.findIndex((r, i) => i > 0 && q && Math.hypot(r[0] - q[0], r[1] - q[1]) > 30); if (!q) { glide(o.g.gain, 0, 0.3); continue; } place(o.p, q[0], ground(q[0], q[1]) + 1.6, q[1]); glide(o.g.gain, Math.hypot(q[0] - x, q[1] - y) < 260 ? 0.8 : 0, 0.5); }
    if (paused) return;
    if ((cheer -= 0.12) < 0) { cheer = 28 + rng() * 45; const g = 0.5 + rng() * 0.9; N.roar.gain.cancelScheduledValues(now); N.roar.gain.setTargetAtTime(g, now, 0.7); N.roar.gain.setTargetAtTime(0, now + 2.4 + rng() * 2, 1.9); }
    if ((drum -= 0.12) < 0) { drum = 75 + rng() * 60; if (sd < 900) at(N.cad, L.stadium.x - 20, 6 + ground(L.stadium.x, L.stadium.y), L.stadium.y + 150, 34, 1.3, { g: 0.55, wet: 0.2 }); }
    if ((bellT -= 0.12) < 0) { bellT = 150 + rng() * 120; const d = Math.hypot(L.basilica.x - x, L.basilica.y - y), n = 3 + Math.floor(rng() * 4); for (let i = 0; i < n; i++) at(N.bells[(3 - i + n) % 4], L.basilica.x, ground(L.basilica.x, L.basilica.y) + 38, L.basilica.y, 60, 1.1, { at: d / 343 + i * (1.9 + rng() * 0.12), g: 0.75, wet: 0.5 }); }
    if (!inside && (bird -= 0.12) < 0) {
      bird = 1.4 + rng() * 5.5; const T = near(x, y), wd = water.length ? nearestEdge(water, x, y)[2] : 1e9, r = rng();
      const kind = wd < 90 && r < 0.3 ? 'goose' : r < 0.34 ? 'sparrow' : r < 0.6 ? 'chickadee' : r < 0.75 ? 'cardinal' : r < 0.9 ? 'jay' : 'crow', q = T[Math.floor(rng() * T.length)], b = N.birds[kind][Math.floor(rng() * 3)];
      if (kind === 'goose') { const e = nearestEdge(water, x, y); at(b, e[0] + (rng() - 0.5) * 60, ground(e[0], e[1]), e[1] + (rng() - 0.5) * 60, 12, 1, { g: 0.34, wet: 0.15 }); }
      else if (kind === 'crow') at(b, x + (rng() - 0.5) * 240, h + 25, y + (rng() - 0.5) * 240, 22, 1, { g: 0.32, wet: 0.25 });
      else if (q) at(b, q[0], ground(q[0], q[1]) + q[2] * 11, q[1], 9, 1, { g: kind === 'jay' ? 0.26 : 0.2, rate: 0.97 + rng() * 0.06, wet: 0.12 });
    }
  }
  function step(x, y, run, inside) {
    if (!ctx || !N.ready) return; const k = inside ? 'stone' : surface(x, y), b = steps[k][Math.floor(rng() * 5)], g = (run ? 0.4 : 0.22) * (0.85 + rng() * 0.3);
    const lp = filt('lowpass', run ? 7000 : 4800, N.master); lp._once = true; if (inside) lp.connect(gain(0.45, N.verb)); once(b, lp, { rate: 0.94 + rng() * 0.12, g });
  }
  const api = { start, update, step, surface, get muted() { return st.muted; }, get volume() { return st.volume; }, get running() { return st.running; }, get ready() { return !!N?.ready; }, get ctx() { return ctx; }, get master() { return N?.master; },
    setMuted(m) { st.muted = !!m; save(); apply(); }, setVolume(v) { st.volume = clamp(v); if (v > 0) st.muted = false; save(); apply(); }, cue(w) { if (w === 'bell') bellT = 0; if (w === 'drum') drum = 0; if (w === 'cheer') cheer = 0; if (w === 'bird') bird = 0; } };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!ctx || makeContext) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  return api;
}
