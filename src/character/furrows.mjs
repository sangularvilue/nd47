// Signed relief on the left square of the 1536 × 1024 ICT chart. Each
// depression has soft, unequal banks. No illumination is painted into it.
import { rng } from '../people2/outfit.js';

const side = 1024;
export function furrows(identity) {
  const seed = [...identity].reduce((s, c) => Math.imul(s ^ c.charCodeAt(0), 16777619), 2153);
  const random = rng(seed);
  const between = (a, b) => a + random() * (b - a);
  const field = new Float32Array(side * side);
  // Parameterize by the dominant axis so the width does not depend on how
  // densely a stroke is sampled. Taper and interrupt the valley along its run.
  function groove(x, y, dx, dy, bow, width, depth, noise = 1) {
    const vertical = Math.abs(dy) > Math.abs(dx);
    const start = vertical ? y : x,
      length = vertical ? dy : dx;
    const p = between(0, 6.28),
      q = between(0, 6.28);
    const frequency = between(12, 21);
    const slope = Math.hypot(dx, dy) / Math.abs(length);
    for (let i = Math.ceil(Math.min(start, start + length)); i <= Math.max(start, start + length); i++) {
      const t = Math.max(0, Math.min(1, (i - start) / length));
      const arch = Math.sin(Math.PI * t);
      const drift =
        noise *
        (1.62 * Math.sin(p + t * frequency) + 0.59 * Math.sin(q + t * 39) + 0.24 * Math.sin(p + t * 83));
      const center = (vertical ? x + t * dx : y + t * dy) + arch * (bow + drift);
      const w = width * slope * (0.58 + 0.42 * arch) * (1 + 0.14 * Math.sin(q + 24 * t));
      // Broad displaced skin carries the form. Allow only sections of the
      // fold to pinch sharply, with the pinch fading in and out along it.
      const pinch = 0.5 + 0.5 * Math.sin(q + 12 * t + 1.25 * Math.sin(p + t * 21));
      const a = depth * arch ** 0.81 * (0.72 + 0.31 * Math.sin(p + 19 * t) + 0.14 * Math.cos(q + t * 68));
      for (let j = Math.ceil(center - w * 5); j <= center + w * 5; j++) {
        const d = (j - center) / w;
        const valley = Math.exp(-d * d);
        const bank = 0.34 * Math.exp(-(((d - 1.8) / 1.46) ** 2)) + 0.15 * Math.exp(-(((d + 1.6) / 1.1) ** 2));
        const roll = Math.exp(-0.29 * d * d) - 0.49 * Math.exp(-0.32 * (d - 2.65) ** 2);
        const profile = y < 250
          ? 0.46 * roll + (0.06 + 0.31 * pinch ** 2) * (valley - bank)
          : 0.67 * roll + (0.12 + 0.47 * pinch) * (valley - bank);
        field[vertical ? i * side + j : j * side + i] += a * profile;
      }
    }
  }

  // Frontalis lines shorten toward the hairline and branch near the temples.
  for (let row = 0; row < 4; row++) {
    const x = between(318, 398),
      y = [98, 127, 145, 172][row] + between(-7, 7);
    const length = (512 - x) * 2 + between(-20, 30);
    groove(x, y, length, between(-9, 9), between(2, 10), between(1.6, 2.6), between(0.61, 1), 1.5);
    for (const u of [0, 0.58])
      groove(x + u * length, y + between(4, 12), length * between(0.15, 0.4), between(-9, 6), 3, 1, 0.39);
  }
  for (const sign of [-1, 1]) {
    const line = (x, y, dx, dy, bow, w, a, n) =>
      groove(512 + sign * x, y, sign * dx, dy, Math.abs(dx) < Math.abs(dy) ? sign * bow : bow, w, a, n);
    line(9, between(177, 198), 7, between(36, 59), between(-4, 6), 3.2, 0.52, 0.48);
    line(24, 192, 8, 41, -4, 2, 0.38, 0.4);
    // Orbital arc, then progressively finer lateral branches.
    line(80, 315, 132, -6, between(20, 27), 3.7, 0.68, 1);
    line(104, 329, 95, -6, between(16, 24), 1.77, 0.58, 0.91);
    line(115, 348, 89, -11, 11, 1.1, 0.35);
    for (let i = 0; i < 9; i++) {
      const rise = (i - 3) * 10 + between(-4, 4);
      const x = between(195, 213),
        y = 277 + 4 * i;
      line(x, y, between(54, 102), rise, between(-6, 5), between(0.95, 2.3), between(0.44, 1.04), 0.86);
      line(x + 35, y + rise * 0.44, between(23, 53), rise * 0.48 + between(-10, 10), 2, 1, 0.39);
    }
    // Perioral compression and the descending fold outside the mouth.
    line(92, 438, 52, 118, 9, 4.2, 0.69, 0.91);
    line(107, 457, 43, 95, 8, 2.6, 0.39);
    line(131, 566, 22, 112, 12, 3.05, 0.95, 1.4);
    line(139, 588, 29, 92, 8, 1.6, 0.62);
    for (let i = 0; i < 7; i++)
      line(
        20 + 13 * i,
        between(466, 493),
        between(-4, 13),
        between(23, 46),
        2,
        1.3,
        between(0.28, 0.66),
        0.56,
      );
    for (let i = 0; i < 22; i++) {
      const x = between(157, 261);
      line(
        x,
        between(372, 570),
        between(-10, 7),
        between(19, 68),
        between(-5, 5),
        between(0.75, 1.45),
        between(0.13, 0.46),
      );
    }
  }
  return field;
}

// Average cavity shading over the Game texel footprint. The raised banks
// affect the tangent surface only. Leave the other atlas charts intact.
export function shadeFurrows(pixels, width, field, amount) {
  const stride = 1536 / width;
  const height = Math.floor(side / stride);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < height; x++) {
      const k = 4 * (y * width + x);
      const start = (y * side + x) * stride;
      let depth = 0;
      for (let v = 0; v < stride; v++)
        for (let u = 0; u < stride; u++) depth += Math.max(0, field[start + side * v + u]);
      const shade = 1 - (0.00125 * amount * depth) / (stride * stride);
      for (let c = 0; c < 3; c++) pixels[k + c] *= shade;
    }
  }
}
