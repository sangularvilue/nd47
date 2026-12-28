import { smooth } from './performance.mjs';

function bell(x, y, centerX, centerY, width, height) {
  return Math.exp(-(((x - centerX) / width) ** 2 + ((y - centerY) / height) ** 2));
}

// Bind age regions to the source scan so identity edits and UV splits keep
// the deformations on the same skin. Apply the offsets in shaped metres.
export function ageFace(asset, neutral, maturity) {
  if (!(maturity > 0)) return null;
  const folds = [];
  const age = Math.min(1, maturity);
  const cavity = new Set();
  for (let j = asset.groups.skin; j < asset.groups.skin + asset.groups.cavity; j++) {
    cavity.add(asset.src[asset.ix[j]]);
  }

  for (let i = 0; i < asset.src.length; i++) {
    if (asset.src[i] >= 11248 || cavity.has(asset.src[i])) continue;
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
      smooth(0.024, 0.030, x) * smooth(0.058, 0.047, x) *
      smooth(-0.009, 0.011, z);
    const bag = underEye * bell(x, y, 0.036, -0.014, 0.013, 0.0065);
    const tearTrough = underEye * bell(x, y, 0.031, -0.021, 0.011, 0.0055);

    // Use millimetres for anatomical distances. Keep the eye margins and
    // central lip seal free, even at full maturity. Anchor all regions to
    // the rest scan so they follow expressions and the different identities.
    const u = x * 1000, v = -y * 1000, w = z * 1000;
    const front = smooth(-32, 5, w);
    const hood = bell(u, v, 39, -14, 21, 10) * smooth(7, 21, -v) * front;
    const nose = bell(u, v, 0, 37, 19, 20) * smooth(24, 45, w) * smooth(60, 46, v);
    const hollow = bell(u, v, 55, 54, 17, 18) * smooth(-38, 2, w);
    const fallen = bell(u, v, 42, 88, 19, 22) * smooth(22, 36, u) * smooth(-49, -12, w);
    // Spread the descending tissue past the corner of the mouth. A narrow
    // inward trough here cuts a vertical notch into both ends of the lip.
    const corner = bell(u, v, 35, 78, 15, 16) * smooth(18, 34, u) * front;
    const furrow = bell(u, v, 29 + 0.38 * (v - 72), 83, 7.2, 12) * front;
    const pouch = bell(Math.max(16, u), v, 16, 115, 29, 19) * smooth(-52, -18, w);
    const eyeSeal = smooth(7.5, 14, Math.abs(v)) + smooth(21, 13, u);
    const lipSeal = Math.max(smooth(25, 37, u), smooth(5, 15, Math.abs(v - 71)));
    // Roll the exposed lips inward toward the seal. Fade before the
    // mouth lining and the moist margin of the lips.
    const lip = smooth(28, 36, w) * smooth(26, 12, u) *
      smooth(2.3, 7, Math.abs(v - 71)) * smooth(17, 9, Math.abs(v - 71));
    const throat = bell(u, v, 0, 124, 31, 21) * smooth(-56, -14, w);
    const browPad = bell(u, v, 31, -22, 24, 11) * front;
    const frown = bell(u, v, 8 + 0.13 * (-v - 20), -24, 3.7, 14) * front;
    const arch = v + 0.0028 * u * u;
    const forehead = front * smooth(56, 28, u) * smooth(-24, -39, v) *
      Math.sin((arch + 3 * Math.sin(u / 13)) * 0.50);
    const skin = smooth(150, 129, v) * smooth(-68, -49, v);
    const scale = age * skin * Math.min(1, eyeSeal) * lipSeal / 1000;
    neutral[k + 1] += age * 0.0012 * lip * Math.sign(v - 71);
    neutral[k + 2] -= age * 0.0011 * lip;
    neutral[k] += scale * side * (
      -1.8 * cheek - 3.9 * temple - 3.7 * hollow + 1.6 * jowl + 3.6 * fallen + 0.8 * nose
    );
    neutral[k + 1] -= scale * (
      4.7 * cheek + 2.1 * ridge + 1.1 * jowl + 0.6 * bag + 1.75 * hood +
      4.2 * nose + 7.2 * fallen + 1.4 * corner + 4.2 * pouch + 2.8 * throat + 0.55 * browPad
    );
    neutral[k + 2] += scale * (
      -4.6 * cheek - 2.7 * crease + 2.1 * ridge + 1.4 * fallen -
      2.6 * temple + 2.6 * bag - 1.7 * tearTrough + 0.95 * hood -
      2.1 * hollow - 0.72 * furrow + 1.2 * nose + 1.4 * pouch + 5.2 * throat + 0.8 * browPad - 0.12 * frown + 0.21 * forehead
    );

    // Leave the lid rim and lower face entirely to the contact solvers.
    // Blend across the midline instead of splitting the muscle at x = 0.
    if (v < -10 && v > -68 && front > 0 && u < 58) {
      const taper = smooth(-10, -17, v) * scale;
      folds.push([k + 2, smooth(-8, 8, side * u), smooth(15, 41, u),
        -1.28 * frown * taper, 0.49 * forehead * taper]);
    }
  }

  // Re-evaluate on freshly posed positions. No history is required to seek.
  return (dynamic, controls) => {
    const drive = (value) => smooth(0.012, 0.2, value || 0);
    const downL = drive(controls.browDown_L), downR = drive(controls.browDown_R);
    const innerL = drive(controls.browInnerUp_L), innerR = drive(controls.browInnerUp_R);
    const outerL = drive(controls.browOuterUp_L), outerR = drive(controls.browOuterUp_R);
    for (const [k, left, outer, vertical, horizontal] of folds) {
      const down = downR + left * (downL - downR);
      const inside = innerR + left * (innerL - innerR);
      const outside = outerR + left * (outerL - outerR);
      dynamic[k] += vertical * down + horizontal * (inside + outer * (outside - inside));
    }
  };
}
