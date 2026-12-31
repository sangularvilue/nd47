import { smooth } from './performance.mjs';

// Remove high-contrast embedded hairs from the ICT base colour before
// adding the actor's independent pore detail, markings and facial fibres.
// Sample the original pixels so coverage never depends on traversal order.
export function shave(data, width, beard, gray = 0) {
  const amount = stubbleLayers(beard, gray).lift;
  if (!amount) return;
  const source = data.slice();
  const scale = width / 1536;
  const stride = 4 * width;
  const step = Math.max(1, Math.round(3 * scale));
  const offsets = [4, -4, stride, -stride, stride + 4, stride - 4, -stride + 4, -stride - 4]
    .map(d => d * step);
  for (let row = Math.ceil(280 * scale); row < 846 * scale; row++) {
    const y = row / scale;
    for (let col = Math.ceil(56 * scale); col < 968 * scale; col++) {
      const x = Math.abs(col / scale - 512);
      const border = 492 + 65 * Math.min(1, x / 155) - Math.max(0, x - 155) * 0.97;
      if (y < border - 23) continue;
      // Preserve the nostrils, philtrum, vermilion and mouth lining.
      const upper = smooth(border - 23, border + 16, y);
      const lips = smooth(1, 1.13, Math.hypot(x / 132, (y - 581) / 76));
      const mask = amount * upper * lips * smooth(453, 397, x) * smooth(845, 786, y);
      if (mask === 0) continue;
      const i = row * stride + 4 * col;
      let best = i, second = i;
      for (const offset of offsets) {
        const j = i + offset;
        if (source[j + 1] > source[best + 1]) {
          second = best;
          best = j;
        } else if (source[j + 1] > source[second + 1]) second = j;
      }
      const blend = mask * smooth(4, 19, source[second + 1] - source[i + 1]);
      for (let c = 0; c < 3; c++) data[i + c] += blend * (source[second + c] - source[i + c]);
    }
  }
}

// Relative weight of the broad blue-grey shadow remaining in the diffuse
// scan. Use distance from the centre of the face in the 1536-wide chart.
// Never bleach vermilion or carry the correction into the throat or ears.
export function beardCast(u, y, vermilion) {
  if (u >= 392 || y <= 348 || y >= 892) return 0;
  const lipGuard = smooth(1, 1.18, Math.hypot(u / 121, (y - 581) / 77));
  const cheekEdge = 552 - 0.91 * Math.max(0, u - 155);
  const jaw = smooth(cheekEdge, cheekEdge + 70, y) * smooth(392, 326, u) * smooth(892, 790, y);
  const moustache = 0.48 * smooth(473, 489, y) * smooth(517, 505, y) * smooth(111, 77, u);
  return lipGuard * smooth(0.15, 0, vermilion) * Math.max(jaw, moustache);
}

// The albedo already includes short dark hairs. Fade that layer as the
// actor goes grey. Keep density and length on the independent fibre groom.
export function stubbleLayers(beard, gray) {
  const silver = gray / 100;
  const original = smooth(17, 0, beard);
  const lift = original + (1 - original) * 0.47 * silver;
  // The donor pigment contains another beard. Preserve fine luminance
  // without multiplying the donor's chroma by the number of fibres.
  const detail = 0.55 + 0.72 * (beard / 100) * (1 - 0.55 * silver);
  return { lift, detail, chroma: 1 - 0.74 * smooth(0, 28, beard) };
}
