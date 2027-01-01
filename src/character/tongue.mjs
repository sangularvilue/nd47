import { smooth } from './performance.mjs';

// The same scalar performance can be baked into any human.v1 clip. Use
// seconds, including lead-in and release, independently of the render rate.
export function dentalReach(clip, strength = 1) {
  if (!(Number.isFinite(strength) && strength >= 0 && strength <= 1))
    throw Error('Invalid tongue reach');
  const events = clip.phones.filter(([, , phone]) => /^(TH|DH)$/.test(phone));
  const times = new Set([0, clip.duration]);
  for (const [a, b] of events) {
    for (let i = 0; i <= Math.ceil((b - a + 0.16) * 120); i++)
      times.add(Math.min(clip.duration, Math.max(0, +(a - 0.085 + i / 120).toFixed(6))));
  }
  return [...times].sort((a, b) => a - b).map(t => {
    let reach = 0;
    for (const [a, b, phone] of events) {
      const mid = (a + b) / 2;
      reach = Math.max(reach, (phone === 'TH' ? 1 : 0.93) *
        smooth(a - 0.085, mid, t) * smooth(b + 0.075, mid, t));
    }
    return [t, +(reach * strength).toFixed(6)];
  });
}

// Central incisors and tongue survive at Film and Studio. Work on posed
// positions so that jaw angle, tooth wear and the actor's scale are included.
export function tongueReachRig(source, rest) {
  const upper = [], lower = [], tongue = [];
  for (let i = 0; i < source.length; i++) {
    const id = source[i], k = i * 3;
    if (id >= 18067 && id <= 18218) upper.push(k);
    if (id >= 20263 && id <= 20434) lower.push(k);
    if (id < 16611 || id > 17038) continue;
    const tip = smooth(-0.006, 0.018, rest[k+2]) * smooth(0.008, 0.002, Math.abs(rest[k]));
    if (tip) tongue.push([k, tip]);
  }
  if (!(upper.length && lower.length && tongue.length)) return null;
  // Select a stable landmark once. Selecting the most forward vertex on
  // each frame would let the anchor jump as the blade rotates.
  const anchor = tongue.reduce((best, item) =>
    rest[item[0]+2] > rest[best[0]+2] ? item : best)[0];
  return (p, amount, seal = 0) => {
    if (!amount || seal >= 0.7) return;
    let top = Infinity, bottom = -Infinity, front = -Infinity;
    for (const k of upper) {
      top = Math.min(top, p[k+1]);
      front = Math.max(front, p[k+2]);
    }
    for (const k of lower) bottom = Math.max(bottom, p[k+1]);
    const gap = top - bottom;
    const drive = amount * smooth(0.7, 0, seal) * smooth(0.00035, 0.0022, gap);
    if (!drive) return;
    const center = (top + bottom) / 2;
    const tipY = p[anchor+1];
    let start = -Infinity;
    for (const [k] of tongue) start = Math.max(start, p[k+2]);
    const travel = Math.max(0, front - 0.0009 - start) * drive;
    for (const [k, weight] of tongue) {
      const y = p[k+1] - tipY;
      const depth = weight * Math.exp(-((y / 0.006) ** 2));
      p[k+2] += travel * depth;
      // Thin the blade as it enters the gap. Retain a rounded cross section.
      const squeeze = smooth(start - 0.006, start + 0.004, p[k+2]) * smooth(0, 0.35, drive) * smooth(0, 0.055, weight);
      p[k+1] += squeeze * (center + (gap * 0.36) * Math.tanh(y / 0.004) - p[k+1]);
    }
  };
}
