// People on a lawn draw together: parties settle within earshot of others and leave grass empty in between, whoever is alone joins one, and some sit down.
// Moves people who stand on open grass, a few metres at most; the number stays. No three.js here.
const look = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y));

/** people: [{ x, y, h, act }], changed in place. loose(P): may be moved; free(x, y): ground somebody may stand on. -> { parties, joined, sat } */
export function drawTogether(people, { loose, free, rnd, apart = 17 }) {
  const grid = new Map(), key = (x, y) => Math.floor(x / 3) * 65536 + Math.floor(y / 3), put = (P) => { const k = key(P.x, P.y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(P); }, take = (P) => { const l = grid.get(key(P.x, P.y)); l.splice(l.indexOf(P), 1); };
  const by = (x, y, r) => { const out = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of grid.get(key(x + a * 3, y + b * 3)) || []) if ((q.x - x) ** 2 + (q.y - y) ** 2 < r * r) out.push(q); return out; };
  for (const P of people) put(P);
  const may = new Set(people.filter(loose)), done = new Set(), parties = [], out = { parties: 0, joined: 0, sat: 0 };
  for (const P of may) { if (done.has(P)) continue; const all = [P]; done.add(P); let whole = true; for (let i = 0; i < all.length; i++) for (const q of by(all[i].x, all[i].y, 2.4)) { if (!may.has(q)) { whole = false; continue; } if (!done.has(q)) { done.add(q); all.push(q); } } if (whole && all.length < 9) parties.push({ all, x: all.reduce((s, q) => s + q.x, 0) / all.length, y: all.reduce((s, q) => s + q.y, 0) / all.length }); }
  // the large parties hold their place, the others come to the nearest of them
  const hosts = []; for (const p of parties.sort((a, b) => b.all.length - a.all.length)) { let best = null, d = apart; for (const h of hosts) { const e = Math.hypot(h.x - p.x, h.y - p.y); if (e < d) { d = e; best = h; } } if (!best) { hosts.push(p); p.r = 0.5 + p.all.length * 0.11; continue; } p.host = best; }
  const move = (all, spots) => { for (const P of all) take(P); const ok = spots.every((q) => free(q.x, q.y) && !by(q.x, q.y, 0.62).length); if (ok) all.forEach((P, i) => Object.assign(P, spots[i])); for (const P of all) put(P); return ok; };
  const ring = (all, x, y) => { const n = all.length, r = 0.62 + n * 0.105, a0 = rnd() * 6.283; return all.map((_, k) => { const a = a0 + k / n * 5.2 + (rnd() - 0.5) * 0.3, q = r * (0.9 + rnd() * 0.3), X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q; return { x: X, y: Y, h: look(X, Y, x, y) + (rnd() - 0.5) * 0.6, act: 'ground' }; }); };
  for (const p of parties) { const n = p.all.length, h = p.host, sit = n > 1 && rnd() < 0.42; out.parties++;
    if (!h) { if (sit && move(p.all, ring(p.all, p.x, p.y))) out.sat += n; continue; }
    for (let t = 0; t < 14; t++) { const a = rnd() * 6.283;
      if (n === 1 && h.all.length < 7 && h.all[0].act !== 'ground') { const r = 0.55 + h.all.length * 0.12 + rnd() * 0.25, x = h.x + Math.cos(a) * r, y = h.y + Math.sin(a) * r; if (move(p.all, [{ x, y, h: look(x, y, h.x, h.y) + (rnd() - 0.5) * 0.4, act: ['listen', 'listen', 'drink', 'laugh', 'wait'][(rnd() * 5) | 0] }])) { h.all.push(p.all[0]); out.joined++; break; } continue; }
      const r = 2.7 + rnd() * 2.6 + t * 0.25, x = h.x + Math.cos(a) * r, y = h.y + Math.sin(a) * r; if (sit ? move(p.all, ring(p.all, x, y)) : move(p.all, p.all.map((P) => ({ x: P.x - p.x + x, y: P.y - p.y + y })))) { if (sit) out.sat += n; break; } } }
  return out;
}
