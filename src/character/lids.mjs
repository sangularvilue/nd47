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
