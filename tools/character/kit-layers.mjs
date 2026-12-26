import { fitSleeves } from '../../src/character/nd47-kit/sleeves.mjs';
import { layerWaist, panelJoins } from '../../src/character/nd47-kit/layering.mjs';
import { countCrossings } from './intersections.mjs';
// Compare the actual moving triangles at the hem, including inside surfaces.
// Use root space for contact. Terrain gradients cannot bend a garment.
function layer(g, offset, deform) {
  const pos = Array.from({ length: g.H.verts }, (_, i) => deform(g, offset, i, true));
  const ix = g.ix[0].array;
  const out = [];
  for (let j = 0; j < ix.length; j += 3) {
    const a = pos[ix[j]],
      b = pos[ix[j + 1]],
      c = pos[ix[j + 2]];
    if (Math.max(a.y, b.y, c.y) > 0.64 && Math.min(a.y, b.y, c.y) < 1.2) {
      const tri = [a, b, c];
      tri.kind = g.geo.attributes.aK.getX(ix[j]);
      tri.trunk = tri.kind === 1;
      tri.cuff = tri.kind === 2 && ix.subarray(j, j + 3).every((i) => g.geo.attributes.aK.getZ(i) >= 0.82);
      out.push(tri);
    }
  }
  return { triangles: out, pos };
}
export function measure([top, bottom, skin], update, deform, p, palette) {
  const { joins } = panelJoins(top);
  const waistOnly = process.argv.includes('--waist-only');
  const fitted = !process.argv.includes('--unfitted');
  if (fitted) layerWaist(top, bottom, { waistOnly });
  const checks = [];
  const fit = fitSleeves(palette);
  const hz = Number(process.env.CLOTH_HZ ?? 4);
  if (!Number.isInteger(hz) || hz < 1 || hz > 240) throw Error('Invalid cloth sampling rate');
  for (let i = 0; i <= 11 * hz; i++) {
    update(i, hz, false);
    if (fitted && !waistOnly) fit(i / hz);
    const { triangles: hoodie, pos } = layer(top, 64, deform),
      jeans = layer(bottom, 32, deform).triangles;
    const intersections = countCrossings(jeans, hoodie);
    const hands = countCrossings(layer(skin, 0, deform).triangles, hoodie);
    const sleeves = countCrossings(
      hoodie.filter((t) => t.trunk),
      hoodie.filter((t) => t.kind === 2),
    );
    const gap = Math.max(0, ...joins.map(([a, b]) => pos[a].distanceTo(pos[b]) * 1000));
    if (!joins.length || !(gap < 0.1)) throw Error('Separated hoodie seam at ' + i / hz + 's');
    const report = {
      s: i / hz,
      pose: p.clip,
      joins: joins.length,
      maxGapMm: gap,
      jeansHoodie: intersections.length,
      skinHoodie: hands.length,
      jeansTrunk: intersections.filter((t) => t.trunk).length,
      skinTrunk: hands.filter((t) => t.trunk).length,
      skinAwayFromCuffs: hands.filter((t) => !t.cuff).length,
      sleeveTrunk: sleeves.length,
      sleeveBounds: sleeves.length
        ? ['x', 'y', 'z'].map((axis) => {
            const vals = sleeves.flat().map((v) => Math.round(v[axis] * 1000));
            return [Math.min(...vals), Math.max(...vals)];
          })
        : undefined,
    };
    if (intersections.length) {
      const points = intersections.flat();
      report.boundsMm = ['x', 'y', 'z'].map((axis) => {
        const values = points.map((v) => Math.round(1000 * v[axis]));
        return [Math.min(...values), Math.max(...values)];
      });
    }
    checks.push(report);
  }
  return checks;
}
