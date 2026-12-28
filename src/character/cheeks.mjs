import { smooth } from './performance.mjs';

// Bind to the source scan so the expression follows the same skin across
// identities and reduced meshes, including vertices split at a UV seam.
export function cheekRig(asset, detail = 0) {
  const amount = detail / 100;
  if (!amount) return null;

  const sides = [[], []];
  for (let i = 0; i < asset.src.length; i++) {
    if (asset.src[i] >= 11248) continue;
    const k = i * 3;
    const x = Math.abs(asset.pos[k]);
    const y = asset.pos[k + 1];
    const z = asset.pos[k + 2];
    const skin =
      smooth(-0.022, -0.031, y) *
      smooth(-0.078, -0.056, y) *
      smooth(-0.014, 0.005, z);
    const sideOfMouth = smooth(0.03, 0.039, x);
    const lipMargin = sideOfMouth + (1 - sideOfMouth) * smooth(-0.063, -0.054, y);
    const region = skin * lipMargin * smooth(0.016, 0.023, x) * smooth(0.073, 0.058, x);
    if (!region) continue;

    // The cheek pad lifts toward the cheekbone. The soft ridge beside the
    // nose-to-mouth groove is smaller and fades before the mouth corner.
    const pad = region * Math.exp(-(((x - 0.048) / 0.016) ** 2 + ((y + 0.039) / 0.016) ** 2));
    const offset = x - (0.022 + 0.48 * (-y - 0.044));
    const span = region * smooth(-0.034, -0.043, y) * smooth(-0.071, -0.056, y);
    const groove = span * Math.exp(-((offset / 0.0043) ** 2));
    const ridge = span * Math.exp(-(((offset - 0.007) / 0.007) ** 2));
    sides[asset.pos[k] > 0 ? 0 : 1].push({ k, pad, groove, ridge });
  }

  return (positions, channels) => {
    for (const [i, side] of ['L', 'R'].entries()) {
      const smile = channels['mouthSmile_' + side] ?? 0;
      const raise = channels['cheekRaiser_' + side] ?? 0;
      const stretch = channels['mouthStretch_' + side] ?? 0;
      const squint = channels['cheekSquint_' + side] ?? 0;
      const upper = channels['mouthUpperUp_' + side] ?? 0;
      const dimple = channels['mouthDimple_' + side] ?? 0;
      const lift = amount * clamp(0.53 * raise + 0.41 * smile + 0.19 * squint + 0.23 * stretch);
      const fold = amount * clamp(0.56 * smile + 0.32 * raise + 0.26 * stretch + 0.24 * upper + 0.15 * dimple);
      if (!lift && !fold) continue;

      const sign = i === 0 ? 1 : -1;
      for (const { k, pad, groove, ridge } of sides[i]) {
        positions[k] += sign * (0.00068 * lift * pad + 0.00023 * fold * ridge);
        positions[k + 1] += 0.0017 * lift * pad + 0.00036 * fold * ridge;
        positions[k + 2] += 0.00128 * lift * pad + fold * (0.00065 * ridge - 0.00093 * groove);
      }
    }
  };
}

function clamp(value) {
  return Math.min(1, Math.max(0, value));
}
