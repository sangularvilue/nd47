// People on their way in, party by party: how many a line gets, and where on it they are. Many lines run together on the big walks; if each were
// filled for itself, the sum would be one closed column. So the load of all lines is added up on a grid, and the lines that share a busy stretch
// share its places. In front of the gates it may be as full as it likes. Every party keeps its own pace: some are overtaken. No three.js here.
const CELL = 6, key = (x, y) => Math.round(x / CELL) * 4096 + Math.round(y / CELL);
const crowded = (x, y, gates) => { let d = 1e9; for (const g of gates) d = Math.min(d, Math.hypot(x - g[1], y - g[2])); return d < 40 ? 60 : 1 + 6 * Math.max(0, 1 - (d - 40) / 60) ** 2; };

// lines: circuits with samples; people: wished for in all; most: people on six metres of a walk (both ways, all lines). -> people per line
export function share(lines, people, { gates = [], most = 2.6, extra = 1.7 } = {}) {
  const sum = lines.reduce((s, c) => s + c.len, 0), even = people / sum, load = new Map(), way = lines.map((c) => { const m = new Map(), d = c.samples; for (let k = 0; k < c.len; k++) if (d[k * 4 + 3] >= 0) { const q = key(d[k * 4], d[k * 4 + 1]); m.set(q, (m.get(q) || 0) + 1); } return m; }), cap = new Map(), w = lines.map(() => extra);
  for (const m of way) for (const q of m.keys()) if (!cap.has(q)) { const x = Math.round(q / 4096), y = q - x * 4096; cap.set(q, most * crowded(x * CELL, y * CELL, gates)); }
  for (let t = 0; t < 30; t++) { load.clear(); way.forEach((m, i) => { for (const [q, l] of m) load.set(q, (load.get(q) || 0) + l * even * w[i]); }); way.forEach((m, i) => { let f = 1; for (const q of m.keys()) f = Math.min(f, cap.get(q) / load.get(q)); w[i] *= Math.sqrt(f); }); }
  return lines.map((c, i) => w[i] * even * c.len);
}

// walk(line, metres, party) puts one party down. Nobody starts on somebody else's heels: at least `room` metres from every party already there
export function stream(lines, counts, { rnd, party, walk, home = false, taken = new Map(), room = 3.2 }) {
  let n = 0; const near = (x, y) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of taken.get(key(x + i * CELL, y + j * CELL)) || []) if (Math.hypot(o[0] - x, o[1] - y) < room + o[2]) return true; return false; };
  lines.forEach((c, i) => { let k = counts[i]; while (k > 0) { const p = party(rnd, { home }); if (k < p.who.length && rnd() > k / p.who.length) break; k -= p.who.length; const deep = Math.max(...p.who.map((w) => w.back)); let s = 0, x = 0, y = 0;
    for (let t = 0; t < 14; t++) { s = rnd() * c.len; const a = Math.floor(s) * 4; x = c.samples[a]; y = c.samples[a + 1]; if (!near(x, y)) break; }
    const q = key(x, y); if (!taken.has(q)) taken.set(q, []); taken.get(q).push([x, y, deep]); walk(c, s, p); n += p.who.length; } });
  return n;
}

// People in no hurry on the circuits: `people` of them, each party by itself where nobody is yet, not one behind the other. On a walk where there is
// no room to pass everybody goes at much the same pace, or they would walk through one another
export function strollers(lines, people, { rnd, party, walk, home = false, taken, room = 2.6, likes = null }) { // likes(x, y): 0..1, how much people want to be there
  const W = lines.map((c) => { if (!likes) return c.len; let s = 0; for (let k = 0; k < c.len; k += 4) s += 4 * likes(c.samples[k * 4], c.samples[k * 4 + 1]); return s; }), sum = W.reduce((s, w) => s + w, 0); let n = 0; if (!sum) return 0; const near = (x, y, d) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of taken.get(key(x + i * CELL, y + j * CELL)) || []) if (Math.hypot(o[0] - x, o[1] - y) < room + d + o[2]) return true; return false; };
  while (n < people) { const p = party(rnd, { home }); let c, s, x, y; const deep = Math.max(...p.who.map((w) => w.back));
    for (let t = 0; t < 20; t++) { let r = rnd() * sum; for (let i = 0; i < lines.length; i++) { c = lines[i]; if ((r -= W[i]) <= 0) break; } s = rnd() * c.len; const a = Math.floor(s) * 4; x = c.samples[a]; y = c.samples[a + 1]; if (!near(x, y, deep / 2) && (!likes || rnd() < likes(x, y))) break; }
    p.speed = 1.1 + (p.speed - 1.1) * 0.6; const q = key(x, y); if (!taken.has(q)) taken.set(q, []); taken.get(q).push([x, y, deep]); walk(c, s, p); n += p.who.length; }
  return n;
}
