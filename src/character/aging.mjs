import { smooth } from './performance.mjs';

function bell(x, y, centerX, centerY, width, height) {
  return Math.exp(-(((x - centerX) / width) ** 2 + ((y - centerY) / height) ** 2));
}

// Bind age regions to the source scan so identity edits and UV splits keep
// the deformations on the same skin. Apply the offsets in shaped metres.
export function ageFace(asset, neutral, maturity) {
  if (!(maturity > 0)) return;
  const age = Math.min(1, maturity);

  for (let i = 0; i < asset.src.length; i++) {
    if (asset.src[i] >= 11248) continue;
    const k = 3 * i;
    const x = Math.abs(asset.pos[k]);
    const y = asset.pos[k + 1];
    const z = asset.pos[k + 2];
    const side = Math.sign(asset.pos[k]);
    const midface =
      smooth(0.021, 0.035, x) * smooth(0.079, 0.063, x) *
      smooth(-0.009, -0.019, y) * smooth(-0.069, -0.054, y) *
      smooth(-0.027, 0.004, z);
    const cheek = midface * bell(x, y, 0.049, -0.035, 0.017, 0.018);

    // Soften the transition from the nose to the descending cheek with
    // a shallow trough and a broader rise immediately to its outer side.
    const foldX = 0.019 + 0.43 * (-y - 0.038);
    const foldSkin =
      smooth(-0.034, -0.043, y) * smooth(-0.069, -0.060, y) *
      smooth(0.019, 0.025, x) * smooth(0.058, 0.044, x) *
      smooth(-0.005, 0.014, z);
    const crease = foldSkin * Math.exp(-(((x - foldX) / 0.0045) ** 2));
    const ridge = foldSkin * Math.exp(-(((x - foldX - 0.007) / 0.0075) ** 2));

    const jowl =
      bell(x, y, 0.049, -0.084, 0.015, 0.016) *
      smooth(0.034, 0.042, x) * smooth(0.077, 0.062, x) *
      smooth(-0.104, -0.091, y) * smooth(-0.060, -0.074, y) *
      smooth(-0.045, -0.017, z);
    const temple =
      bell(x, y, 0.066, 0.018, 0.015, 0.021) *
      smooth(0.051, 0.059, x) * smooth(-0.014, 0.002, y) *
      smooth(0.054, 0.037, y) * smooth(-0.049, -0.016, z);
    const underEye =
      smooth(-0.0075, -0.013, y) * smooth(-0.032, -0.023, y) *
      smooth(0.019, 0.026, x) * smooth(0.058, 0.047, x) *
      smooth(-0.009, 0.011, z);
    const bag = underEye * bell(x, y, 0.036, -0.014, 0.013, 0.0065);
    const tearTrough = underEye * bell(x, y, 0.031, -0.021, 0.011, 0.0055);

    neutral[k] += age * side * (-0.0008 * cheek - 0.0024 * temple + 0.0027 * jowl);
    neutral[k + 1] += age * (-0.0038 * cheek - 0.0011 * ridge - 0.0048 * jowl - 0.00035 * bag);
    neutral[k + 2] += age * (
      -0.0035 * cheek - 0.00185 * crease + 0.0014 * ridge +
      0.00115 * jowl - 0.0014 * temple + 0.00225 * bag - 0.00125 * tearTrough
    );
  }
}
