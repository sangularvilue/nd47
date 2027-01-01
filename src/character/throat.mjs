import { smooth } from './performance.mjs';

// Coordinates are in the collar frame, +Z toward the chin. The lower
// attachments stay on the chest while the upper ones follow the skull.
export function throatProfile(recipe, youth) {
  const definition = (1 - youth) * (0.66 + 0.39 * smooth(18, 50, recipe.muscle) -
    0.43 * smooth(13, 40, recipe.fat));
  const bell = x => Math.exp(-x * x);
  return (p, clearance, depth, turn, tilt, jaw) => {
    if (clearance <= 0.008 || depth <= 0.137 || p.z <= 0 || !definition) return;
    const radius = Math.hypot(p.x, p.z);
    const skin = smooth(0.008, 0.021, clearance) * smooth(0.137, 0.157, depth) *
      smooth(0.13, 0.48, p.z / radius);
    if (!skin) return;
    const side = Math.sign(p.x);
    const height = smooth(-0.006, 0.065, p.y);
    const axis = Math.atan2(p.x, p.z) - turn * height;
    const tension = Math.max(-1, Math.min(1, -side * (4 * turn + 2 * tilt)));
    // The paired sternocleidomastoids diverge toward the ears. A softer
    // valley flanks each belly. The larynx slides up with jaw closure.
    const band = Math.abs(axis) - (0.27 + 0.81 * height);
    const ridge = (3.0 + 1.5 * tension) * bell(band / 0.19);
    const valley = 1.9 * bell((band - 0.29) / 0.24);
    const throat = bell(axis / 0.23) * (3.6 * bell((p.y - 0.021 + jaw * 0.008) / 0.012)
      - 2.0 * bell((p.y - 0.008) / 0.009));
    const gain = 1 + 0.001 * definition * skin * (ridge - valley + throat) / radius;
    p.x *= gain;
    p.z *= gain;
  };
}
