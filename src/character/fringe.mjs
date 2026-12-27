// A brush stroke selects a few nearby follicles on the side part. The root
// search and three cubic Bézier offsets are in head-local millimetres.
// Store no renderer-specific vertex IDs. The close and game ribbons grow
// from the same field, with fewer locks visible when the sampling is sparse.
const strokes = [
  [[-24, 60, 16], 12, [3, 8, 17], [18, -19, 19], [36, -9, 9]],
  [[-30, 57, 15], 3, [3, 4, 11], [-4, -12, 9], [4, -15, 14]],
  [[-10, 64, 16], 6, [13, 4, 13], [25, -9, 6], [34, -10, 3]],
  [[14, 61, 17], 9, [12, -7, 8], [18, 1, 3], [31, -17, -3]],
  [[-41, 52, 11], 5, [-7, 0, 5], [-5, -11, 7], [-10, -15, 4]],
];

export function fringe(guides, recipe) {
  const used = new Set();
  if (!recipe.wisps) return used;
  const fraction = Math.min(1, guides.length / 7520);
  const mirror = recipe.part > 0 ? -1 : 1;
  // Short cuts and stronger curls reduce the additional sweep.
  const length = Math.min(1, recipe.length / 5);
  const strength = (recipe.wisps / 100) * Math.min(1, (110 - recipe.curl) / 100);
  for (const [anchor, count, a, b, c] of strokes) {
    const root = [
      mirror * anchor[0],
      anchor[1] - 0.72 * recipe.hairline,
      anchor[2] + 0.42 * recipe.hairline,
    ];
    const candidates = [];
    for (let i = 0; i < guides.length; i++) {
      if (used.has(i)) continue;
      const p = guides[i];
      const dx = 1000 * p[0] - root[0];
      if (Math.abs(dx) >= 8) continue;
      const d = Math.hypot(dx, 1000 * p[1] - root[1], 1000 * p[2] - root[2]);
      if (d < 8) candidates.push({ i, d });
    }
    candidates.sort((a, b) => a.d - b.d);
    for (const { i } of candidates.slice(0, Math.round(count * fraction))) {
      used.add(i);
      const p = guides[i];
      const end = 0.93 + 0.07 * Math.sin(i * 327.16);
      for (let j = 1; j < p.length / 3; j++) {
        const t = (end * j) / (p.length / 3 - 1);
        for (let k = 0; k < 3; k++) {
          const base = p[k] * 1000;
          const control = 3 * (1 - t) ** 2 * t * a[k] + 3 * (1 - t) * t * t * b[k] + t ** 3 * c[k];
          const shift = t * (root[k] - base) * 0.56 + Math.sin(i * 98.2 + k * 2.4) * t * 1.25;
          const offset = length * (k === 0 ? mirror : 1) * control;
          const target = (base + offset + length * shift) / 1000;
          const at = 3 * j + k;
          p[at] = target * strength + p[at] * (1 - strength);
        }
      }
    }
  }
  return used;
}
