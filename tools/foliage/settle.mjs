// Run inside a page or harness that gives B = { data, maps, dir, W } (campus data, ground map, source folder, walks module).
// Which surveyed trees stand on paving, and where they go: data/tree_fixes.json. Run against the finished ground map (GroundMaps.at: signed distance to walks, roads, paving).
// A crown's highest point, which is what LiDAR gives, can hang over a walk while the trunk is beside it: up to 1.5 m the tree moves to the nearest lawn.
// Hemlocks round the Grotto were placed by eye, not surveyed, and may go further.
// Deeper in a walk, street or square it goes. Kept: trees in mapped mulch beds, in parking lots (their islands are not mapped) and in two wooded sites that the map tags as paved.
import fs from 'fs';
const { data, maps } = B, { PLAZA } = await import(B.dir + '/src/grotto/plan.js'), { inPoly } = await import(B.dir + '/src/geo.js'), beds = JSON.parse(fs.readFileSync(B.dir + '/data/walks.json')).beds;
const solid = data.buildings.filter((b) => b.bt !== 'roof'), seg = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey))); return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t); };
const steps = data.roads.filter((r) => r.t === 'steps').flatMap((r) => r.p.slice(1).map((p, i) => [r.p[i], p, r.w / 2]));
const court = (x, y) => { let d = 1e9; PLAZA.forEach((p, i) => { d = Math.min(d, seg(x, y, p, PLAZA[(i + 1) % PLAZA.length])); }); return inPoly([x, y], PLAZA) ? -d : d; };         // the Grotto's flagged court
const at = (x, y) => { let d = Math.min(...maps.at(x, y).slice(0, 3)); for (const [a, b, w] of steps) d = Math.min(d, seg(x, y, a, b) - w); return B.W.stepHeight(x, y) != null ? Math.min(d, -0.5) : Math.min(d, Math.max(-2, court(x, y))); }, indoors = (x, y) => solid.some((b) => Math.hypot(b.c[0] - x, b.c[1] - y) < 220 && inPoly([x, y], b.o));
const move = [], drop = [], keep = {}, r1 = (v) => +v.toFixed(2), gq = [];
for (const t of data.trees) {
  const [x, y, s] = t, d = at(x, y), ind = indoors(x, y); if (d >= 0 && !ind) continue; if (beds.some((b) => inPoly(t, b))) { keep.bed = (keep.bed || 0) + 1; continue; }
  let to = null;
  for (const need of s * 16 > 15 ? [0.5, 0.3, 0.12] : [0.35, 0.12]) for (let r = 0.2; r <= (/hemlock/.test(t[4]) ? 4 : 1.5) + need && !to; r += 0.1) { let best = need; for (let k = 0; k < 48; k++) { const X = x + Math.cos(k * 0.1309) * r, Y = y + Math.sin(k * 0.1309) * r, e = at(X, Y); if (e >= best && !indoors(X, Y)) { best = e; to = [X, Y]; } } }
  const lot = data.areas.some((a) => a.t === 'parking' && inPoly(t, a.o)), wood = data.areas.some((a) => a.t === 'paved' && inPoly(t, a.o)); let v;
  if (to) { move.push([x, y, r1(to[0]), r1(to[1])]); v = 'move'; } else if (!ind && lot) { keep.lot = (keep.lot || 0) + 1; v = 'lot'; } else if (!ind && wood) { keep.wood = (keep.wood || 0) + 1; v = 'wood'; } else { drop.push([x, y]); v = 'drop'; }
  if (x > -130 && x < 130 && y > -260 && y < 60) gq.push([v, x, y, (s * 16).toFixed(0), t[4] || '', to ? to.map(r1).join() : ''].join(' '));
}
fs.writeFileSync(process.env.OUT, JSON.stringify({ note: 'Surveyed trees that stood on paving, by plan position [m]. move: from x, y to x, y. drop: x, y. Made by tools/foliage/settle.mjs', move, drop }));
console.log('move', move.length, 'drop', drop.length, 'keep', keep); console.log(gq.join('\n')); console.log('drops', drop.map((d) => d.join()).join(' '));
