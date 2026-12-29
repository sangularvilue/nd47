// Game day: the ring round the stadium belongs to people on foot. No moving cars on the two arms of Moose Krause Circle and on the avenue north of Holy Cross Drive;
// barriers, cones and a plain dark car of the officer on duty stand where they begin. That streets by the stadium close on game days is common knowledge, the exact places are assumed.
const ARMS = ['Moose Krause Circle'], AVENUE = 'Joyce Drive', AVENUE_Y = -834;
export const shut = (r) => !r.f && (ARMS.includes(r.n) || r.n === AVENUE);
// the part of a street that stays open to cars (null: none)
export function openPart(r) {
  if (ARMS.includes(r.n)) return null; if (r.n !== AVENUE) return r.p; const y1 = AVENUE_Y - 28, o = []; // cars turn off at Holy Cross Drive
  r.p.forEach((q, i) => { const a = r.p[i - 1]; if (a && (a[1] < y1) !== (q[1] < y1)) { const t = (y1 - a[1]) / (q[1] - a[1]); o.push([a[0] + (q[0] - a[0]) * t, y1]); } if (q[1] < y1) o.push(q); }); return o.length > 1 ? o : null;
}
// where a yard beside the street is one asphalt with it (public aerial): place, whole width, how far its middle lies to the left
const WIDER = [[311, -761.6, 14.6, 3.6]];
// where the closed part begins: [x, y, tx, ty (into the closed part), width of the street, officer's car there]
export function closures(data) {
  const out = []; for (const r of data.roads) { if (!shut(r)) continue;
    if (r.n === AVENUE) { r.p.forEach((q, i) => { const a = r.p[i - 1]; if (!a || (a[1] < AVENUE_Y) === (q[1] < AVENUE_Y)) return; const t = (AVENUE_Y - a[1]) / (q[1] - a[1]), L = Math.hypot(q[0] - a[0], q[1] - a[1]) * Math.sign(q[1] - a[1]); out.push([a[0] + (q[0] - a[0]) * t, AVENUE_Y, (q[0] - a[0]) / L, (q[1] - a[1]) / L, r.w, true]); }); continue; }
    for (const p of [r.p, [...r.p].reverse()]) { let s = 20; for (let i = 0; i + 1 < p.length; i++) { const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (s > L) { s -= L; continue; } const tx = (p[i + 1][0] - p[i][0]) / L, ty = (p[i + 1][1] - p[i][1]) / L; out.push([p[i][0] + tx * s, p[i][1] + ty * s, tx, ty, r.w, p[0][0] < 500]); break; } } }
  for (const c of out) for (const [x, y, w, left] of WIDER) if (Math.hypot(c[0] - x, c[1] - y) < 8) { c[0] -= c[3] * left; c[1] += c[2] * left; c[4] = w; }
  return out;
}
// the officer's car: behind the barriers, half across the street, room to walk past it
export const officers = (data) => closures(data).filter((c) => c[5]).map(([x, y, tx, ty, w]) => [x + tx * 6 + ty * (w / 2 - 2.3), y + ty * 6 - tx * (w / 2 - 2.3), Math.atan2(ty, tx) + 0.95, 0.1, 0.58]);
