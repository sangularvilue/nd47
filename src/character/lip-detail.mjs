// Editable shallow furrows in the original 1536 × 1024 ICT atlas, y down.
// The 1024-square normal chart uses these same coordinates without scaling.
export const lipBounds = Object.freeze({ x: 419, y: 500, width: 187, height: 168 });

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function randomStream(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function contours(x, upper) {
  const offset = Math.abs(x - 512);
  const outer = Math.sqrt(Math.max(0, 1 - (offset / 122) ** 2));
  const open = (offset / 94) ** 3;
  if (upper) {
    const bow = 9 * Math.exp(-(((offset - 27) / 14) ** 2));
    return [584 - 71 * outer - bow, 543 + 37 * open];
  }
  return [586 + 76 * outer, 624 - 41 * open];
}

// Alpha of a shallow cut at each pixel center, with thin primary strokes and
// shorter secondary strokes using the same upper and lower vermilion bands.
export function lipCreaseField({ seed = 42481, age = 0.38, youth = 0, strength = 1 } = {}) {
  const { x, y, width, height } = lipBounds;
  const valley = new Float32Array(width * height);
  const random = randomStream(seed);
  const depthScale = strength * (0.74 + 0.44 * age) * (1 - 0.28 * youth);
  for (const upper of [true, false]) {
    for (let offset = -87 + 3 * random(); offset < 87; offset += 2.1 + 5.7 * random()) {
      const center = 512 + offset;
      const [outer, inner] = contours(center, upper);
      const direction = upper ? 1 : -1;
      const band = Math.abs(inner - outer);
      const short = random() < 0.45;
      const start = outer + direction * band * (short ? 0.30 + 0.46 * random() : 0.08 + 0.32 * random());
      const end = start + direction * band * (short ? 0.15 + 0.26 * random() : 0.42 + 0.32 * random());
      const drift = (offset / 87) * (upper ? -3.8 : -6.7) + 5 * (random() - 0.5);
      const curve = 4.2 * (random() - 0.5);
      const sigma = (short ? 0.51 : 0.72) + 0.61 * random();
      const depth = (short ? 0.30 : 0.49) * (0.52 + 0.48 * random()) * depthScale;
      random(); // Reserved pigment draw keeps the original seeded stroke sequence.

      for (let row = Math.max(y, Math.floor(Math.min(start, end))); row < Math.min(y + height, Math.ceil(Math.max(start, end))); row++) {
        const v = row + 0.5;
        const t = (v - start) / (end - start);
        if (t <= 0 || t >= 1) continue;
        const taper = Math.sin(Math.PI * t);
        const line = center + drift * t + curve * taper;
        const spread = sigma * (0.67 + 0.33 * taper);
        for (let col = Math.max(x, Math.floor(line - 3 * sigma)); col < Math.min(x + width, Math.ceil(line + 3 * sigma)); col++) {
          const u = col + 0.5;
          const [edge, moist] = contours(u, upper);
          const mask =
            smooth(3, 9, direction * (v - edge)) *
            smooth(2, 7, direction * (moist - v)) *
            smooth(94, 62, Math.abs(u - 512));
          const amount = mask * depth * taper * Math.exp(-0.5 * ((u - line) / spread) ** 2);
          const index = (row - y) * width + col - x;
          valley[index] = Math.max(valley[index], amount);
        }
      }
    }
  }
  return { ...lipBounds, valley };
}

// skinMap and foldNormals read this one chart. Keep all other folds intact.
// Work directly in the CPU-backed chart to avoid a graphics readback.
export function paintLipCreases(context, field) {
  const { x, y, width, height, valley } = field;
  const patch = context.getImageData(x, y, width, height);
  for (let i = 0; i < valley.length; i++) {
    const k = 4 * i + 3;
    patch.data[k] += (255 - patch.data[k]) * valley[i];
  }
  context.putImageData(patch, x, y);
}

// Give the outward-facing lip a convex profile. The upper tubercle sits
// between two smaller lobes. The lower lip has paired pads. Distances in
// the common scan chart taper to zero before the moist contact surface.
export function lipProfile(asset, amount = 0) {
  if (!amount) return null;
  const offsets = [];
  for (let i = 0; i < asset.src.length; i++) {
    if (asset.src[i] >= 11248) continue;
    const u = Math.abs(asset.uv[i * 2] * 1536 - 512);
    const y = (1 - asset.uv[i * 2 + 1]) * 1024;
    if (u >= 116 || y < 475 || y > 700) continue;
    const upper = y < 583;
    const [edge, inside] = contours(512 + Math.min(90, u), upper);
    const sign = upper ? 1 : -1;
    const span = (inside - edge) * sign;
    const t = (y - edge) * sign / span;
    const guard = smooth(6, 18, (inside - y) * sign);
    const lobe = (c, w) => Math.exp(-(((u - c) / w) ** 2));
    const thickness = upper ? 0.82 + 0.43 * lobe(0, 15) + 0.32 * lobe(44, 20)
      : 0.94 + 0.46 * lobe(31, 25);
    const roll = guard * smooth(116, 75, u) * Math.exp(-(((t - 0.38) / 0.58) ** 2));
    if (roll > 0) offsets.push([i * 3, sign, roll * thickness * amount / 100000]);
  }
  return positions => {
    for (const [k, sign, depth] of offsets) {
      positions[k + 1] += sign * depth * 0.45;
      positions[k + 2] += depth;
    }
  };
}
