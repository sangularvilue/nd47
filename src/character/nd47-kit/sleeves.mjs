// The authored Pal clips use trouser pockets. A long, closed hoodie front
// covers those pockets. Rotate the arm from the shoulder to rest outside.
// Keep sleeve, wrist and fingers on a single rigid transform in model space.
import { smooth } from '../performance.mjs';

export function fitSleeves({ R, state, bones }) {
  const arms = ['l', 'r'].map((side) => ({
    pivot: R.at('upperarm_' + side),
    offsets: R.H.bones.flatMap((name, i) =>
      name.endsWith('_' + side) && /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_/.test(name)
        ? [bones + i * 12]
        : [],
    ),
  }));
  function adjust({ pivot, offsets }, forward, outward) {
    const j = R.H.joints[pivot];
    const o = bones + pivot * 12;
    const anchor = (k) =>
      j[0] * state[o + k] + j[1] * state[o + k + 1] + j[2] * state[o + k + 2] + state[o + k + 3];
    const x = anchor(0),
      y = anchor(4),
      z = anchor(8);
    const a = Math.cos(forward),
      b = Math.sin(forward);
    const c = Math.cos(outward),
      d = Math.sin(outward);
    for (const offset of offsets) {
      for (let k = 0; k < 4; k++) {
        const i = offset + k;
        const X = state[i] - (k === 3 ? x : 0);
        const Y = state[i + 4] - (k === 3 ? y : 0);
        const Z = state[i + 8] - (k === 3 ? z : 0);
        const H = a * Y + b * Z;
        state[i] = c * X - d * H + (k === 3 ? x : 0);
        state[i + 4] = d * X + c * H + (k === 3 ? y : 0);
        state[i + 8] = -b * Y + a * Z + (k === 3 ? z : 0);
      }
    }
  }
  return (s) => {
    const right = 1 - smooth(6.1, 6.75, s),
      left = smooth(7.1, 8.1, s);
    adjust(arms[1], right * 0.28, -(0.16 + right * 0.014));
    adjust(arms[0], 0.061 + left * 0.285, 0.16 + left * 0.025);
  };
}
