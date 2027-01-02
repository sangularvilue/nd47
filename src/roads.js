// Streets as they are built, not as they were clicked. The survey gives a street as straight pieces between points; here each centre line is relaxed
// into the smoothest curve that stays within 0.4 m of it. Asphalt, paint and kerbs all take their line from data.roads, so they stay parallel.
import { placeKey } from './geo.js';
import { Sum, take, give } from './plans.js';
const REACH = 0.36, STEP = 0.8, len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), key = (p) => p[0] + ',' + p[1];

function relax(P, closed) {
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + len(P[i - 1], P[i])); const total = L.at(-1), n = Math.max(2, Math.round(total / STEP)), N = closed ? n : n + 1, ox = new Float64Array(N), oy = new Float64Array(N);
  if (total < 3) return null;
  for (let i = 0, k = 0; i < N; i++) { const s = total * i / n; while (k < P.length - 2 && L[k + 1] < s) k++; const t = Math.min(1, (s - L[k]) / (L[k + 1] - L[k] || 1)); ox[i] = P[k][0] + (P[k + 1][0] - P[k][0]) * t; oy[i] = P[k][1] + (P[k + 1][1] - P[k][1]) * t; }
  // least change of direction from one step to the next; two spare cells at either side hold the far end of a loop, or a straight run past a free end
  const pad = (o) => { const a = new Float64Array(N + 4); a.set(o, 2); return a; }, A = [pad(ox), pad(oy)], B = [pad(ox), pad(oy)], from = closed ? 2 : 3, to = closed ? N + 2 : N + 1; let [x, y] = A, [u, v] = B;
  const ghost = (a) => { if (closed) { a[0] = a[N]; a[1] = a[N + 1]; a[N + 2] = a[2]; a[N + 3] = a[3]; } else { a[1] = 2 * a[2] - a[3]; a[N + 2] = 2 * a[N + 1] - a[N]; } };
  for (let pass = 0; pass < 700; pass++) {
    ghost(x); ghost(y);
    for (let i = from; i < to; i++) {
      let p = x[i] - (x[i - 2] - 4 * x[i - 1] + 6 * x[i] - 4 * x[i + 1] + x[i + 2]) * 0.11 - ox[i - 2], q = y[i] - (y[i - 2] - 4 * y[i - 1] + 6 * y[i] - 4 * y[i + 1] + y[i + 2]) * 0.11 - oy[i - 2]; const r = p * p + q * q;
      if (r > REACH * REACH) { const k = REACH / Math.sqrt(r); p *= k; q *= k; } u[i] = ox[i - 2] + p; v[i] = oy[i - 2] + q;
    }
    [x, u] = [u, x]; [y, v] = [v, y];
  }
  x = x.slice(2, N + 2); y = y.slice(2, N + 2);
  const out = Array.from(x, (q, i) => [q, y[i]]); if (closed) out.push([...out[0]]); return out;
}
function thin(P, tol = 0.015) { // points a straight piece does not need
  const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
  while (st.length) { const [a, b] = st.pop(), ex = P[b][0] - P[a][0], ey = P[b][1] - P[a][1], L = Math.hypot(ex, ey); let bd = tol, bi = -1; for (let i = a + 1; i < b; i++) { const d = L < 0.5 ? len(P[i], P[a]) : Math.abs((P[i][0] - P[a][0]) * ey - (P[i][1] - P[a][1]) * ex) / L; if (d > bd) { bd = d; bi = i; } } if (bi > 0) { keep[bi] = 1; st.push([a, bi], [bi, b]); } }
  return P.filter((_, i) => keep[i]);
}

export function smoothRoads(data) {
  if (data.roads.smooth) return;
  const sum = new Sum(); for (const r of data.roads) { sum.int((r.f ? 1 : 0) + (r.gq ? 2 : 0)); if (!r.f && !r.gq) sum.ring(r.p); }
  const plan = take('roads', sum); if (plan) { const n = plan.int(), who = plan.table(2), P = plan.exact(); let k = 0; for (let i = 0; i < n; i++) { const p = []; for (let j = 0; j < who[i * 2 + 1]; j++, k += 2) p.push([P[k], P[k + 1]]); data.roads[who[i * 2]].p = p; } data.roads.smooth = true; return; }
  const R = data.roads.filter((r) => !r.f && !r.gq && r.p.length > 1), ends = new Map(), inner = new Map();
  for (const r of R) { [r.p[0], r.p.at(-1)].forEach((p, e) => { const k = key(p); (ends.get(k) || ends.set(k, []).get(k)).push([r, e]); }); for (let i = 1; i + 1 < r.p.length; i++) { const k = key(r.p[i]); (inner.get(k) || inner.set(k, new Set()).get(k)).add(r); } }
  // a street cut into several ways bends across the cuts too: string them together where exactly two meet and go on
  const next = (r, e) => { const k = key(e ? r.p.at(-1) : r.p[0]), l = ends.get(k); if (l.length !== 2 || inner.has(k)) return null; const o = l.find((q) => !(q[0] === r && q[1] === e)); if (!o) return null; const d = (q, f) => { const a = f ? q.p.at(-1) : q.p[0], b = f ? q.p.at(-2) : q.p[1], L = len(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }, a = d(r, e), b = d(...o); return a[0] * b[0] + a[1] * b[1] < -0.35 ? o : null; };
  const done = new Set(), moved = new Map();
  for (const r0 of R) {
    if (done.has(r0)) continue; let r = r0, e = 0, loop = false; for (let k = 0; k < 400; k++) { const o = next(r, e); if (!o) break; if (o[0] === r0) { loop = true; break; } r = o[0]; e = 1 - o[1]; } // back to where the street begins
    if (loop) { r = r0; e = 0; } const chain = []; let q = r, f = 1 - e; for (let k = 0; k < 400; k++) { chain.push([q, f]); done.add(q); const o = next(q, f); if (!o || done.has(o[0])) break; q = o[0]; f = 1 - o[1]; }
    const P = [], cut = [0]; for (const [w, d] of chain) { const p = d ? w.p : [...w.p].reverse(); P.push(...(P.length ? p.slice(1) : p)); cut.push(P.length - 1); }
    const closed = key(P[0]) === key(P.at(-1)) && ends.get(key(P[0])).length === 2, S = relax(P, closed); if (!S) continue;
    // give every way its own share again
    let at = 0; const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + len(P[i - 1], P[i])); const n = S.length - 1;
    chain.forEach(([w, d], i) => { const to = i === chain.length - 1 ? n : Math.max(at + 1, Math.min(n - (chain.length - 1 - i), Math.round(L[cut[i + 1]] / L.at(-1) * n))), part = thin(S.slice(at, to + 1).map((p) => [...p])); at = to; moved.set(w, d ? part : part.reverse()); });
  }
  // side streets that begin at a bend of another one follow it
  for (const [r, p] of moved) for (const e of [0, 1]) {
    const old = e ? r.p.at(-1) : r.p[0], on = inner.get(key(old)); if (!on) continue; let best = null, bd = 2;
    for (const o of on) { const q = moved.get(o); if (!q || o === r) continue; for (let i = 0; i + 1 < q.length; i++) { const [a, b] = [q[i], q[i + 1]], ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((old[0] - a[0]) * ex + (old[1] - a[1]) * ey) / (ex * ex + ey * ey || 1))), c = [a[0] + ex * t, a[1] + ey * t], d = len(c, old); if (d < bd) { bd = d; best = c; } } }
    if (best) p[e ? p.length - 1 : 0] = best;
  }
  for (const [r, p] of moved) r.p = p; data.roads.smooth = true;
  give('roads', sum, (w) => { const l = [...moved.keys()], at = new Map(data.roads.map((r, i) => [r, i])); w.int(l.length); w.table(l.map((r) => [at.get(r), r.p.length]), 2); w.exact(l.flatMap((r) => r.p.flat())); }); // to the last digit: where stripes end and trees are moved hangs on less than a thousandth of a metre
}

// Trunks that still stand in a walk or street once every road has its last course (the lidar's trees are known to 1 m): half a metre out to the nearer side, or gone where there is no room
export function clearTrunks(data) {
  const S = 12, grid = new Map(); let moved = 0, gone = 0;
  for (const r of data.roads) if (r.t !== 'path' && !r.gq && r.t !== 'steps') for (let i = 1; i < r.p.length; i++) { const p = r.p[i - 1], q = r.p[i], s = [p, q, (r.w || 2) / 2 + 0.45]; for (let x = Math.floor((Math.min(p[0], q[0]) - 6) / S); x <= (Math.max(p[0], q[0]) + 6) / S; x++) for (let y = Math.floor((Math.min(p[1], q[1]) - 6) / S); y <= (Math.max(p[1], q[1]) + 6) / S; y++) { const k = x * 7919 + y; (grid.get(k) || grid.set(k, []).get(k)).push(s); } }
  const worst = (x, y, e) => { let m = 0, o = null; for (const [p, q, w] of grid.get(Math.floor(x / S) * 7919 + Math.floor(y / S)) || []) { const u = q[0] - p[0], v = q[1] - p[1], t = Math.min(1, Math.max(0, ((x - p[0]) * u + (y - p[1]) * v) / (u * u + v * v || 1))), dx = x - p[0] - u * t, dy = y - p[1] - v * t, d = Math.hypot(dx, dy); if (w + e - d > m) { m = w + e - d; const l = Math.hypot(u, v) || 1; o = d > 0.05 ? [dx / d * m, dy / d * m] : [-v / l * m, u / l * m]; } } return o; };
  data.trees = data.trees.filter((t) => { if (t.pit) return true; /* seen from the air in its bed in the paving (signature/paving.js) */ let [x, y] = t; const e = Math.max(0, Math.min(0.5, 0.4 * (t[2] - 0.6))); /* thick trunks and their roots reach further */ for (let i = 0; i < 5; i++) { const o = worst(x, y, e); if (!o) { if (i) { t.key = placeKey(t); t[0] = x; t[1] = y; moved++; } return true; } x += o[0] * 1.02; y += o[1] * 1.02; } gone++; return false; });
  return { moved, gone };
}
