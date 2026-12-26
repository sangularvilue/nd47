import { BufferAttribute, ShapeUtils, Vector2 } from 'three';

// The simplified hoodie has two accidental closed borders inside otherwise
// solid panels. Keep all original corners (UVs, weights and fold deltas).
// Only consider unbranched loops entirely within one chest or back panel.
export function repairPanels(top) {
  if (top.H.name !== 'hoodie') return [];
  const { position, aK } = top.geo.attributes;
  const { waist, pit } = top.H.marks;
  const source = top.ix[2].array;
  const edges = new Map();
  for (let i = 0; i < source.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = source[i + j],
        b = source[i + ((j + 1) % 3)];
      if (!edges.delete(b * position.count + a)) edges.set(a * position.count + b, [a, b]);
    }
  }
  const next = new Map(),
    degree = new Map();
  for (const [a, b] of edges.values()) {
    next.set(a, b);
    for (const i of [a, b]) degree.set(i, (degree.get(i) || 0) + 1);
  }
  const extra = [],
    patches = [];
  for (const start of next.keys()) {
    const loop = [];
    let i = start;
    while (next.has(i) && degree.get(i) === 2) {
      loop.push(i);
      i = next.get(i);
      next.delete(loop.at(-1));
    }
    if (i !== start || loop.length < 3) continue;
    const side = Math.sign(position.getZ(start));
    if (
      !loop.every(
        (k) =>
          aK.getX(k) === 1 &&
          position.getY(k) > waist &&
          position.getY(k) < pit &&
          side * position.getZ(k) > 0.04,
      )
    )
      continue;
    const points = loop.map((k) => new Vector2(position.getX(k), position.getY(k)));
    const area = ShapeUtils.area(points);
    if (Math.abs(area) < 1e-5) continue;
    const fill = ShapeUtils.triangulateShape(points, []);
    if (fill.length !== loop.length - 2) throw Error('Invalid hoodie border');
    // Earcut emits CCW triangles. The new boundary must oppose the old one.
    for (const [a, b, c] of fill) extra.push(loop[a], loop[area > 0 ? c : b], loop[area > 0 ? b : c]);
    patches.push({ panel: side > 0 ? 'front' : 'back', triangles: fill.length });
  }
  if (extra.length) {
    const ix = new source.constructor(source.length + extra.length);
    ix.set(source);
    ix.set(extra, source.length);
    top.ix[2] = new BufferAttribute(ix, 1);
    top.H.tris[2] = ix.length / 3;
  }
  return patches;
}
