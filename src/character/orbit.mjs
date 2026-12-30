import { smooth } from './performance.mjs';

// ICT scan coordinates. Carry cheek compression into the lower lid and
// around the outer corner without moving either contact edge.
export function orbitalRig(asset, detail = 0) {
  if (!detail) return null;
  const sides = [[], []];
  const bell = t => Math.exp(-t * t);
  for (let i = 0; i < asset.src.length; i++) {
    if (asset.src[i] >= 11248) continue;
    const k = 3 * i;
    const u = Math.abs(asset.uv[2 * i] * 1536 - 512);
    const v = 1024 * (1 - asset.uv[2 * i + 1]);
    if (u < 98 || u > 253 || v < 238 || v > 414) continue;
    const q = (u - 154) / 60;
    const span = smooth(98, 133, u) * smooth(229, 183, u);
    const under = smooth(301, 313, v) * smooth(414, 379, v);
    const crease = v - (334 + 4 * q - 21 * q * q);
    const roll = under * span * bell((crease + 11) / 10);
    const hollow = under * span * bell(crease / 6.8);
    const cheek = under * bell((u - 178) / 42) * bell((v - 363) / 37);
    const hood = span * smooth(238, 254, v) * smooth(272, 258, v);
    const lateral = smooth(194, 215, u) * smooth(253, 224, u);
    const arc = v - (290 + 0.31 * (u - 205));
    const corner = lateral * bell(arc / 27);
    const furrow = lateral * (bell(arc / 4.8) + 0.6 * bell((arc + 0.50 * (u - 190)) / 4.2));
    if (!(roll || hollow || cheek || hood || corner)) continue;
    // Distances in millimetres at full contraction. Preserve the padded
    // lower lid while the cheek bunches beneath the orbital groove.
    sides[asset.pos[k] > 0 ? 0 : 1].push([
      k, 0.45 * cheek - 0.54 * corner,
      1.98 * cheek + 0.72 * roll + 0.58 * corner - 0.65 * hood,
      1.43 * cheek + 1.15 * roll - 0.69 * hollow + 0.48 * corner - 0.55 * furrow + 0.32 * hood,
    ]);
  }
  return (p, channels, strength = detail) => {
    if (!strength) return;
    for (const [i, side] of ['L', 'R'].entries()) {
      const raise = channels['cheekRaiser_' + side] ?? 0;
      const squint = channels['cheekSquint_' + side] ?? 0;
      const smile = channels['mouthSmile_' + side] ?? 0;
      const blink = channels['eyeBlink_' + side] ?? 0;
      const contraction = smooth(0.045, 0.66, 0.55 * raise + 0.30 * squint + 0.15 * smile);
      const weight = 0.00001 * strength * contraction * smooth(0.93, 0.35, blink);
      if (!weight) continue;
      const outward = i === 0 ? weight : -weight;
      for (const [k, x, y, z] of sides[i]) {
        p[k] += outward * x;
        p[k + 1] += weight * y;
        p[k + 2] += weight * z;
      }
    }
  };
}
