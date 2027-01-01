// Footpaths as closed one-way circuits. Every mapped path is walked in both directions; at each junction an arriving direction is paired
// with a leaving one, so all directions fall into circuits without ends or about-turns, and whoever keeps right never meets anybody head on.
// A circuit is a run of samples, one per metre: x, y, height, room to the right of the middle line. The same samples are read by the
// vertex shader (far people cost no CPU at all) and by where() below (near people). No three.js here: tools/test_crowd.mjs runs it in Node.
const pip = (x, y, r) => { const n = r.length; if (!n) return false; let c = false, q = r[n - 1], above = q[1] > y; for (let i = 0; i < n; i++) { const p = r[i], up = p[1] > y; if (up !== above) { if (x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) c = !c; above = up; } q = p; } return c; };
const inPoly = (x, y, o, hl) => pip(x, y, o) && !hl.some((h) => pip(x, y, h));
export const random = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- where nobody can walk: buildings, water, trunks, and whatever else the caller knows of as { x, y, r } or { o: ring, hl?, m? }
export function makeBlocked({ rings = [], posts = [] }) {
  // the squares are lists of numbers in two common arrays, filled when somebody asks first: as a map of small arrays they took 30 MB
  const C = 4, things = [], span = [], put = (x0, y0, x1, y1, q) => { if (!(x1 >= x0 && y1 >= y0)) return; things.push(q); span.push(Math.floor(x0 / C), Math.floor(y0 / C), Math.floor(x1 / C), Math.floor(y1 / C)); };
  let I0 = 1e9, J0 = 1e9, W = 0, H = 0, start = null, list = null;
  const lay = () => {
    let I1 = -1e9, J1 = -1e9; for (let k = 0; k < span.length; k += 4) { I0 = Math.min(I0, span[k]); J0 = Math.min(J0, span[k + 1]); I1 = Math.max(I1, span[k + 2]); J1 = Math.max(J1, span[k + 3]); }
    W = Math.max(0, I1 - I0 + 1); H = Math.max(0, J1 - J0 + 1); start = new Uint32Array(W * H + 1); const each = (f) => { for (let n = 0, k = 0; n < things.length; n++, k += 4) for (let i = span[k]; i <= span[k + 2]; i++) for (let j = span[k + 1]; j <= span[k + 3]; j++) f((i - I0) * H + j - J0, n); };
    each((c) => start[c + 1]++); for (let c = 0; c < W * H; c++) start[c + 1] += start[c]; list = new Uint32Array(start[W * H]); const at = start.slice(); each((c, n) => { list[at[c]++] = n; }); span.length = 0;
  };
  for (const b of rings) { if (Array.isArray(b.m) && b.m.length) continue; /* a hall made of boxes (its m): what stands of it, arcades and porches left open, comes as colliders */ const m = typeof b.m === 'number' ? b.m : 0.35; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of b.o) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } put(x0 - m, y0 - m, x1 + m, y1 + m, { o: b.o, hl: b.hl || [], m, b: [x0 - m, y0 - m, x1 + m, y1 + m] }); }
  for (const p of posts) put(p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r, p);
  const near = (x, y, ring, m) => { let b = ring[ring.length - 1]; for (let i = 0; i < ring.length; i++) { const a = b; b = ring[i]; const ax = a[0], ay = a[1], bx = b[0], by = b[1]; if ((ax < bx ? ax : bx) - x > m || x - (ax > bx ? ax : bx) > m || (ay < by ? ay : by) - y > m || y - (ay > by ? ay : by) > m) continue; const ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), dx = x - ax - ex * t, dy = y - ay - ey * t; if (dx * dx + dy * dy < m * m) return true; } return false; };
  return (x, y) => { if (!start) lay(); const i = Math.floor(x / C) - I0, j = Math.floor(y / C) - J0; if (!(i >= 0 && j >= 0 && i < W && j < H)) return false;
    for (let c = i * H + j, n = start[c], e = start[c + 1]; n < e; n++) { const q = things[list[n]]; if (q.o) { const b = q.b; if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) continue; if (inPoly(x, y, q.o, q.hl) || near(x, y, q.o, q.m) || q.hl.some((h) => near(x, y, h, q.m))) return true; } else if ((q.x - x) ** 2 + (q.y - y) ** 2 < q.r * q.r) return true; }
    return false; };
}

function* graph(roads, blocked, within) {
  const nodes = new Map(), edges = [], key = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2), node = (p) => { const k = key(p); let n = nodes.get(k); if (!n) nodes.set(k, n = { x: p[0], y: p[1], e: new Set() }); return n; };
  let job = 0; for (const r of roads) { if (!r.f || r.w < 1.6) continue; if (!(++job & 7)) yield; for (let i = 0; i + 1 < r.p.length; i++) { const A = node(r.p[i]), B = node(r.p[i + 1]), len = Math.hypot(B.x - A.x, B.y - A.y); if (A === B || len < 0.3 || !within((A.x + B.x) / 2, (A.y + B.y) / 2)) continue;
    let bad = false; for (let s = 0, n = Math.ceil(len); s <= n && !bad; s++) bad = blocked(A.x + (B.x - A.x) * s / n, A.y + (B.y - A.y) * s / n); if (bad) continue;
    const e = { A, B, len, w: r.w }; A.e.add(e); B.e.add(e); edges.push(e); } }
  return { nodes: [...nodes.values()], edges };
}
// Layers overlap: the ones that stay near the stadium keep their people there, so the crowd is as dense as each layer's share says for good
export function buildCircuits(data, o) { const g = circuitSteps(data, o); for (;;) { const r = g.next(); if (r.done) return r.value; } }
export function* circuitSteps(data, { blocked = () => false, height = () => 0, layers = [{ within: () => true }], seed = 47, minLength = 220, step = 1 } = {}) {
  const rng = random(seed), parts = [], circuits = []; let total = 0, dropped = 0;
  for (const [li, layer] of layers.entries()) {
    const { nodes } = yield* graph(data.roads, blocked, layer.within); let again = true; while (again) { again = false; for (const n of nodes) if (n.e.size === 1) { const [e] = n.e; e.A.e.delete(e); e.B.e.delete(e); again = true; } } // dead ends go
    const next = new Map(), at = (e, n) => (e.A === n ? 0 : 1); // state: edge * 2 + (0: leaves A, 1: leaves B)
    const id = new Map(); let k = 0; for (const n of nodes) for (const e of n.e) if (!id.has(e)) id.set(e, k++); const list = [...id.keys()], code = (e, side) => id.get(e) * 2 + side;
    for (const n of nodes) { const E = [...n.e]; if (!E.length) continue; for (let i = E.length; i > 1;) { const j = (rng() * i--) | 0; [E[i], E[j]] = [E[j], E[i]]; }
      const dir = (e) => { const o = e.A === n ? e.B : e.A; return [(o.x - n.x) / e.len, (o.y - n.y) / e.len]; }, D = E.map(dir), out = new Array(E.length).fill(-1), used = new Set();
      for (let i = 0; i < E.length; i++) { let b = -1, bs = -1e9; for (let j = 0; j < E.length; j++) { if (i === j || used.has(j)) continue; const s = -(D[i][0] * D[j][0] + D[i][1] * D[j][1]) + rng() * 0.9; if (s > bs) { bs = s; b = j; } } if (b < 0) { const s = i ? 0 : 1; b = out[s]; out[s] = i; used.add(i); } out[i] = b; used.add(b); } // the last one may be left with its own way back: swap with the first
      E.forEach((e, i) => next.set(code(e, 1 - at(e, n)), code(E[out[i]], at(E[out[i]], n)))); }
    const done = new Set();
    for (const s0 of next.keys()) { if (done.has(s0)) continue; yield; const pts = []; let len = 0; for (let s = s0; !done.has(s); s = next.get(s)) { done.add(s); const e = list[s >> 1], [a, b] = s & 1 ? [e.B, e.A] : [e.A, e.B]; pts.push([a.x, a.y, e.w, e.len]); len += e.len; } if (len < minLength) { dropped += len; continue; }
      const n = Math.round(len / step), P = new Float64Array(n * 2), W = new Float64Array(n); let i = 0, base = 0;
      for (let k = 0; k < n; k++) { const s = k * len / n; while (i < pts.length - 1 && s > base + pts[i][3]) base += pts[i++][3]; const a = pts[i], b = pts[(i + 1) % pts.length], t = Math.min(1, (s - base) / a[3]); P[k * 2] = a[0] + (b[0] - a[0]) * t; P[k * 2 + 1] = a[1] + (b[1] - a[1]) * t; W[k] = a[2] / 2; }
      const raw = P.slice(); for (let r = 0; r < 6; r++) { const q = P.slice(); for (let k = 0; k < n; k++) for (let c = 0; c < 2; c++) P[k * 2 + c] = q[k * 2 + c] / 2 + (q[((k + n - 1) % n) * 2 + c] + q[((k + 1) % n) * 2 + c]) / 4; } // round the corners
      for (let k = 0; k < n; k++) if (blocked(P[k * 2], P[k * 2 + 1])) for (let d = -4; d <= 4; d++) { const j = (k + d + n) % n; P[j * 2] = raw[j * 2]; P[j * 2 + 1] = raw[j * 2 + 1]; }
      const room = new Float64Array(n), out = new Float32Array(n * 4);
      for (let k = 0; k < n; k++) { if (!(k & 63)) yield; const a = (k + n - 1) % n, b = (k + 1) % n; let ux = P[b * 2] - P[a * 2], uy = P[b * 2 + 1] - P[a * 2 + 1]; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; const want = Math.max(0.2, W[k] - 0.2); let w = 0; while (w + 0.15 <= want && !blocked(P[k * 2] + uy * (w + 0.25), P[k * 2 + 1] - ux * (w + 0.25))) w += 0.15; room[k] = w; }
      for (let k = 0; k < n; k++) { if (!(k & 255)) yield; let w = 9; for (let d = -3; d <= 3; d++) w = Math.min(w, room[(k + d + n) % n]); out.set([P[k * 2], P[k * 2 + 1], height(P[k * 2], P[k * 2 + 1]), w], k * 4); }
      circuits.push({ base: total, len: n, layer: li, samples: out }); parts.push(out); total += n; }
  }
  const data4 = new Float32Array(total * 4); for (const c of circuits) data4.set(c.samples, c.base * 4); for (const c of circuits) c.samples = data4.subarray(c.base * 4, (c.base + c.len) * 4);
  return { data: data4, count: total, circuits, dropped };
}
// Place on a circuit after s metres, `off` metres right of the middle line -> o = [x, y, height, heading, out of sight]. The shader does the same sum.
// Where the walk is narrower than a lane is far out, lanes close up softly (never past the edge), and whoever is squeezed in falls back as much:
// people abreast go through a narrow place one behind the other and spread out again after it.
export const soft = (off, w) => { const r = off / Math.max(w, 1e-3), q = r * r; return off / Math.sqrt(Math.sqrt(1 + q * q)); };
export function where(R, base, len, s, off, o) {
  s = ((s % len) + len) % len; const D = R.data, room = (v) => { const i = Math.floor(v), b = D[(base + (i % len)) * 4 + 3], c = D[(base + ((i + 1) % len)) * 4 + 3]; if (b < 0 || c < 0) gone = true; return Math.max(0, b + (c - b) * (v - i)); }; let gone = false;
  const w0 = soft(off, room(s)); if (!gone) s = Math.max(0, s - Math.min(5, Math.abs(off - w0) * 1.1)); const w = soft(off, room(s)); o[4] = gone; // room below 0: nobody to be seen (inside a gate, between cars)
  const i = Math.floor(s), f = s - i, at = (k) => (base + ((i + k + len) % len)) * 4, a = at(-1), b = at(0), c = at(1), d = at(2), ux = (D[c] - D[a]) * (1 - f) + (D[d] - D[b]) * f, uy = (D[c + 1] - D[a + 1]) * (1 - f) + (D[d + 1] - D[b + 1]) * f, l = Math.hypot(ux, uy) || 1;
  o[0] = D[b] + (D[c] - D[b]) * f + uy / l * w; o[1] = D[b + 1] + (D[c + 1] - D[b + 1]) * f - ux / l * w; o[2] = D[b + 2] + (D[c + 2] - D[b + 2]) * f; o[3] = Math.atan2(ux, -uy); return o;
}
export const WHERE = `
  uniform highp sampler2D tRoute;
  vec4 cwAt(float i) { int k = int(i + 0.5); return texelFetch(tRoute, ivec2(k & 2047, k >> 11), 0); }
  bool cwGone;
  float cwSoft(float off, float w) { float r = off / max(w, 1e-3); r *= r; return off / sqrt(sqrt(1.0 + r * r)); }
  float cwRoom(float base, float len, float s) { float i = floor(s), b = cwAt(base + mod(i, len)).w, c = cwAt(base + mod(i + 1.0, len)).w; if (min(b, c) < 0.0) cwGone = true; return max(0.0, mix(b, c, s - i)); }
  // world position in xyz, heading in w
  vec4 cwWhere(float base, float len, float s, float off) {
    s = mod(s, len); cwGone = false; float w = cwSoft(off, cwRoom(base, len, s)); if (!cwGone) s = max(0.0, s - min(5.0, abs(off - w) * 1.1)); w = cwSoft(off, cwRoom(base, len, s));
    float i = floor(s), f = s - i; vec4 a = cwAt(base + mod(i + len - 1.0, len)), b = cwAt(base + mod(i, len)), c = cwAt(base + mod(i + 1.0, len)), d = cwAt(base + mod(i + 2.0, len));
    vec2 u = normalize(mix(c.xy - a.xy, d.xy - b.xy, f) + vec2(1e-6)); vec4 p = mix(b, c, f); return vec4(p.x + u.y * w, p.z, -(p.y - u.x * w), atan(u.x, -u.y)); }`;
