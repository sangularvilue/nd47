import * as T from 'three';
import { rng } from '../people2/outfit.js';
import { smooth } from './performance.mjs';

// Shared frontal cap atlas. Radius 1 spans 6.125 mm on the eye.
// Keep the 0.406 pupil radius synchronized with eye_motion.py.
export function irisPixels(color, size = 512) {
  const random = rng(792),
    pixels = new Uint8ClampedArray(size * size * 4);
  const tint = new T.Color(color).toArray();
  const pigment = (channel) => 255 * (channel <= 0.0031308
    ? channel * 12.92
    : 1.055 * channel ** (1 / 2.4) - 0.055);
  const [red, green, blue] = tint.map(pigment);
  const table = (length) => Array.from({ length }, () => random() * 2 - 1);
  const broad = table(24),
    bundles = table(108),
    fibers = table(359),
    folds = table(17),
    edge = table(32);
  const tau = 2 * Math.PI;
  const sample = (values, turn) => {
    const where = (turn - Math.floor(turn)) * values.length;
    const index = Math.floor(where);
    const f = where - index;
    return T.MathUtils.lerp(values[index], values[(index + 1) % values.length], f * f * (3 - 2 * f));
  };
  const crypts = Array.from({ length: 23 }, () => ({
    turn: random(),
    radius: 0.53 + random() * 0.20,
    halfAngle: 0.0025 + random() * 0.0055,
    depth: 0.011 + random() * 0.039,
    tilt: (random() - 0.5) * 0.20,
    shade: 0.19 + random() * 0.22,
  }));
  const scleraEdge = [120, 109, 104];
  for (let y = 0; y < size; y++) {
    const dy = (y + 0.5) / (size / 2) - 1;
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / (size / 2) - 1;
      const radius = Math.hypot(dx, dy);
      const k = (y * size + x) * 4;
      pixels[k + 3] = 255;
      if (radius <= 0.40 || radius >= 1.03) {
        const fill = radius <= 0.40 ? [12, 10, 9] : scleraEdge;
        pixels[k] = fill[0];
        pixels[k + 1] = fill[1];
        pixels[k + 2] = fill[2];
        continue;
      }
      const turn = Math.atan2(dy, dx) / tau;
      const sector = sample(broad, turn);
      const bundleDirection = turn + 0.009 * sector * (radius - 0.67)
        + 0.0025 * Math.sin(turn * tau * 11 + radius * 11);
      const fibril = sample(fibers, bundleDirection + 0.002 * Math.sin(radius * 24 + turn * tau * 7));
      const bundle = sample(bundles, bundleDirection);
      const stroma = 1.05 + 0.14 * sector + 0.20 * bundle + 0.19 * fibril
        + 0.07 * fibril * Math.sin(radius * 37 + sector * 3);

      // The collarette is a broken, raised ridge around the pupil, with
      // local openings into the underlying stroma.
      const collar = 0.561 + 0.027 * sector + 0.012 * bundle;
      const ridge = Math.exp(-(((radius - collar) / 0.015) ** 2))
        * (0.32 + 0.28 * bundle + 0.16 * fibril);
      const inner = smooth(0.67, 0.46, radius);
      let recess = 0;
      let lip = 0;
      if (radius > 0.47 && radius < 0.79) {
        for (const crypt of crypts) {
          const dr = (radius - crypt.radius) / crypt.depth;
          if (Math.abs(dr) > 1.4) continue;
          const angle = turn - crypt.turn - (radius - crypt.radius) * crypt.tilt;
          const da = (angle - Math.round(angle)) / crypt.halfAngle;
          const contour = dr * dr + da * da * (1 + 0.55 * dr * dr);
          recess = Math.max(recess, crypt.shade * smooth(1.14, 0.22, contour));
          lip = Math.max(lip, 0.20 * smooth(1.7, 1.22, contour)
            * smooth(0.74, 1.18, contour) * smooth(0.8, -0.7, da));
        }
      }

      // Outer contraction furrows break into arcs at different radii.
      const arc = sample(folds, turn);
      const foldRadius = radius + 0.015 * sector + 0.006 * arc;
      const furrow = 0.09 * smooth(-0.4, 0.63, arc)
        * Math.exp(-(((foldRadius - 0.824) / 0.008) ** 2))
        + 0.075 * smooth(-0.33, 0.57, sample(folds, turn + 0.24))
        * Math.exp(-(((foldRadius - 0.881) / 0.007) ** 2));
      const rim = radius + 0.005 * sample(edge, turn) + 0.005 * sector;
      const limbus = 0.43 * smooth(0.865, 0.949, rim) + 0.16 * smooth(0.93, 0.974, rim);
      const outer = smooth(0.952, 1.012, rim);
      const pupil = smooth(0.406, 0.433, radius + 0.002 * bundle);
      const exposure = (stroma + ridge + lip - recess - furrow) * (1 - limbus)
        * (1 - 0.18 * inner);
      const warmth = (0.4 * inner + ridge) * (1 - limbus);
      pixels[k] = T.MathUtils.lerp(12, T.MathUtils.lerp(red * exposure + 13 * warmth, scleraEdge[0], outer), pupil);
      pixels[k + 1] = T.MathUtils.lerp(10, T.MathUtils.lerp(green * exposure + 5 * warmth, scleraEdge[1], outer), pupil);
      pixels[k + 2] = T.MathUtils.lerp(9, T.MathUtils.lerp(blue * exposure - 4 * warmth, scleraEdge[2], outer), pupil);
    }
  }
  return pixels;
}
