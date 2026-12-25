import { smooth } from './performance.mjs';

// The contact solver closes the centre. Near full closure also seal the
// flanks, where the upper can diverge from the lower by a fraction of a mm.
// The ICT jaw response separates lower-lip vertices from the opposing surface.
export function lipContact(asset) {
  const landmarks = [6216, 6470, 5711, 5966].map((k) => asset.src.indexOf(k) * 3 + 1);
  if (landmarks.some((i) => i < 0)) throw Error('Missing ICT lip landmarks');
  const [upperL, lowerL, upperR, lowerR] = landmarks;
  const region = [];
  asset.jawOpen$.forEach((id, i) => {
    if (asset.src[id] >= 11248) return;
    const index = id * 3;
    const x = asset.pos[index];
    const weight =
      smooth(0.012, 0.028, -asset.jawOpen[3 * i + 1] * 0.00001) *
      smooth(0.023, 0.016, Math.abs(x)) *
      smooth(0.012, 0.003, Math.abs(asset.pos[index + 1] + 0.072)) *
      smooth(0.016, 0.027, asset.pos[index + 2]);
    if (weight > 0) region.push([index + 1, weight, x < 0, smooth(0, 0.009, Math.abs(x))]);
  });
  const lift = (gap) => Math.max(0, Math.min(0.0007, gap + 0.00006));
  return (positions, seal) => {
    const contact = smooth(0.65, 0.98, seal ?? 0);
    if (!contact) return;
    const left = lift(positions[upperL] - positions[lowerL]);
    const right = lift(positions[upperR] - positions[lowerR]);
    for (const [index, weight, isRight, flank] of region) {
      positions[index] += contact * weight * (0.000065 + flank * (isRight ? right : left));
    }
  };
}
