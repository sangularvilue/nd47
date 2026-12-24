// What the survey leaves out of the walks: the true widths of the main ones, and open concrete it does not draw (data/walks.json says where each comes from).
// Runs before anything is laid out, so that lamps, beds and walkers planned later see the same ground.
import { erase } from './front.js';

// South of the God Quad its hand-drawn floor wandered beside the survey's lines, so that walks came out double; the aerial shows one straight walk each.
const REDRAWN = [[-112, -350], [182, -350], [182, -186], [-53, -186], [-53, -286.5], [-112, -286.5]];

export function amend(data, maps, tags) {
  const W = tags.widths || {}, [x0, y0, x1, y1] = [-125, -363, 195, -173]; erase(maps, REDRAWN, 0);
  for (const r of data.roads) if (r.f) {
    const w = W[[...r.p[0], ...r.p.at(-1)].map((v) => v.toFixed(1)).join()], wide = w > r.w; if (wide) r.w = w;
    for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1]; if (wide || (r.t !== 'path' && Math.max(a[0], b[0]) > x0 && Math.min(a[0], b[0]) < x1 && Math.max(a[1], b[1]) > y0 && Math.min(a[1], b[1]) < y1)) maps.seg(0, a, b, r.w / 2); }
  }
  for (const z of tags.plazas || []) data.areas.push({ t: 'plaza', o: z.o, hl: z.hl, n: '' });
}
