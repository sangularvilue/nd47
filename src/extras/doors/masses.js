// Washington Hall and Crowley Hall: masses the baked models have wrong, put right as each level of detail arrives (called from halls.js).
// Washington: the main hall ran 8.9 m too far north. That slice is taken out of walls, cornice and roof; the narrower block behind it and the two low side wings under hipped roofs stand in its place.
// Crowley: the slate roof is as steep as measured, the low flat-roofed rear wing is there; three windows of the back wall that its link covers are closed.
// Plans: OpenStreetMap; heights: USGS lidar 2017, both seen again in the NAIP picture of 2022. Nothing tells what windows the rear wing has: none are drawn.
// Frame of the hero models: a east, b south, y up over 223 m.
const TH = 0.0412241, CS = Math.cos(TH), SN = Math.sin(TH), A0 = [19.4, -28.5];
const BR = [146 / 255, 139 / 255, 132 / 255], BC = [140 / 255, 146 / 255, 139 / 255], TRIM = [74 / 255, 66 / 255, 56 / 255], FOOT = [76 / 255, 70 / 255, 65 / 255], SLATE = [0.502, 0.502, 0.502], LIME = [125 / 255, 121 / 255, 115 / 255], WHITE = [0.4, 0.4, 0.392], LEAD = [0.17, 0.17, 0.175];
const K = 1 / 2.1; let uv0 = [0, 0]; // brick of the baked halls: 1 / 2.1 to the metre both ways, and where each hall's pattern starts, so that courses and joints run on

// --- moving packed corners. move(p, n) changes p = [a, b, y] in place or returns false to leave it; out(P, m) drops a triangle by its corners as they were
function edit(m, v, ix, move, out) {
  const s = new Uint16Array(v.buffer, v.byteOffset), n8 = new Int8Array(v.buffer, v.byteOffset), k = m.s / 65535, n = m.n, O = new Float32Array(n * 3), Q = new Float32Array(n * 3), dU = new Float32Array(n * 2), p = [0, 0, 0], nn = [0, 0, 0]; let any = false;
  const ku = m.c === 'brick' ? K : /^slate/.test(m.c) ? 0.41667 : 0;
  for (let i = 0; i < n; i++) {
    const dx = m.lo[0] + s[i * 10] * k - A0[0], dy = -(m.lo[2] + s[i * 10 + 2] * k) - A0[1], a = p[0] = dx * CS + dy * SN, b = p[1] = dx * SN - dy * CS, y = p[2] = m.lo[1] + s[i * 10 + 1] * k; O.set(p, i * 3);
    nn[0] = (n8[i * 20 + 8] * CS - n8[i * 20 + 10] * SN) / 127; nn[1] = (n8[i * 20 + 8] * SN + n8[i * 20 + 10] * CS) / 127; nn[2] = n8[i * 20 + 9] / 127;
    const turned = move(p, nn, m.c); if (turned === true) { n8[i * 20 + 8] = Math.round((nn[0] * CS + nn[1] * SN) * 127); n8[i * 20 + 9] = Math.round(nn[2] * 127); n8[i * 20 + 10] = Math.round((nn[1] * CS - nn[0] * SN) * 127); }
    if (turned !== false && (p[0] !== a || p[1] !== b || p[2] !== y)) { any = true; if (ku && Math.abs(nn[0]) > 0.6) dU[i * 2] = Math.sign(nn[0]) * (p[1] - b) * ku; else if (ku && Math.abs(nn[1]) > 0.6) dU[i * 2] = -Math.sign(nn[1]) * (p[0] - a) * ku; if (m.c === 'brick') dU[i * 2 + 1] = (p[2] - y) * K; }
    Q.set(p, i * 3);
  }
  const keep = new Uint32Array(ix.length); let o = 0; const P = [0, 1, 2].map(() => [0, 0, 0]), get = (A, i, q) => { q[0] = A[i * 3]; q[1] = A[i * 3 + 1]; q[2] = A[i * 3 + 2]; };
  for (let t = 0; t < ix.length; t += 3) {
    for (let j = 0; j < 3; j++) get(O, ix[t + j], P[j]); if (out(P, m.c, v, ix[t] * 20 + 16)) continue;
    if (any) { const [i, j, l] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], x1 = Q[j] - Q[i], y1 = Q[j + 1] - Q[i + 1], z1 = Q[j + 2] - Q[i + 2], x2 = Q[l] - Q[i], y2 = Q[l + 1] - Q[i + 1], z2 = Q[l + 2] - Q[i + 2]; if (Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2) < 2e-6) continue; } // cut away: nothing is left of it
    keep[o++] = ix[t]; keep[o++] = ix[t + 1]; keep[o++] = ix[t + 2];
  }
  if (any) { // new range for the packed numbers
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], X = new Float32Array(n * 3), uv = new Float32Array(n * 2), ul = [1e9, 1e9], uh = [-1e9, -1e9], q = m.us / 65535;
    for (let i = 0; i < n; i++) { const a = Q[i * 3], b = Q[i * 3 + 1]; X[i * 3] = A0[0] + a * CS + b * SN; X[i * 3 + 1] = Q[i * 3 + 2]; X[i * 3 + 2] = -(A0[1] + a * SN - b * CS); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], X[i * 3 + c]); hi[c] = Math.max(hi[c], X[i * 3 + c]); } for (let c = 0; c < 2; c++) { const w = uv[i * 2 + c] = m.u[c] + s[i * 10 + 6 + c] * q + dU[i * 2 + c]; ul[c] = Math.min(ul[c], w); uh[c] = Math.max(uh[c], w); } }
    const S = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, U = Math.max(uh[0] - ul[0], uh[1] - ul[1]) || 1;
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) s[i * 10 + c] = Math.round((X[i * 3 + c] - lo[c]) / S * 65535); for (let c = 0; c < 2; c++) s[i * 10 + 6 + c] = Math.round((uv[i * 2 + c] - ul[c]) / U * 65535); }
    m.lo = lo; m.h = hi; m.s = S; m.u = ul; m.us = U;
  }
  return keep.subarray(0, o);
}

// --- building with the attributes of the baked meshes (M: Mesh of halls.js)
const W = ([a, b, y]) => [A0[0] + a * CS + b * SN, y, -(A0[1] + a * SN - b * CS)];
function face(M, P, col, r, k = null) { // four corners, seen from outside anticlockwise; the bricks run on from wall to wall as in the bake
  const e = [0, 1, 2].map((i) => P[1][i] - P[0][i]), f = [0, 1, 2].map((i) => P[3][i] - P[0][i]), n = [e[2] * f[1] - e[1] * f[2], e[0] * f[2] - e[2] * f[0], e[1] * f[0] - e[0] * f[1]], l = Math.hypot(...n) || 1, [na, nb, ny] = n.map((x) => x / l), N = [na * CS + nb * SN, ny, -(na * SN - nb * CS)], h = Math.hypot(na, nb);
  const uv = k ? (h > 0.05 ? ([a, b, y]) => [(na * b - nb * a) / h * k[0] + 33, y * k[1] / h] : ([a, b]) => [a * k[0], b * k[1]]) : h > 0.05 ? ([a, b, y]) => [(na * b - nb * a) / h * K + uv0[0], y * K + uv0[1]] : ([a, b]) => [a * K, b * K];
  M.quad(P.map(W), [N, N, N, N], P.map(uv), col, r);
}
const wall = (M, p, q, y0, y1, col = BR, r = 0.88) => face(M, [[...p, y0], [...q, y0], [...q, y1], [...p, y1]], col, r);
function box(M, a0, a1, b0, b1, y0, y1, col, r = 0.6) {
  wall(M, [a0, b1], [a1, b1], y0, y1, col, r); wall(M, [a1, b1], [a1, b0], y0, y1, col, r); wall(M, [a1, b0], [a0, b0], y0, y1, col, r); wall(M, [a0, b0], [a0, b1], y0, y1, col, r);
  face(M, [[a0, b1, y1], [a1, b1, y1], [a1, b0, y1], [a0, b0, y1]], col, r); face(M, [[a0, b0, y0], [a1, b0, y0], [a1, b1, y0], [a0, b1, y0]], col, r);
}
const flat = (M, a0, a1, b0, b1, y, col, r = 0.9) => face(M, [[a0, b1, y], [a1, b1, y], [a1, b0, y], [a0, b0, y]], col, r, [0.41667, 0.41667]);
const slope = (M, ...P) => face(M, P.length === 3 ? [...P, P[2]] : P, SLATE, 0.6, [0.41667, 0.41667]);

// --- Washington Hall
const CUT = 8.9, BACK = 26.1; // back wall of the main hall: 17.2 in the bake
const inWing = (p) => (p[0] < 51.6 || p[0] > 75.3) && p[1] > 16.4 && p[1] < 27.2 && p[2] < 16.2;
function moveW(p, n, c) {
  const [a, b, y] = p; if (b < 4 || b > 34 || b < 0) { if (b < 16 && y > 13.36 && b > -6 && a > 54 && a < 73) p[2] = lowRoof(y); return; }
  if (inWing(p)) { p[2] = Math.min(y, 10.2); if (a < 60) p[1] = Math.max(b, 21); return; }
  if (b < 16.3 || (y <= 16.2 && b < 16.95)) { if (y > 13.36 && a > 54 && a < 73) p[2] = lowRoof(y); return; }
  if (a < 50.8 || a > 76) return;
  if (y > 24.3) { p[1] = b < 27 ? b + CUT : 35.6; return; }
  if (y <= 17.65 || b < 17.9) { p[1] = b <= 17.9 ? b + CUT : Math.max(b, 17.9 + CUT); if (y > 13.36 && y < 17.95 && a > 55 && a < 71.6 && b > 18.2 && c !== 'brick') p[2] = 13.36; return; } // the far end of the rear roof goes under the new block
  const main = Math.abs(y - 17.6 - Math.min(a - 51.1, 75.8 - a)), gable = Math.abs(y - 24 + 1.36 * Math.abs(b - 35)); if (b > 29.2 && (!/^slate/.test(c) || gable <= main + 0.02)) return;
  p[1] = b <= 23.35 ? b + CUT : Math.max(b, 23.35 + CUT);
}
const lowRoof = (y) => 13.36 + (y - 13.36) * 0.61; // rear roof: ridge at 16.1, not 17.9
// the two long walls: moving the corners of the slice drew their triangles over the four windows at either end. They are taken out and laid anew round the openings
const inSide = (P) => [51.8, 75.1].some((a) => P.every((p) => Math.abs(p[0] - a) < 0.03 && p[1] > 17.15 && p[1] < 45.25 && p[2] < 17.35));
const SIDES = [[51.8, -1, [27.4, 29, 41.71, 43.31], [28.2, 42.51]], [75.1, 1, [27.4, 29, 41.49, 43.09], [28.2, 42.29]]];
function pierced(M, a, d, b0, b1, y0, y1, holes, n) { // wall in the plane a, looking to d; holes: [middle, half width, sill, spring], round-headed
  const q = (p, r, s, t, u, v) => { const P = [[a, p, s], [a, r, t], [a, r, v], [a, p, u]]; face(M, d < 0 ? P : [P[1], P[0], P[3], P[2]], BR, 0.88); }; let at = b0;
  for (const [c, r, y, s] of holes) { q(at, c - r, y0, y0, y1, y1); q(c - r, c + r, y0, y0, y, y); for (let i = 0; i < n; i++) { const [x0, h0, x1, h1] = [i, i + 1].flatMap((k) => { const t = k / n * Math.PI; return [c - Math.cos(t) * r, s + Math.sin(t) * r]; }); q(x0, x1, h0, h1, y1, y1); } at = c + r; }
  q(at, b1, y0, y0, y1, y1);
}
function outW(P, c) {
  if (c === 'plain' && P.every((p) => p[2] > 0.69 && p[2] < 1.72 && p[1] < 48.9)) return true; // the stone foot of the bake: the picture has brick there
  if (/^slate/.test(c) && P.every((p) => (p[0] < 54.6 || p[0] > 72.6) && p[1] > 16.4 && p[1] < 27.2 && p[2] < 16.2)) return true; // porch roofs, with what ran on inside the hall
  if (c === 'brick' && inSide(P)) return true;
  if (P.every((p) => p[0] < 51.6 && p[1] > 16.4 && p[1] <= 21.05 && p[2] < 16.2)) return true; // the west porch's north end
  if (!P.some(inWing)) return false; if (P.every((p) => p[0] > 51.6 && p[0] < 75.3)) return false;
  if (/^slate/.test(c) || Math.min(P[0][2], P[1][2], P[2][2]) > 10.15) return true;
  return !(P.every((p) => p[0] < 48.8) || P.every((p) => p[0] > 78.2)); // fronts stay with their windows, side walls are built anew
}
function eaves(T, x0, x1, z0, z1, y, l, sides) { // band, brackets and boxed eaves round a block, like the ones of the bake
  const pitch = 0.9, d = 0.5; for (const [s, p, q] of sides) {
    const A = s === 'n' ? [p, q, z0 - d, z0] : s === 'w' ? [x0 - d, x0, p, q] : s === 'e' ? [x1, x1 + d, p, q] : [p, q, z1, z1 + d]; box(T, ...A, y - 0.3, y, TRIM);
    const B = s === 'n' ? [p, q, z0 - 0.05, z0] : s === 'w' ? [x0 - 0.05, x0, p, q] : s === 'e' ? [x1, x1 + 0.05, p, q] : [p, q, z1, z1 + 0.05]; if (l < 3) box(T, ...B, y - 0.85, y - 0.3, TRIM);
    if (l < 2) for (let t = p + 0.45; t < q - 0.1; t += pitch) { const C = s === 'n' ? [t - 0.1, t + 0.1, z0 - 0.42, z0] : s === 'w' ? [x0 - 0.42, x0, t - 0.1, t + 0.1] : s === 'e' ? [x1, x1 + 0.42, t - 0.1, t + 0.1] : [t - 0.1, t + 0.1, z1, z1 + 0.42]; box(T, ...C, y - 0.78, y - 0.3, TRIM); }
  }
}
function washington(l, Mesh) {
  uv0 = [38, 1.6667];
  const B = new Mesh(), T = new Mesh(), S = new Mesh(), a0 = 54.2, a1 = 73.1, b0 = 17.1, y = 13.85, top = 18.75;
  const course = (p, q) => { const n = Math.hypot(q[0] - p[0], q[1] - p[1]), o = [(p[1] - q[1]) / n * 0.05, (q[0] - p[0]) / n * 0.05]; if (l < 3) for (const [h, d, c] of [[1.8, 0.2, TRIM], [5.0, 0.2, TRIM], [9.2, 0.2, TRIM]]) { const P = [p[0] + o[0], p[1] + o[1]], Q = [q[0] + o[0], q[1] + o[1]]; wall(T, P, Q, h, h + d, c, 0.7); face(T, [[...P, h + d], [...Q, h + d], [...q, h + d], [...p, h + d]], c, 0.7); } };
  const run = (p, q, y1) => { wall(B, p, q, 0.3, y1); course(p, q); };
  // the block behind the hall
  run([a0, b0], [a0, BACK], y - 0.3); run([a1, BACK], [a1, b0], y - 0.3); run([a1, b0], [a0, b0], y - 0.3);
  eaves(T, a0, a1, b0, BACK, y, l, [['n', a0 - 0.5, 56], ['n', 70.6, a1 + 0.5], ['w', b0, BACK - 0.7], ['e', b0, BACK - 0.7]]);
  const e = 0.5, h = top - y, x0 = a0 - e, x1 = a1 + e, z = b0 - e, z1 = 27.3; // hipped at 45 degrees to a flat top that runs into the slates of the hall
  slope(S, [x0, z, y], [x0, z1, y], [x0 + h, z1, top], [x0 + h, z + h, top]); slope(S, [x1, z1, y], [x1, z, y], [x1 - h, z + h, top], [x1 - h, z1, top]); slope(S, [x1, z, y], [x0, z, y], [x0 + h, z + h, top], [x1 - h, z + h, top]); flat(S, x0 + h, x1 - h, z + h, z1, top, SLATE, 0.6);
  for (const [a, d, lo, hi] of SIDES) { const n = l < 2 ? 10 : 4; pierced(B, a, d, BACK, 45.2, 0.7, 5.2, lo.map((b) => [b, 0.4, 2.3, 3.9]), n); pierced(B, a, d, BACK, 45.2, 5.2, 17.3, hi.map((b) => [b, 0.65, 5.9, 9.05]), n); }
  // low wings: west 21 to 26.4, hipped; east the same with a flat-roofed part north of it. Their fronts with the windows are the bake's
  run([a0 + 0.3, 21], [48.2, 21], 10.2); run([48.2, 26.4], [52, 26.4], 10.2);
  if (l < 2) wall(B, [54.5, 22], [48.6, 22], 0.3, 9.9); // never seen: inside the wing, so that its shadow reaches the corner; a line of sun stood in it
  run([78.8, b0], [a1 - 0.3, b0], 10.2); run([75, 26.4], [78.8, 26.4], 10.2);
  course([78.8, 26.42], [78.8, b0 - 0.02]); course([48.2, 20.98], [48.2, 26.42]);
  // brick down into the ground on every side, no stone foot (tour.nd.edu washington-hall); the bake's walls end at 0.7 m, the lawn falls to 0.5 m in the north
  for (const [a, c, d, e] of [[56.7, 70.3, -2.6, 26.1], [51.8, 75.1, 26.1, 45.2], [49.8, 77.1, 30.03, 39.97], [54.12, 72.08, 45.2, 48.5]]) for (const [p, q] of [[[a, d], [a, e]], [[a, e], [c, e]], [[c, e], [c, d]], [[c, d], [a, d]]]) wall(B, p, q, 0.3, 0.72);
  for (const [f, g, s, r, hi, end] of [[21, 26.4, -1, 23.85, 14.2, 50.9], [21.9, 26.4, 1, 24.15, 14.1, 76.1]]) {
    const o = s < 0 ? 47.8 : 79.2, i = s < 0 ? 54.6 : 72.7, n = f - (s < 0 ? 0.4 : 0), m = g + 0.4, u = 10.3; const q = (...P) => slope(S, ...(s < 0 ? P : P.reverse()));
    q([i, n, u], [o, n, u], [end, r, hi], [i, r, hi]); q([o, m, u], [i, m, u], [i, r, hi], [end, r, hi]); if (s < 0) slope(S, [o, n, u], [o, m, u], [end, r, hi]); else slope(S, [o, m, u], [o, n, u], [end, r, hi]);
    if (s < 0) box(T, o, i, n, m, 9.95, u, TRIM); else box(T, i, o, b0 - 0.4, m, 9.95, u + 0.02, TRIM);
  }
  flat(T, a1, 78.7, b0, 22.1, 10.45, LEAD);
  return [['brick', B.build()], ['plain', T.build()], ['slateBand', S.build()]];
}

// --- Crowley Hall
const BLIND = (p) => p[0] > 93.3 && p[1] > 159 && p[1] < 172 && p[2] > 1.2 && p[2] < 10.25;
function moveC(p, n, c) { if (p[2] > 12.02 && c !== 'brick') p[2] = 12.02 + (p[2] - 12.02) * 0.63; } // ridge at 14.5, not 15.9
// The photograph of the west front (science.nd.edu/about/facilities) shows no string course between the floors and no imposts, arches of the same cream brick, pinkish sills and lintels, dark brown sashes: the bake had white stone and pale frames. The other sides are taken alike.
const COURSE = (P, c) => c === 'lime' && P.every((p) => p[2] > 4.86 && p[2] < 5.2 && (p[0] > 83 || Math.abs(p[1] - 165.45) > 1.3)) || c === 'lime' && P.every((p) => p[2] > 8.35 && p[2] < 8.62);
const TONE = [[/^lime/, 8.3, 10.65, [0.98, 0.80, 0.56]], [/^lime/, 1.35, 1.75, [0.98, 0.83, 0.74]], [/^lime/, 4.1, 4.62, [0.98, 0.83, 0.74]], [/^lime/, 5.3, 5.62, [0.98, 0.83, 0.74]]], SASH = [76, 70, 65], WOOD = [0.15, 0.118, 0.092];
const rgb = (c) => c.map((x) => Math.round(Math.sqrt(x / 4) * 255));
function toneC(m, v) {
  const s = new Uint16Array(v.buffer, v.byteOffset), k = m.s / 65535, T = TONE.filter(([c]) => c.test(m.c)).map(([, a, b, c]) => [a, b, rgb(c)]), w = rgb(WOOD); if (!T.length && !/^plain/.test(m.c)) return;
  for (let i = 0; i < m.n; i++) { const o = i * 20 + 16; if (!T.length) { if (SASH.every((x, j) => v[o + j] === x)) v.set(w, o); continue; } const y = m.lo[1] + s[i * 10 + 1] * k, t = T.find(([a, b]) => y > a && y < b); if (t) v.set(t[2], o); }
}
const SOCLE = (P, c) => c === 'lime' && P.every((p) => p[0] > 80.9 && p[0] < 81.55 && p[2] > 0.2 && p[2] < 1.4 && (p[1] < 149.4 || p[1] > 181.4)); // plinth and course of the front, which the bake ran across the doorway
const outC = (P, c) => COURSE(P, c) || SOCLE(P, c) || P.every(BLIND) && (c !== 'brick' || P.every((p) => p[0] > 94.41 || p[0] < 94.39)) && !P.every((p) => p[2] > 4.35 && p[2] < 5.45);
const RING = [[94.4, 170.45], [98.4, 170.45], [98.4, 176.85], [107.5, 176.85], [107.5, 154.85], [99.5, 154.85], [99.5, 160.7], [94.4, 160.7]];
function crowley(l, Mesh) {
  uv0 = [87, 0.8757];
  const B = new Mesh(), L = new Mesh(), R = new Mesh(), y0 = 0.1, y1 = 7.95; const at = (p, d, i) => { const q = RING[(i + 7) % 8], r = RING[(i + 1) % 8], u = [Math.sign(p[0] - q[0]), Math.sign(p[1] - q[1])], w = [Math.sign(r[0] - p[0]), Math.sign(r[1] - p[1])]; return [p[0] + (-u[1] - w[1]) * d, p[1] + (u[0] + w[0]) * d]; };
  wall(B, [94.415, 171.7], [94.415, 159.3], 1.3, 10.2, BC); // over the closed windows
  for (let i = 0; i < 7; i++) { const p = RING[i], q = RING[i + 1]; wall(B, p, q, y0, y1, BC);
    const band = (d, a, b, inn) => { const P = at(p, d, i), Q = at(q, d, i + 1), p1 = at(p, -inn, i), q1 = at(q, -inn, i + 1); wall(L, P, Q, a, b, LIME, 0.8); face(L, [[...P, b], [...Q, b], [...q1, b], [...p1, b]], LIME, 0.8); if (a > 2) face(L, [[...p, a], [...q, a], [...Q, a], [...P, a]], LIME, 0.8); if (inn) wall(L, q1, p1, a, b, LIME, 0.8); };
    band(0.06, y0, 1.1, 0); band(0.06, y1, y1 + 0.12, 0.34); if (l < 3) band(0.09, y1 - 0.35, y1 - 0.12, 0); } // plinth; coping and the course under it as on the flat roofs of src/buildings.js
  flat(R, 94.4, 99.4, 160.8, 170.35, 8.0, WHITE); flat(R, 98.5, 107.4, 170.35, 176.75, 8.0, WHITE); flat(R, 99.4, 107.4, 160.8, 170.35, 8.0, WHITE); flat(R, 99.6, 107.4, 154.95, 160.8, 8.0, WHITE);
  for (const [p, q] of [[149.18, 164.22], [166.68, 181.72]]) box(B, 80.94, 81.48, p, q, -0.2, 1.3, BC); /* the picture has brick down to the ground */ box(L, 80.5, 81.5, 164.2, 166.7, 0.26, 0.85, LIME, 0.8); // the landing before the door
  // flat pilasters between the seven bays of the front and the three of each end
  for (const b of [153.85, 158.5, 163.1, 167.8, 172.4, 177.05]) box(B, 80.89, 81.05, b - 0.5, b + 0.5, 1.4, 10.72, BC);
  if (l < 2) { const O = [0.15, 0.068, 0.032], D = [0.13, 0.055, 0.02]; for (const e of [-1, 1]) for (const [p, q] of [[1.1, 1.9], [2.05, 3.05]]) { const c = 165.5 + e * 0.53; box(R, 81.31, 81.36, c - 0.34, c + 0.34, p, q, q > 3 ? [0.02, 0.024, 0.028] : O); } box(R, 81.3, 81.36, 165.48, 165.52, 0.85, 3.25, D); box(R, 81.27, 81.36, 164.4, 166.6, 3.25, 3.4, D);
    const BR2 = [0.30, 0.205, 0.085], K = [0.03, 0.028, 0.026], bx = (b0, b1, o, y, z, c, r) => box(R, 81.31 - o, 81.31, Math.min(b0, b1), Math.max(b0, b1), y, z, c, r); // pulls, locks, hinges, kick plates, a metal sill and a mat: assumed like the leaves
    if (!l) { for (const e of [-1, 1]) { const x = 165.5 + e * 0.12, c = 165.5 + e * 0.53; bx(x - 0.03, x + 0.03, 0.012, 1.75, 2.17, BR2, 0.35); bx(x - 0.011, x + 0.011, 0.08, 1.8, 2.12, BR2, 0.3); bx(c - 0.44, c + 0.44, 0.014, 0.9, 1.08, [0.21, 0.15, 0.07], 0.4); for (const y of [1.15, 2.05, 3.0]) bx(165.5 + e * 1.0, 165.5 + e * 1.04, 0.025, y - 0.06, y + 0.06, BR2, 0.4);
      for (const [p, q, y, z] of [[c - 0.37, c - 0.34, 1.98, 3.08], [c + 0.34, c + 0.37, 1.98, 3.08], [c - 0.34, c + 0.34, 3.05, 3.08], [c - 0.34, c + 0.34, 2.02, 2.05], [c - 0.34, c + 0.34, 2.55, 2.575]]) bx(p, q, 0.022, y, z, D, 0.5); } bx(164.45, 166.55, 0.1, 0.85, 0.866, [0.46, 0.455, 0.44], 0.35); box(R, 80.5, 81.15, 164.8, 166.2, 0.852, 0.868, K, 0.9); }
  } // two leaves in the recess: assumed, the photograph has them in the dark
  return [['brick', B.build()], ['lime', L.build()], ['plain', R.build()]];
}

export const MASS_EDIT = { Washington4: (m, v, ix) => edit(m, v, ix, moveW, outW), Crowley8: (m, v, ix) => { toneC(m, v); return edit(m, v, ix, moveC, outC); } };
export const MASS_ADD = { Washington4: washington, Crowley8: crowley };
// the surveyed service door of Crowley, on the north side of the link: see handDoors() in ../doors.js
export const linkDoor = () => { const P = ([a, b]) => { const [x, , z] = W([a, b, 0]); return [x, -z]; }; return [...P([96.3, 160.7]), SN, CS, 0, 16135456, 'sash', P([99.5, 160.7]), P([94.45, 160.7])]; };
export { edit, face, wall, box, flat, slope, W }; // for src/signature
