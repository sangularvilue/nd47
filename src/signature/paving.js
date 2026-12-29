// The ground against the aerial: concrete, asphalt and islands the survey does not have (signature/paving.data.js says where they come from).
// 'plaza' is laid as a square with joints, 'paved' is plain concrete, 'asphalt' joins the streets and lots without being a lot itself: nobody parks or grills on it.
import { inPoly } from '../geo.js';
import { PLAZA, PAVED, ASPHALT, ISLANDS } from './paving.data.js';

const ring = (s) => { const v = s.split(','), o = []; for (let i = 0; i < v.length; i += 2) o.push([v[i] / 10, v[i + 1] / 10]); return o; };

export function preparePaving(data) {
  if (data.paving) return; data.paving = true;
  for (const [t, l] of [['plaza', PLAZA], ['paved', PAVED], ['asphalt', ASPHALT]]) for (const [o, ...hl] of l) data.areas.push({ t, n: '', o: ring(o), hl: hl.map(ring) });
  // trees of the 2017 survey well inside asphalt laid since are gone; at an edge or in concrete they may stand in a pit
  const lots = data.areas.filter((a) => a.t === 'asphalt').map((a) => ({ a, b: [Math.min(...a.o.map((p) => p[0])), Math.min(...a.o.map((p) => p[1])), Math.max(...a.o.map((p) => p[0])), Math.max(...a.o.map((p) => p[1]))] }));
  data.trees = data.trees.filter(([x, y]) => !lots.some(({ a, b }) => x > b[0] + 1 && x < b[2] - 1 && y > b[1] + 1 && y < b[3] - 1 && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => inPoly([x + i, y + j], a.o, a.hl))));
  for (const s of ISLANDS) { const o = ring(s), a = data.areas.find((q) => q.t === 'parking' && o.every((p) => inPoly(p, q.o))); if (a) (a.hl ||= []).push(o); }
}
