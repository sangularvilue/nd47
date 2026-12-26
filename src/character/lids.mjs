import { smooth } from './performance.mjs';

// The ICT upper and lower landmarks are offset horizontally. Compare the
// two full lid edges at a common X instead of pinning mismatched points.
function profile(positions, edge, values, x) {
  const coord = (idx) => Math.abs(positions[edge[idx]]);
  if (x <= coord(0)) return values[0];
  for (let j = 1; j < edge.length; j++) {
    const a = coord(j - 1),
      b = coord(j);
    if (x <= b && b > a) return values[j - 1] + ((values[j] - values[j - 1]) * (x - a)) / (b - a);
  }
  return values.at(-1);
}

export function lidContact(asset) {
  // Only full topology preserves both continuous rims.
  const sides = ['L', 'R'].map((side) => {
    const offset = side === 'L' ? 2214 : 0;
    const top = Array.from({ length: 13 }, (_, j) => asset.src.indexOf(offset + 1533 + j) * 3);
    const bottom = Array.from({ length: 16 }, (_, j) => asset.src.indexOf(offset + 1523 - j) * 3);
    if ([...top, ...bottom].some((k) => k < 0)) throw Error('Missing ICT lid landmarks');
    const key = 'eyeBlink_' + side;
    const region = [];
    asset[key + '$'].forEach((id, i) => {
      const descent = -asset[key][3 * i + 1] * 0.00001;
      const weight = smooth(0.0018, 0.005, descent) * smooth(0.048, 0.038, Math.abs(asset.pos[3 * id]));
      if (weight > 0) region.push([3 * id, weight]);
    });
    return { key, top, bottom, region };
  });
  return (p, channels) => {
    for (const { key, top, bottom, region } of sides) {
      const blend = smooth(0.7, 0.94, channels[key] ?? 0);
      if (!blend) continue;
      const lower = bottom.map((k) => p[k + 1]);
      const drop = top.map((k) => {
        const margin = profile(p, bottom, lower, Math.abs(p[k]));
        return Math.min(0.0021, Math.max(0, p[k + 1] - margin + 0.00018));
      });
      // Move just beyond the lower margin and slightly forward to avoid
      // coincident surfaces. Keep the original blink's horizontal motion.
      for (const [k, weight] of region) {
        p[k + 1] -= blend * weight * profile(p, top, drop, Math.abs(p[k]));
        p[k + 2] += 0.00037 * blend * weight;
      }
    }
  };
}

// The supratarsal fold is compressed above the open eye and unfolds
// during a blink. Bind it in the scan chart, outside both contact rims.
export function lidFold(asset) {
  const fold = [];
  for (let i = 0; i < asset.src.length; i++) {
    if (asset.src[i] >= 11248) continue;
    const x = asset.uv[i * 2] * 1536 - 512;
    const y = (1 - asset.uv[i * 2 + 1]) * 1024;
    const q = (Math.abs(x) - 150) / 58;
    if (Math.abs(q) >= 1 || y < 231 || y > 275) continue;
    const dy = y - (258 + 5 * q * q + 1.2 * q);
    const crease = Math.exp(-((dy / 4.3) ** 2));
    const overhang = Math.exp(-(((dy + 6.7) / 6.8) ** 2));
    const width = smooth(1, 0.46, Math.abs(q));
    fold.push([
      3 * i,
      x < 0 ? 'eyeBlink_R' : 'eyeBlink_L',
      width * 0.00046 * overhang,
      width * (0.00042 * overhang - 0.00084 * crease),
    ]);
  }
  return (p, channels) => {
    for (const [k, key, drop, depth] of fold) {
      const tension = 1 - smooth(0.2, 0.84, channels[key] ?? 0);
      p[k + 1] -= drop * tension;
      p[k + 2] += depth * tension;
    }
  };
}
