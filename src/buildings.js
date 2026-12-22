// Buildings with measured massing: every wing carries the eave height and roof that USGS LiDAR shows, so rooflines are the
// real ones rather than guesses from the footprint (see tools/fit_roofs.py for the data layout).
import { W, mulberry } from './geo.js';

// roof tint from the aerial photo: [r,g,b] 0..1 with the summer haze taken out
const dehaze = (hex) => [0, 2, 4].map((i) => Math.min(1, Math.max(0, (parseInt(hex.slice(i, i + 2), 16) - 74) / 165)));
const LIME = [0.6, 0.56, 0.475], LIME_D = [0.46, 0.43, 0.37], FASCIA = [0.86, 0.85, 0.82], METAL = [0.42, 0.42, 0.42];

// Facade family for campus brick: 0 collegiate gothic, 7 modern academic, 8 tall-sash (Saint Mary's, Holy Cross, Old College era)
const SASH = /Le Mans|Holy Cross|Bertrand|Regina|McCandless|Riedinger|Augusta|Madeleva|Moreau Seminary|Rosenbaum|Lourdes|Loretto|Sorin|Corby|Brownson|St\. Edward|Badin|Walsh Hall|Crowley|LaFortune|Riley|Carroll|Columba|Fatima/;
export function facadeOf(b) {
  if (b.k !== 0) return b.k;
  if (SASH.test(b.n)) return 8;
  let pitched = 0, all = 0;
  for (const m of b.m) { const a = m[2] * m[3]; all += a; if (m[6]) pitched += a; }
  return pitched > all * 0.3 ? 0 : 7;
}

// A box from p0 to p1 (plan), pushed `o0..o1` along the outward normal n, from y0 to y1.
export function bar(gb, p0, p1, n, o0, o1, y0, y1, col, bottom = true) {
  const P = (p, o) => [p[0] + n[0] * o, p[1] + n[1] * o], u = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const a = P(p0, o1), b = P(p1, o1), c = P(p1, o0), d = P(p0, o0), dark = col.map((c2) => c2 * 0.8);
  const f = (q, r, s, t, k) => gb.quad(q, r, s, t, ...u, k);
  f(W(a, y0), W(b, y0), W(b, y1), W(a, y1), col);
  f(W(a, y1), W(b, y1), W(c, y1), W(d, y1), col);
  f(W(c, y0), W(d, y0), W(d, y1), W(c, y1), dark);
  f(W(b, y0), W(c, y0), W(c, y1), W(b, y1), dark); f(W(d, y0), W(a, y0), W(a, y1), W(d, y1), dark);
  if (bottom) f(W(d, y0), W(c, y0), W(b, y0), W(a, y0), dark);
}
// A sloping coping along a gable: from a (low) to b (high), w wide centred on the wall, t thick.
function rake(gb, a, ya, b, yb, n, w, t, col) {
  const u = [[0, 0], [1, 0], [1, 1], [0, 1]], P = (p, o) => [p[0] + n[0] * o, p[1] + n[1] * o], h = w / 2;
  const f = (q, r, s, v, k) => { gb.quad(q, r, s, v, ...u, k); gb.quad(v, s, r, q, ...u, k); };
  f(W(P(a, h), ya), W(P(b, h), yb), W(P(b, h), yb + t), W(P(a, h), ya + t), col);
  f(W(P(a, -h), ya), W(P(b, -h), yb), W(P(b, -h), yb + t), W(P(a, -h), ya + t), col.map((c) => c * 0.8));
  f(W(P(a, h), ya + t), W(P(b, h), yb + t), W(P(b, -h), yb + t), W(P(a, -h), ya + t), col);
}

/**
 * gbs: { walls[], roofs{}, plain (brick without windows), plainRed, trim, units, bay[][] }
 */
export function buildFitted(b, gbs, tint) {
  const { walls, roofs, trim, units, bay } = gbs;
  const kind = facadeOf(b), gbw = walls[kind], [bw, fh] = bay[kind], rng = mulberry(b.id | 0), house = b.k === 1, campus = b.k === 0;
  const cs = Math.cos(b.ax), sn = Math.sin(b.ax);
  const blank = campus ? gbs.plain : b.k === 2 ? gbs.plainRed : null;           // gables and slivers carry no windows
  const small = b.bt === 'garage' || b.bt === 'shed' || b.bt === 'garages';

  // plan-space frame of each wing: u along the ridge
  const M = b.m.map(([x, y, hu, hv, turn, e, k, r, cap, c]) => {
    const u = turn ? [-sn, cs] : [cs, sn];
    return { x, y, hu, hv, u, v: [-u[1], u[0]], e, k, r, cap, c };
  });
  const owner = (x, y, e) => M.find((m) => { const dx = x - m.x, dy = y - m.y; return Math.abs(m.e - e) < 0.02 && Math.abs(dx * m.u[0] + dy * m.u[1]) < m.hu + 0.05 && Math.abs(dx * m.v[0] + dy * m.v[1]) < m.hv + 0.05; });

  // ---- walls
  for (const [x0, y0, x1, y1, z0, z1, gab] of b.w) {
    const p0 = [x0, y0], p1 = [x1, y1], L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.05) continue;
    const n = [(y1 - y0) / L, -(x1 - x0) / L], mx = (x0 + x1) / 2 - n[0] * 0.3, my = (y0 + y1) / 2 - n[1] * 0.3;
    const own = owner(mx, my, z1), flat = !own || own.k === 0, par = flat && !house && !small ? (campus ? 0.95 : 0.6) : 0;
    const top = z1 + par, base = z0 <= 0 ? -1.5 : z0;
    if (z1 > z0 + 0.01) {
      const H = z1, nf = Math.max(1, Math.round(H / fh)), k = nf / H, bays = Math.max(1, Math.round(L / bw));
      const plain = blank && (L < bw * 0.62 || z1 - Math.max(z0, 0) < fh * 0.6);
      const put = (g, ya, yb, blankUV) => {
        if (yb - ya < 0.02) return;
        const s = blankUV ? 1.6 : 1, uv = (l, y) => (blankUV ? [l / s, y / s] : [l / L * bays, y * k]);
        g.quad(W(p0, ya), W(p1, ya), W(p1, yb), W(p0, yb), uv(0, ya), uv(L, ya), uv(L, yb), uv(0, yb), tint);
      };
      if (plain) put(blank, base, top, true);
      else { put(gbw, base, z1, false); if (par) put(blank || gbw, z1, top, !!blank); }
      if (par) {                                                                   // parapet: inner face + stone coping
        const q0 = [x0 - n[0] * 0.3, y0 - n[1] * 0.3], q1 = [x1 - n[0] * 0.3, y1 - n[1] * 0.3];
        trim.quad(W(q1, z1), W(q0, z1), W(q0, top), W(q1, top), [0, 0], [1, 0], [1, 1], [0, 1], LIME_D);
        bar(trim, p0, p1, n, -0.34, 0.06, top, top + 0.12, campus ? LIME_D : METAL);
        if (campus && L > 2) bar(trim, p0, p1, n, 0, 0.09, z1 - 0.35, z1 - 0.12, LIME); // cornice course
      }
      if (campus && z0 <= 0 && L > 0.6) {
        bar(trim, p0, p1, n, 0, 0.1, 0.92, 1.06, LIME, false);                        // water table
        if (kind === 0 && nf > 2 && L > 2) bar(trim, p0, p1, n, 0, 0.07, H / nf - 0.1, H / nf + 0.08, LIME);
      }
    }
    if (gab > 0) {                                                                  // gable wall
      const c = [(x0 + x1) / 2, (y0 + y1) / 2], pk = z1 + gab, up = campus ? 0.32 : 0, s = 1.6;
      const g = blank || gbs.siding, wall = blank ? tint : tint;
      g.tri(W(p0, z1), W(p1, z1), W(c, pk), [0, z1 / s], [L / s, z1 / s], [L / 2 / s, pk / s], wall);
      if (campus) {
        const q0 = [x0 - n[0] * 0.32, y0 - n[1] * 0.32], q1 = [x1 - n[0] * 0.32, y1 - n[1] * 0.32], cc = [c[0] - n[0] * 0.32, c[1] - n[1] * 0.32];
        g.quad(W(p0, z1), W(c, pk), W(c, pk + up), W(p0, z1 + up), [0, 0], [1, 0], [1, 0.2], [0, 0.2], wall); g.quad(W(c, pk), W(p1, z1), W(p1, z1 + up), W(c, pk + up), [0, 0], [1, 0], [1, 0.2], [0, 0.2], wall);
        g.tri(W(q1, z1), W(q0, z1), W(cc, pk + up), [0, 0], [1, 0], [0.5, 1], wall);
        rake(trim, p0, z1 + up, c, pk + up, [n[0], n[1]], 0.5, 0.16, LIME); rake(trim, p1, z1 + up, c, pk + up, [n[0], n[1]], 0.5, 0.16, LIME);
      }
    }
  }

  // ---- roofs
  for (const m of M) {
    const [r, g, bl] = dehaze(m.c), lum = (r + g + bl) / 3, P = (a, c) => [m.x + m.u[0] * a + m.v[0] * c, m.y + m.u[1] * a + m.v[1] * c];
    if (m.k === 0) {
      const v = 0.34 + 1.15 * Math.pow(lum, 1.2), col = [v * (0.9 + (r - lum)), v * (0.9 + (g - lum) * 0.6), v * (0.9 + (bl - lum))];
      const c = [P(-m.hu, -m.hv), P(m.hu, -m.hv), P(m.hu, m.hv), P(-m.hu, m.hv)], uv = (p) => [p[0] / 4, p[1] / 4];
      if (!house && m.hu * m.hv > 170) for (let i = 0, k = Math.min(4, 1 + (m.hu * m.hv / 260 | 0)); i < k; i++) {   // plant on big flat roofs
        const q = P((rng() - 0.5) * m.hu * 1.3, (rng() - 0.5) * m.hv * 1.2), w = 1.4 + rng() * 2.2, d = 1.2 + rng() * 1.4, h = 1 + rng() * 1.1;
        if (M.some((o) => o !== m && o.e > m.e - 0.5 && Math.abs((q[0] - o.x) * o.u[0] + (q[1] - o.y) * o.u[1]) < o.hu + 2 && Math.abs((q[0] - o.x) * o.v[0] + (q[1] - o.y) * o.v[1]) < o.hv + 2)) continue;
        const e = [q[0] - m.u[0] * w, q[1] - m.u[1] * w], f = [q[0] + m.u[0] * w, q[1] + m.u[1] * w];
        bar(units, e, f, [m.u[1], -m.u[0]], -d, d, m.e, m.e + h, [0.6, 0.61, 0.62], false);
      }
      roofs.flat.quad(...c.map((p) => W(p, m.e)), ...c.map(uv), col); continue;
    }
    const red = r - bl, green = g - Math.max(r, bl);
    const tex = green > 0.07 ? 'copper' : red > 0.2 && lum < 0.75 ? 'tile' : house || b.k === 2 ? 'shingle' : 'slate', rg = roofs[tex];
    const j = 0.94 + rng() * 0.1;
    const col = tex === 'slate' ? [0.78 + lum * 0.7, 0.79 + lum * 0.7, 0.82 + lum * 0.68].map((c) => Math.min(1.35, c * j)) : tex === 'shingle' ? [0.5 + r * 1.5, 0.5 + g * 1.45, 0.5 + bl * 1.4].map((c) => c * j) : [j, j, j];
    const half = m.k === 1 ? m.hv : Math.min(m.hu, m.hv), s = m.r / half, ov = small ? 0.2 : house ? 0.45 : 0.4, sl = Math.hypot(1, s), T = tex === 'slate' ? 4.6 : 2.4;
    const eu = m.k === 2 ? ov : house ? 0.35 : -0.3;                                // campus gables stop inside their coping
    const HU = m.hu + eu, HV = m.hv + ov, ye = m.e - ov * s, D = m.cap ? (m.cap - m.e) / s : half, yt = m.e + D * s;
    const iu = m.k === 1 ? HU : m.hu - D, iv = m.hv - D;
    const o = [P(-HU, -HV), P(HU, -HV), P(HU, HV), P(-HU, HV)], i4 = [P(-iu, -iv), P(iu, -iv), P(iu, iv), P(-iu, iv)];
    const run = (D + ov) * sl / T;
    const side = (a, c, d, e, l0, l1, k0, k1) => rg.quad(W(o[a], ye), W(o[c], ye), W(i4[d], yt), W(i4[e], yt), [l0 / T, 0], [l1 / T, 0], [k1 / T, run], [k0 / T, run], col);
    side(0, 1, 1, 0, -HU, HU, -iu, iu); side(2, 3, 3, 2, -HU, HU, -iu, iu);
    if (m.k === 2) { side(1, 2, 2, 1, -HV, HV, -iv, iv); side(3, 0, 0, 3, -HV, HV, -iv, iv); }
    if (iv > 0.05 && iu > 0.05 && m.k === 2) roofs.flat.quad(...i4.map((p) => W(p, yt)), ...i4.map((p) => [p[0] / 4, p[1] / 4]), [0.55, 0.55, 0.56]);
    else if (Math.max(iu, iv) > 0.2) { const al = iu >= iv; bar(trim, i4[0], al ? i4[1] : i4[3], al ? [m.u[1], -m.u[0]] : [-m.u[0], -m.u[1]], -0.14, 0.14, yt - 0.04, yt + 0.1, house ? [0.25, 0.24, 0.23] : [0.3, 0.32, 0.34], false); } // ridge
    // fascia, gutter and soffit
    const fc = campus ? LIME_D : FASCIA, edges = m.k === 2 ? [[0, 1], [1, 2], [2, 3], [3, 0]] : [[0, 1], [2, 3]];
    for (const [a, c] of edges) {
      const p = o[a], q = o[c], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L];
      bar(trim, p, q, n, -ov, 0.0, ye - 0.22, ye - 0.01, fc); if (!small) bar(trim, p, q, n, 0, 0.1, ye - 0.14, ye + 0.01, house ? FASCIA : [0.2, 0.21, 0.22]);
    }
    if (m.k === 1 && house) for (const e of [-1, 1]) {                               // barge boards + the underside of the verge
      const a = P(e * HU, -HV), c = P(e * HU, 0), d = P(e * HU, HV), n = [m.u[0] * e, m.u[1] * e];
      rake(trim, a, ye - 0.2, c, yt - 0.2, n, 0.06, 0.19, FASCIA); rake(trim, d, ye - 0.2, c, yt - 0.2, n, 0.06, 0.19, FASCIA);
    }
  }
}

// Entrances where the survey or a footpath puts one. Steps, surround and leaves; modern blocks get glazed doors.
export function buildDoors(doors, byId, gbs, base, ground) {
  const { trim, wood, glass } = gbs, U = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [x, y, nx, ny, main, id] of doors) {
    const b = byId.get(id); if (!b?.m || b.k === 1) continue;
    const n = [nx, ny], t = [-ny, nx], y0 = Math.max(base(b), ground(x + nx, y + ny) - 0.1), kind = facadeOf(b), modern = b.k !== 0 || kind === 7;
    const w = modern ? 1.5 : main === 2 ? 1.35 : 1.05, h = modern ? 2.6 : 2.35, P = (s, o = 0) => [x + t[0] * s + nx * o, y + t[1] * s + ny * o];
    const B = (g, s0, s1, o0, o1, a, c, col, bot = true) => bar(g, P(s1), P(s0), n, o0, o1, y0 + a, y0 + c, col, bot);
    const drop = Math.max(0, y0 + 0.16 - ground(x + nx * 1.6, y + ny * 1.6)), steps = Math.min(8, Math.max(1, Math.round(drop / 0.16)));
    for (let i = 0; i < steps; i++) B(trim, w + 0.7, -w - 0.7, -0.1, 1.5 + i * 0.34, -0.9 - i * 0.16, 0.14 - i * 0.16, LIME_D);
    if (modern) {
      const F = [0.13, 0.13, 0.14];
      B(trim, w + 0.35, w, 0, 0.32, 0.1, h + 0.5, LIME); B(trim, -w, -w - 0.35, 0, 0.32, 0.1, h + 0.5, LIME); B(trim, w + 0.35, -w - 0.35, 0, 0.36, h + 0.45, h + 0.95, LIME);
      glass.quad(W(P(-w, 0.06), y0 + 0.14), W(P(w, 0.06), y0 + 0.14), W(P(w, 0.06), y0 + h + 0.45), W(P(-w, 0.06), y0 + h + 0.45), ...U, [1, 1, 1]);
      for (const s of [-w, -w / 2 - 0.02, 0, w / 2 + 0.02, w]) B(trim, s + 0.045, s - 0.045, 0.02, 0.13, 0.14, h + 0.45, F);
      B(trim, w, -w, 0.02, 0.13, h - 0.25, h - 0.15, F); B(trim, w, -w, 0.02, 0.13, 0.14, 0.3, F);
      for (const s of [-0.12, 0.12]) B(trim, s + 0.02, s - 0.02, 0.14, 0.2, 1.0, 1.5, [0.6, 0.6, 0.6]);
      B(trim, w + 0.5, -w - 0.5, 0, 1.5, h + 0.62, h + 0.8, F);                       // canopy
    } else {
      // stone surround with a four-centred arch, oak leaves, iron lantern each side
      const S = w + 0.38; B(trim, S, w, 0, 0.3, 0.1, h, LIME); B(trim, -w, -S, 0, 0.3, 0.1, h, LIME);
      const arc = (r, rise, i) => { const a = i / 12 * Math.PI; return [Math.cos(a) * r, h + Math.pow(Math.sin(a), 0.72) * rise]; };
      for (let i = 0; i < 12; i++) {
        const [s0, a0] = arc(w, 0.72, i), [s1, a1] = arc(w, 0.72, i + 1), [q0, c0] = arc(S, 1.12, i), [q1, c1] = arc(S, 1.12, i + 1), q = (s, a, o) => W(P(s, o), y0 + a);
        trim.quad(q(s0, a0, 0.3), q(q0, c0, 0.3), q(q1, c1, 0.3), q(s1, a1, 0.3), ...U, LIME); trim.quad(q(q0, c0, 0.3), q(q0, c0, 0), q(q1, c1, 0), q(q1, c1, 0.3), ...U, LIME);
        trim.quad(q(s0, a0, 0.05), q(s0, a0, 0.3), q(s1, a1, 0.3), q(s1, a1, 0.05), ...U, LIME_D);
        wood.tri(q(0, h, 0.05), q(s0, a0, 0.05), q(s1, a1, 0.05), [0, 0], [0.4, 0], [0.4, 0.3], [0.8, 0.8, 0.8]);
      }
      for (const [a, c] of [[w, 0.015], [-0.015, -w]]) {
        const l = Math.abs(a - c); wood.quad(W(P(c, 0.06), y0 + 0.14), W(P(a, 0.06), y0 + 0.14), W(P(a, 0.06), y0 + h), W(P(c, 0.06), y0 + h), [0, 0], [l, 0], [l, h], [0, h], [1, 1, 1]);
        for (const f of [0.35, 1.15, 1.95]) B(trim, a - 0.05, a - l * 0.7, 0.06, 0.085, f, f + 0.07, [0.07, 0.07, 0.07]);
      }
      if (main === 2 || b.a > 900) for (const s of [S + 0.45, -S - 0.45]) { B(trim, s + 0.1, s - 0.1, 0.08, 0.3, 2.0, 2.45, [0.08, 0.08, 0.08]); B(glass, s + 0.07, s - 0.07, 0.3, 0.31, 2.05, 2.4, [6, 4.6, 2.6]); }
    }
  }
}
