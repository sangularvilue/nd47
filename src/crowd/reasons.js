// Why people stand where they stand on a football Saturday. Each reason names its places; campus.js fills them until the campus holds as many as it should.
// Around a tailgate they make a ring with something in the hand, along the band's way a row that looks at the walk, on a lawn they sit. No three.js here.
const inPoly = (x, y, o) => { let c = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if (o[i][1] > y !== o[j][1] > y && x < ((o[j][0] - o[i][0]) * (y - o[i][1])) / (o[j][1] - o[i][1]) + o[i][0]) c = !c; return c; };
const at = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y)), mid = (o) => o.reduce((s, p) => [s[0] + p[0] / o.length, s[1] + p[1] / o.length], [0, 0]);

// is this on the carriageway of a street? Nobody stands about there, closed to cars or not
export function streetOf(data) { const g = new Map(), k = (x, y) => Math.floor(x / 20) * 65536 + Math.floor(y / 20); for (const r of data.roads) if (!r.f) for (let i = 1; i < r.p.length; i++) { const q = [...r.p[i - 1], ...r.p[i], r.w / 2 + 0.6]; for (let a = Math.floor((Math.min(q[0], q[2]) - 8) / 20); a <= (Math.max(q[0], q[2]) + 8) / 20; a++) for (let b = Math.floor((Math.min(q[1], q[3]) - 8) / 20); b <= (Math.max(q[1], q[3]) + 8) / 20; b++) { const c = a * 65536 + b; if (!g.has(c)) g.set(c, []); g.get(c).push(q); } }
  return (x, y) => (g.get(k(x, y)) || []).some(([ax, ay, bx, by, w]) => { const ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - ax - ex * t, y - ay - ey * t) < w; }); }
// -> [{ name, share, next(rnd) -> [x, y, look, kind, reach] or null }]. units: tailgates; ways: the lines of the main walk
export function reasons(data, { units = [], gates = [], ways = [], quad = [423, -180], near = [438, -509] }) {
  const any = (r, l) => l[(r() * l.length) | 0], lawns = data.areas.filter((a) => a.t === 'grass').map((a) => ({ o: a.o, c: mid(a.o) })), plazas = data.areas.filter((a) => a.t === 'plaza').map((a) => ({ o: a.o, c: mid(a.o) })), D = (p, x, y) => Math.hypot(p[0] - x, p[1] - y);
  const inOne = (r, L) => { if (!L.length) return null; const a = any(r, L), xs = a.o.map((p) => p[0]), ys = a.o.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys); for (let t = 0; t < 12; t++) { const x = x0 + r() * (Math.max(...xs) - x0), y = y0 + r() * (Math.max(...ys) - y0); if (inPoly(x, y, a.o)) return [x, y]; } return null; };
  // people draw together: a few busy places in each area, not one even carpet
  const huddle = (spread, spots) => (r) => { const [x, y, tx, ty, w = 1] = any(r, spots), a = r() * 6.283, d = spread * w * Math.sqrt(-Math.log(1 - r() * 0.92)) * 0.6, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; return [X, Y, at(X, Y, tx, ty), '', 2.5]; };
  const parties = units.filter((u) => u.name !== 'toilets'), T = parties.map((u) => ({ ...u, p: 0.25 + 1.6 * Math.abs(Math.sin(u.x * 12.9898 + u.y * 78.233)) ** 2 })), sum = T.reduce((s, u) => s + u.p, 0), unit = (r) => { let v = r() * sum; for (const u of T) if ((v -= u.p) <= 0) return u; return T[0]; }; // some hosts know everybody
  const quiet = lawns.filter((l) => D(l.c, ...quad) < 170 || D(l.c, 23, -200) < 170 || D(l.c, -150, -315) < 230), pool = plazas.filter((p) => D(p.c, ...quad) < 140), others = plazas.filter((p) => D(p.c, ...near) > 150 && D(p.c, ...near) < 800), benches = data.props.filter((p) => p.k === 'bench');
  const beside = (L, a, b, kind) => (r) => { if (!L.length) return null; const c = any(r, L), d = c.samples, k = 4 + ((r() * (c.len - 10)) | 0), q = k * 4, w = d[q + 3]; if (w < 0) return null; const ux = d[q + 4] - d[q], uy = d[q + 5] - d[q + 1], l = Math.hypot(ux, uy) || 1, s = r() < 0.5 ? -1 : 1, o = s * (a + r() * (b - a)) + (s > 0 ? w : 0), x = d[q] + uy / l * o, y = d[q + 1] - ux / l * o; return [x, y, at(x, y, d[q], d[q + 1]), kind, 2]; };
  const street = streetOf(data), off = (next) => (r) => { for (let t = 0; t < 8; t++) { const p = next(r); if (!p || !street(p[0], p[1])) return p; } return null; };
  return [
    { name: 'tailgates', share: 0.28, next: (r) => { if (!T.length) return null; const u = unit(r), a = r() * 6.283, d = (u.size || 5) * 0.45 + 0.8 + r() * r() * 5, x = u.x + Math.cos(a) * d, y = u.y + Math.sin(a) * d; return [x, y, at(x, y, u.x, u.y), 'ring', 2.4]; } },
    { name: 'gates', share: 0.13, next: gates.length ? (r) => { const [, gx, gy, nx, ny] = any(r, gates), d = 9 + r() * 48, o = (r() < 0.5 ? -1 : 1) * (5.5 + r() * (6 + d * 0.5)), x = gx + nx * d - ny * o, y = gy + ny * d + nx * o; return [x, y, at(x, y, gx, gy), '', 3]; } : () => null },
    { name: 'library', share: 0.02, next: (r) => (r() < 0.55 && pool.length ? ((p) => p && [p[0], p[1], at(p[0], p[1], 426, -100), '', 2.5])(inOne(r, pool)) : huddle(26, [[quad[0] + 3, quad[1] + 36, 426, -62], [quad[0] - 24, quad[1] + 8, 426, -62], [quad[0] + 28, quad[1] + 6, 426, -62], [quad[0], quad[1] - 40, 426, -62]])(r)) },
    // up the avenue from the main circle, where one gets out of the car and sees the Dome for the first time; and before the south doors of the Joyce Center
    { name: 'avenue', share: 0.17, next: off(huddle(16, [[72, -905, 21, -5], [58, -850, 21, -5], [62, -825, 21, -5], [48, -790, 21, -5], [42, -745, 21, -5], [8, -735, 21, -5], [40, -690, 21, -5], [10, -650, 21, -5], [38, -610, 21, -5], [38, -555, 21, -5], [10, -530, 21, -5], [34, -495, 21, -5], [12, -460, 21, -5], [30, -410, 21, -5]])) },
    { name: 'joyce', share: 0.06, next: off(huddle(8, [[646, -646, 655, -638], [655, -647, 655, -638], [664, -646, 655, -638], [676, -648, 655, -638], [634, -648, 655, -638]])) },
    { name: 'band', share: 0.10, next: beside(ways, 0.9, 3.4, 'row') },
    { name: 'lawns', share: 0.07, next: (r) => { const p = inOne(r, quiet); return p && [p[0], p[1], r() * 6.283, r() < 0.45 ? 'sit' : '', 3]; } },
    { name: 'bookstore', share: 0.04, next: huddle(24, [[-38, -711, -75, -711], [-75, -676, -75, -711], [-1, -680, -1, -711, 0.8]]) },
    { name: 'steps', share: 0.04, next: huddle(9, [[14, -52, 21, -5], [29, -52, 21, -5], [-43.6, -93, -43.6, -80.6, 0.9], [-43.6, -93, -43.6, -80.6, 0.9]]) }, // before the Main Building and the Basilica
    // before the doors people leave from and come to: the dining hall, Rockne Memorial, O'Shaughnessy, Bond Hall; and round the fountain
    { name: 'fronts', share: 0.05, next: huddle(9, [[-187, -346, -187, -354, 1.3], [-180, -345, -187, -354], [-361, -332, -368, -332, 1.2], [251, -298, 257, -298], [-191, -178, -207, -175, 1.3], [-193, -168, -207, -175, 0.9], [203, -90, 214, -78, 0.8], [226, -86, 214, -78, 0.8], [214, -63, 214, -78],
      [25, -712, 8, -714, 2], [400, 470, 398, 455, 1.4], [246, -592, 246, -600], [418, -10, 418, -20, 0.9]]) }, // the visitors' center, Stepan Center, between Mendoza and DeBartolo, north of the library
    { name: 'plazas', share: 0.04, next: (r) => { const p = inOne(r, others); return p && [p[0], p[1], r() * 6.283, '', 3]; } },
    { name: 'benches', share: 0.01, next: (r) => { if (!benches.length) return null; const b = any(r, benches), a = r() * 6.283; return [b.x + Math.cos(a) * 1.7, b.y + Math.sin(a) * 1.7, at(Math.cos(a), Math.sin(a), 0, 0), '', 1.5]; } },
  ];
}
