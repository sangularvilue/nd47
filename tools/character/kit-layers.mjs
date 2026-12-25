import { layerWaist } from '../../src/character/nd47-kit/layering.mjs';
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
      tri.trunk = g.geo.attributes.aK.getX(ix[j]) === 1;
      out.push(tri);
    }
  }
  return out;
}
export function measure([top, bottom, skin], update, deform, p) {
  if (!process.argv.includes('--unfitted')) layerWaist(top, bottom);
  const checks = [];
  for (let i = 0; i <= 44; i++) {
    update(i, 4, false);
    const hoodie = layer(top, 64, deform),
      jeans = layer(bottom, 32, deform);
    const intersections = countCrossings(jeans, hoodie);
    const hands = countCrossings(layer(skin, 0, deform), hoodie);
    const report = {
      s: i / 4,
      pose: p.clip,
      jeansHoodie: intersections.length,
      skinHoodie: hands.length,
      jeansTrunk: intersections.filter((t) => t.trunk).length,
      skinTrunk: hands.filter((t) => t.trunk).length,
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
