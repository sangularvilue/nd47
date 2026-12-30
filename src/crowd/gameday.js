// Game day at work and play, for src/people.js: what the people at a tailgate's anchors do, and the ones nobody else places: two with a football
// between them, company at the grills, attendants at the car parks, sitters on benches, whoever photographs the mural. No three.js here.
import { inPoly, mulberry, centroid } from '../geo.js';
const face = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y));
const ACT = { grill: 'grill', serve: 'serve', eat: 'eat', drink: 'drink', talk: 'talk', listen: 'listen', cheer: 'cheer', toss: 'cheer', phone: 'phone', wait: 'wait', look: 'wait', play: 'ground', photo: 'photo', laugh: 'laugh', wave: 'wave' };

// the person at an anchor (tailgate/layout.js); bean bags: turned to the board at the other end, the two of a team in turn
export function atAnchor(a, set, rng, games) {
  const u = rng(), P = { set: true, x: a.x, y: a.y, h: a.h, role: a.child ? 'child' : '', act: 'idle', at: a.at };
  if (a.kind === 'sit') { P.act = a.child || u < 0.3 ? 'sit' : u < 0.45 ? 'sitEat' : a.act === 'drink' ? 'sitDrink' : u < 0.92 ? 'sitTalk' : 'sitText'; P.seat = a.up || 0.42; return P; }
  P.act = u < 0.25 && !a.place && (!ACT[a.act] || ACT[a.act] === 'wait') ? 'phone' : ACT[a.act] || 'idle'; if (a.act !== 'toss' || a.child) return P;
  const b = set.items.find((i) => { const d = Math.hypot(i.x - a.x, i.y - a.y); return i.t === 'board' && i.unit === a.unit && d > 4 && d < 12; }); if (!b) return P;
  P.h = face(a.x, a.y, b.x, b.y); P.act = 'bag'; P.sync = (games.filter((g) => g.to).length * 0.5) % 1; const v = rng() * 6.28, r = 0.12 + rng() * 0.5; games.push({ a: [a.x, a.y, P.h], to: [b.x + Math.cos(v) * r, b.y + Math.sin(v) * r], phase: P.sync }); return P;
}

// people, taken, games are added to. free(x, y, r), clear(x, y, r): as in people.js; S the stadium, Q the library lawn
export function gameDay({ data, set, people, cars, games, taken, free, clear, S, Q, pairs: most = 22 }) {
  const r = mulberry(4711), dS = (x, y) => Math.hypot(x - S[0], y - S[1]), full = new Map(), put = (x, y) => { const k = Math.floor(x / 4) + ',' + Math.floor(y / 4); if (!full.has(k)) full.set(k, []); full.get(k).push([x, y]); }, add = (x, y, h, act, o = {}) => people.push({ set: true, x, y, h, act, role: '', ...o });
  for (const c of cars) for (const u of [-1.5, 0, 1.5]) put(c[0] + Math.cos(c[2]) * u, c[1] + Math.sin(c[2]) * u); for (const c of set.colliders) put(...centroid(c.o)); for (const P of people) put(P.x, P.y);
  const open = (x, y, m) => { const i = Math.floor(x / 4), j = Math.floor(y / 4); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const q of full.get(a + ',' + b) || []) if (Math.hypot(q[0] - x, q[1] - y) < m) return false; return free(x, y, 0.6); };
  // porches, towers and steps drawn before the outline of a hall (b.way), and fences: nobody plays or directs traffic in those
  const near = (o, x, y, m) => o.some((a, i) => { const c = o[i + 1]; if (!c) return false; const ex = c[0] - a[0], ey = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t) < m; });
  const porches = data.buildings.flatMap((b) => b.way || []), fences = (data.barriers || []).map((b) => b.p), clash = (x, y) => porches.some((o) => Math.abs(o[0][0] - x) < 40 && Math.abs(o[0][1] - y) < 40 && inPoly([x, y], o, [])) || fences.some((o) => near(o, x, y, 0.55));
  // ---- a football: 9 to 14 m apart beside a tailgate, with nothing in between
  const units = set.units.filter((u) => u.name !== 'toilets' && dS(u.x, u.y) < 520).map((u) => [u, r() - (u.lawn ? 0.35 : 0)]).sort((a, b) => a[1] - b[1]).map((q) => q[0]); let pairs = 0;
  for (const u of units) { if (pairs >= most) break; for (let t = 0; t < 40; t++) {
    const an = r() * 6.28, d = 5 + r() * 9, L = 9 + r() * 5, x = u.x + Math.cos(an) * d, y = u.y + Math.sin(an) * d, g = r() * 6.28, dx = Math.cos(g) * L, dy = Math.sin(g) * L; let ok = clear(x, y, 1) && clear(x + dx, y + dy, 1); for (let s = 0; s <= L && ok; s += 1.2) ok = open(x + dx * s / L, y + dy * s / L, 1.45); if (!ok || clash(x, y) || clash(x + dx, y + dy)) continue;
    const phase = r(), h = face(0, 0, dx, dy); add(x, y, h, 'toss', { sync: phase }); add(x + dx, y + dy, h + Math.PI, 'toss', { sync: (phase + 0.5) % 1 }); games.push({ a: [x, y, h], b: [x + dx, y + dy, h + Math.PI], phase }); for (let s = 0; s <= L; s += 1.5) { taken.push([x + dx * s / L, y + dy * s / L, 1.3]); put(x + dx * s / L, y + dy * s / L); } pairs++; break; } }
  // ---- on the blankets
  for (const i of set.items) if (i.t === 'blanket') for (const v of [-0.38, 0.38]) if (r() < 0.7) { const c = Math.cos(i.a), s = Math.sin(i.a), x = i.x + c * v, y = i.y + s * v; if (people.some((P) => Math.hypot(P.x - x, P.y - y) < 0.6)) continue; add(x, y, i.a + (r() - 0.5) * 0.9 + (v > 0 ? -0.35 : 0.35), 'ground', { up: 0.02 }); put(x, y); }
  // ---- next to a party somebody has backed in: tailgate down or hatch up (src/cars_near.js), and two sit on the edge
  for (const u of set.units) { if (u.name === 'toilets' || u.lawn) continue; const zx = Math.sin(u.a), zy = -Math.cos(u.a), by = cars.filter((c) => !c[5] && Math.hypot(c[0] - u.x, c[1] - u.y) < u.size * 1.4 + 3.4 && Math.abs((c[0] - u.x) * zx + (c[1] - u.y) * zy) < 1.5); for (const c of by.slice(0, 2)) { if (r() > 0.6) continue;
    const up = r() < 0.6; c[5] = up ? 'pickupOpen' : 'suvOpen'; if (Math.cos(c[2]) * zx + Math.sin(c[2]) * zy > 0) c[2] += Math.PI; const fx = Math.cos(c[2]), fy = Math.sin(c[2]), d = up ? 3.16 : 2.25, h = Math.atan2(-fx, fy); // the way they look: out over the edge
    for (const v of r() < 0.65 ? [-0.36, 0.36] : [r() < 0.5 ? -0.3 : 0.3]) add(c[0] - fx * d + fy * v, c[1] - fy * d - fx * v, h + (r() - 0.5) * 0.3, ['sitDrink', 'sitTalk', 'sit', 'sitEat'][(r() * 4) | 0], { seat: up ? 0.89 : 0.74 }); put(c[0] - fx * (d + 1.1), c[1] - fy * (d + 1.1)); } }
  // ---- nobody grills alone
  for (const a of set.anchors) { if (a.act !== 'grill' || !a.used || a.place) continue; const gx = a.x + Math.sin(a.h) * 0.5, gy = a.y - Math.cos(a.h) * 0.5; for (let n = (r() * 4) | 0; n > 0; n--) { const b = a.h + (r() < 0.5 ? -1 : 1) * (0.9 + r() * 1.5) + Math.PI, d = 1.15 + r() * 0.5, x = gx + Math.sin(b) * d, y = gy - Math.cos(b) * d; if (!open(x, y, 0.75)) continue; put(x, y); add(x, y, face(x, y, gx + (r() - 0.5) * 0.6, gy + (r() - 0.5) * 0.6), ['drink', 'listen', 'drink', 'talk', 'laugh'][(r() * 5) | 0]); } }
  // ---- an attendant where a road enters a car park near the stadium, turned to whoever drives in
  const posts = []; for (const a of data.areas) { if (a.t !== 'parking' || dS(...centroid(a.o)) > 800) continue; const inA = (p) => inPoly(p, a.o, []); for (const w of data.roads) { if (w.f) continue; for (let i = 0; i + 1 < w.p.length; i++) {
    const p = w.p[i], q = w.p[i + 1], ip = inA(p); if (ip === inA(q)) continue; const [o, n] = ip ? [q, p] : [p, q], l = Math.hypot(n[0] - o[0], n[1] - o[1]) || 1, ux = (n[0] - o[0]) / l, uy = (n[1] - o[1]) / l; let s = 0; while (s < l && !inA([o[0] + ux * s, o[1] + uy * s])) s += 0.5;
    for (let k = 0; k < 6 && clash(o[0] + ux * s - uy * ((w.w || 5) / 2 + 0.5), o[1] + uy * s + ux * ((w.w || 5) / 2 + 0.5)); k++) s += 0.4; const m = (w.w || 5) / 2 + 0.5, x = o[0] + ux * s - uy * m, y = o[1] + uy * s + ux * m; if (posts.length >= 40 || posts.some((e) => Math.hypot(e[0] - x, e[1] - y) < 45) || !open(x, y, 1) || clash(x, y)) continue; posts.push([x, y]); put(x, y); add(x, y, Math.atan2(-ux, uy), 'direct', { role: 'guard' }); } } }
  // ---- benches
  for (const b of data.props) { if (b.k !== 'bench' || r() > 0.55) continue; const h = b.a + Math.PI / 2, sit = (v, act) => add(b.x - Math.cos(h) * 0.42 * v, b.y - Math.sin(h) * 0.42 * v, h, act, { seat: 0.45 }); if (r() < 0.5) { sit(1, 'sitTalk'); sit(-1, 'sit'); } else sit(r() < 0.5 ? 1 : -1, r() < 0.5 ? 'sitText' : r() < 0.5 ? 'sitDrink' : 'sit'); }
  // ---- in front of the library: whoever takes a picture faces the mural, company waits
  for (let k = 0, n = 0; k < 400 && n < 16; k++) { const x = Q[0] + (r() - 0.5) * 60, y = Q[1] - 22 - r() * 62; if (!open(x, y, 1.6) || !clear(x, y, 1.6)) continue; n++; put(x, y); taken.push([x, y, 1.4]); const h = face(x, y, Q[0], Q[1] + 10); add(x, y, h, 'photo'); if (r() < 0.6) add(x + 0.75, y - 0.1, h + (r() - 0.5) * 0.6, r() < 0.5 ? 'idle' : 'phone'); }
  return { pairs, posts: posts.length };
}
