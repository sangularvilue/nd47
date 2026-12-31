import { smooth } from './performance.mjs';

// Rest-space masks follow the common topology. Sample before identity deltas
// so even a long nose cannot pull the mask off the nostril wings. The
// mouth, orbital rim and underside of the jaw stay outside the support.
export function sculptFace(a, neutral, r, youth) {
  const { cheekVolume = 0, chinDepth = 0, noseWidth = 0 } = r;
  if (!(cheekVolume || chinDepth || noseWidth)) return;
  const gain = (1 - 0.32 * youth) / 100;
  for (let i = 0; i < a.src.length; i++) {
    if (a.src[i] >= 11248) continue;
    const k = i * 3, x = a.pos[k], side = Math.abs(x), down = -a.pos[k + 1], z = a.pos[k + 2];
    if (down < 0.009 || down > 0.124 || z < -0.038) continue;
    // Buccal fat pad rounds forward and outward beneath the zygoma.
    const pad = cheekVolume * gain * smooth(0.016, 0.048, down) * smooth(0.099, 0.055, down) *
      smooth(0.029, 0.051, side) * smooth(-0.038, 0.003, z);
    const ala = noseWidth * gain * smooth(0.009, 0.033, down) * smooth(0.055, 0.044, down) *
      smooth(0.035, 0.018, side) * smooth(0.013, 0.032, z);
    const chin = chinDepth * gain * smooth(0.082, 0.102, down) * smooth(0.124, 0.109, down) *
      smooth(0.047, 0.012, side) * smooth(-0.008, 0.022, z);
    neutral[k] += Math.sign(x) * 0.0048 * pad + x * 0.23 * ala;
    neutral[k + 2] += 0.005 * pad + 0.0075 * chin;
  }
}

// Optional casting study. Exported recipes contain the actual slider values.
export const contours = {
  Reed:  [ 32,  46, -25],
  Ellis: [ 83, -32,  38],
  Lane:  [-68,  72, -58],
  Amara: [ 48,  22,  81],
  Mina:  [ 73, -53,  12],
  Soren: [-80,  63,  56],
  Celia: [ 54, -34, -52],
  Niko:  [-38,  27,  77],
  Imani: [-48, -31,  22],
  Tomas: [-55,  79, -36],
};
export function withContour(actor) {
  const [cheekVolume, chinDepth, noseWidth] = contours[actor.identity];
  return { ...actor, cheekVolume, chinDepth, noseWidth };
}
