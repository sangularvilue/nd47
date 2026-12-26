import { smooth } from '../performance.mjs';

// The hoodie drapes onto jeans in the source pose library. Blending a new
// pose can collapse the space between layers, especially around the pouch.
// Give the inner waistband compression and the ribbed hem extra ease. The
// material chart stays untouched, including seam duplicates and print UVs.
export function panelJoins(g) {
  const { position, aK } = g.geo.attributes;
  const groups = new Map();
  const joins = [];
  const shared = new Set();
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].join(',');
    const first = groups.get(key);
    if (first === undefined) groups.set(key, i);
    else if (aK.getX(i) !== aK.getX(first)) {
      joins.push([first, i]);
      shared.add(first);
      shared.add(i);
    }
  }
  return { joins, shared };
}
export function layerWaist(top, bottom, { waistOnly = false } = {}) {
  if (top?.H.name !== 'hoodie' || bottom?.H.name !== 'jeans') return;
  const y = top.H.marks.hem;
  for (const g of [bottom, top]) {
    const { position, aK, aR } = g.geo.attributes;
    const underarm = g === top && !waistOnly ? panelJoins(g).shared : null;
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
      let ease = 0;
      if (underarm && !underarm.has(i)) {
        const height = position.getY(i);
        const armpit = smooth(1.035, 1.16, height) * smooth(1.303, 1.2, height);
        const seam = smooth(0.101, 0.165, Math.abs(x)) * smooth(0.35, 0.25, Math.abs(x));
        // Compress the underside of the fleece near a lowered upper arm.
        const sleeve = aK.getX(i) === 2;
        ease = armpit * seam * (sleeve ? 0.014 : -0.014);
      }
      position.setX(i, x * (1 + k) + Math.sign(x) * ease);
      position.setZ(i, 0.015 + z * (1 + k));
    }
    position.needsUpdate = true;
  }
}
