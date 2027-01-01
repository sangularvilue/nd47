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

// The modiolus beside each mouth corner pulls against the cheek when
// articulating. Bind in ICT rest space so contact points stay independent
// of facial proportions and of the order in which frames are evaluated.
export function speechRig(asset, detail = 0) {
  if (!detail) return null;
  const sides = [[], []];
  for (let i = 0; i < asset.src.length; i++) {
    if (asset.src[i] >= 11248) continue;
    const k = 3 * i;
    const x = Math.abs(asset.pos[k]) * 1000;
    const y = asset.pos[k + 1] * 1000;
    const z = asset.pos[k + 2] * 1000;
    const skin = smooth(14, 24, x) * smooth(64, 50, x) *
      smooth(-99, -84, y) * smooth(-32, -48, y) * smooth(-4, 13, z);
    if (!skin) continue;
    const lobe = (cx, cy, w, h) => skin * Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2));
    const corner = lobe(26, -72, 12, 10);
    const hollow = lobe(37, -70, 14, 14);
    const pad = lobe(34, -56, 14, 12);
    const crease = lobe(28 - 0.44 * (y + 66), -66, 5, 11);
    sides[asset.pos[k] > 0 ? 0 : 1].push({ k, corner, hollow, pad, crease });
  }
  const scale = detail / 100000; // mm at full strength
  return (positions, values) => {
    const open = smooth(0.01, 0.29, values.jawOpen ?? 0);
    const round = clamp(1.3 * (values.mouthPucker ?? 0) + (values.mouthFunnel ?? 0));
    const release = 1 - smooth(0, 1, values.autoSeal ?? 0);
    for (const [i, side] of ['L', 'R'].entries()) {
      const spread = clamp(2.4 * (values['mouthStretch_' + side] ?? 0) +
        1.3 * (values['mouthDimple_' + side] ?? 0));
      const pull = spread * (1 - round);
      const lift = pull * (0.55 + 0.45 * clamp(2 * (values['mouthSmile_' + side] ?? 0)));
      if (!release || !(open || round || pull)) continue;
      const sign = i ? -1 : 1;
      for (const { k, corner, hollow, pad, crease } of sides[i]) {
        positions[k] += scale * release * sign *
          ((1.7 * pull - 1.55 * round) * corner - 0.65 * open * hollow);
        positions[k + 1] += scale * release *
          ((1.7 * lift - 0.65 * open) * corner + 1.2 * lift * pad - 1.35 * open * hollow);
        positions[k + 2] += scale * release *
          ((1.55 * round - 0.8 * pull) * corner - 1.35 * open * hollow +
            1.25 * lift * pad - (1.15 * pull + 0.55 * round) * crease);
      }
    }
  };
}
