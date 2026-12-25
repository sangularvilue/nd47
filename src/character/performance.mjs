const clamp = (x) => Math.max(0, Math.min(1, x));
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const visemes = [
  ['AA AH AY AW AE', 0.52, 0.04, 0.12],
  ['AO OW OY', 0.36, 0.62, 0],
  ['UW UH W', 0.2, 0.82, 0],
  ['EH EY', 0.31, 0, 0.34],
  ['IH IY Y', 0.2, 0, 0.46],
  ['R ER', 0.21, 0.38, 0],
  ['SH CH JH ZH', 0.15, 0.47, 0.05],
  ['F V', 0.09, 0, 0.2],
  ['L D T N TH DH', 0.21, 0.04, 0.12],
  ['S Z', 0.1, 0, 0.25],
  ['P B M', 0, 0, 0],
  ['SIL', 0.015, 0, 0],
];
const shape = new Map(visemes.flatMap(([letters, ...s]) => letters.split(' ').map((k) => [k, s])));
export const extraControls = ['gazeX', 'gazeY', 'neckYaw', 'neckPitch', 'neckRoll', 'tongueLift'];
export function checkPerformance(c, keys) {
  if (
    !c ||
    c.version !== 1 ||
    c.rig !== 'human.v1' ||
    !Number.isFinite(c.duration) ||
    c.duration <= 0 ||
    !Array.isArray(c.phones) ||
    !c.tracks ||
    Array.isArray(c.tracks) ||
    typeof c.tracks !== 'object'
  )
    throw Error('Invalid performance');
  let end = 0;
  for (const [a, b, k] of c.phones) {
    if (
      !Number.isFinite(a) ||
      !Number.isFinite(b) ||
      a < end ||
      b <= a ||
      b > c.duration ||
      typeof k !== 'string'
    )
      throw Error('Invalid phone timing');
    end = b;
  }
  for (const [k, frames] of Object.entries(c.tracks)) {
    if (
      ![...keys.filter((k) => !k.startsWith('id')), ...extraControls].includes(k) ||
      !Array.isArray(frames) ||
      !frames.length
    )
      throw Error('Unknown or empty channel ' + k);
    let last = -1;
    for (const [t, v] of frames) {
      if (
        !Number.isFinite(t) ||
        t < 0 ||
        t > c.duration ||
        t <= last ||
        !Number.isFinite(v) ||
        v < (extraControls.slice(0, 5).includes(k) ? -1 : 0) ||
        v > 1
      )
        throw Error('Invalid key on ' + k);
      last = t;
    }
  }
  return c;
}
export function sample(clip, seconds, talk = true) {
  const t = ((seconds % clip.duration) + clip.duration) % clip.duration;
  let jaw = 0,
    round = 0,
    wide = 0,
    weight = 0,
    seal = 0,
    lip = 0,
    tongue = 0;
  if (talk)
    for (const [a, b, k] of clip.phones) {
      if (t < a - 0.115 || t > b + 0.06) continue;
      const w = smooth(a - 0.115, a + 0.006, t) * smooth(b + 0.06, b - 0.028, t);
      const [j, r, s] = shape.get(k) || [0.18, 0.04, 0.04];
      jaw += j * w;
      round += r * w;
      wide += s * w;
      weight += w;
      if (/^(M|B|P)$/.test(k))
        seal = Math.max(seal, smooth(a - 0.085, a - 0.014, t) * smooth(b + 0.035, b - 0.02, t));
      if (/^[FV]$/.test(k)) lip = Math.max(lip, w);
      if (/^(L|T|D|N|TH|DH)$/.test(k)) tongue = Math.max(tongue, w);
    }
  const div = Math.max(weight, 1),
    beat = Math.sin(2.17 * t + 0.75),
    stress = Math.sin(t * 4.7 - 0.36);
  let blink = 0;
  for (const at of [1.32, 2.63, 5.04, 8.96, 11.52, 14.27, 16.38]) {
    blink = Math.max(blink, smooth(at - 0.091, at, t) * smooth(at + 0.15, at + 0.021, t));
  }
  const values = {
    jawOpen: (jaw / div) * (1 - 0.87 * seal),
    mouthClose: 0.064 * seal,
    autoSeal: clip.tracks.mouthClose || clip.tracks.jawOpen ? 0 : seal,
    mouthPucker: (0.6 * round) / div,
    mouthFunnel: (0.46 * round) / div,
    mouthRollLower: lip * 0.42,
    tongueLift: tongue,
    gazeX: 0.08 * Math.tanh(10 * Math.sin(1.85 * t)) + 0.032 * Math.sin(4 * t),
    gazeY: -0.025 - 0.095 * smooth(1, 1.4, t) * smooth(2.96, 2.66, t),
    neckYaw: 0.075 * beat,
    neckPitch: 0.035 * stress + 0.021 * beat,
    neckRoll: 0.035 * Math.sin(t * 1.5),
  };
  for (const [s, f] of [
    ['L', 1],
    ['R', 0.84],
  ]) {
    Object.assign(values, {
      ['eyeBlink_' + s]: 0.085 + (s === 'L' ? 0.915 : 0.9) * blink,
      ['eyeSquint_' + s]: 0.1 * f,
      ['mouthStretch_' + s]: (wide / div) * f,
      ['mouthPress_' + s]: 0.27 * seal,
      ['cheekSquint_' + s]: 0.07 * (1 + beat) * f,
      ['browInnerUp_' + s]: 0.105 * (1 + stress) * f,
      ['browOuterUp_' + s]: 0.105 * (1 + beat) * f,
      ['mouthSmile_' + s]: 0.1 * (1 + beat) * f * (1 - seal),
      ['mouthUpperUp_' + s]: (0.15 * jaw) / div,
      ['mouthLowerDown_' + s]: (0.24 * jaw) / div,
    });
  }
  if (talk)
    for (const [key, keys] of Object.entries(clip.tracks)) {
      const i = keys.findIndex(([at]) => at >= t);
      if (i < 1) values[key] = keys[i === 0 ? 0 : keys.length - 1][1];
      else {
        const [a, v] = keys[i - 1],
          [b, w] = keys[i];
        values[key] = v + ((w - v) * (t - a)) / (b - a);
      }
    }
  return values;
}

// The relative vertical displacement is linear in this ICT shape basis. Solve
// for the remaining centre-lip gap after coarticulation and identity blending.
// Preserve authored jaw and mouth channels verbatim.
export function contactWeight(lip, id, strength, values) {
  if (!values.autoSeal || !lip?.mouthClose) return values.mouthClose;
  let gap = lip.rest + lip[id] * strength;
  for (const [key, delta] of Object.entries(lip)) if (key !== 'mouthClose') gap += delta * (values[key] || 0);
  const correction = clamp(-gap / lip.mouthClose);
  return values.mouthClose + (correction - values.mouthClose) * values.autoSeal;
}
