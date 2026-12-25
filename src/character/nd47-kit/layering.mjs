import { smooth } from '../performance.mjs';

// The hoodie drapes onto jeans in the source pose library. Blending a new
// pose can collapse the space between layers, especially around the pouch.
// Give the inner waistband compression and the ribbed hem extra ease. The
// material chart stays untouched, including seam duplicates and print UVs.
export function layerWaist(top, bottom) {
  if (top?.H.name !== 'hoodie' || bottom?.H.name !== 'jeans') return;
  const y = top.H.marks.hem;
  for (const g of [bottom, top]) {
    const { position, aK, aR } = g.geo.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        z = position.getZ(i) - 0.015;
      const h = aR.getZ(i) - y;
      let d;
      if (g === bottom) d = -0.014 * smooth(-0.136, 0.037, h);
      else
        d =
          0.009 *
          smooth(0.255, 0.083, h) *
          smooth(0.26, 0.19, Math.abs(aR.getX(i))) *
          smooth(1.8, 1, aK.getX(i));
      const k = d / Math.max(0.09, Math.hypot(x, z));
      position.setX(i, x * (1 + k));
      position.setZ(i, 0.015 + z * (1 + k));
    }
    position.needsUpdate = true;
  }
}
