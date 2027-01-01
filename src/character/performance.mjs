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
export const extraControls = [
  'gazeX',
  'gazeY',
  'neckYaw',
  'neckPitch',
  'neckRoll',
  'torsoYaw',
  'tongueLift',
  'tongueReach',
  'chestLift',
  'jawOffset',
  'incisorContact',
];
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
  if (c.delivery !== undefined) {
    const d = c.delivery;
    if (
      !d ||
      (d.releaseFricatives !== undefined && typeof d.releaseFricatives !== 'boolean') ||
      (d.focus !== undefined &&
        (!Array.isArray(d.focus) ||
          d.focus.length < 2 ||
          !d.focus.every(
            (row, i) =>
              Array.isArray(row) &&
              row.length === 3 &&
              row.every(Number.isFinite) &&
              row[0] >= 0 &&
              row[0] <= c.duration &&
              (!i || row[0] > d.focus[i - 1][0]) &&
              Math.abs(row[1]) <= 1 &&
              Math.abs(row[2]) <= 1,
          ))) ||
      [d.eyeKeys, d.eyeAdjustments].some((keys) => keys !== undefined &&
        (!Array.isArray(keys) ||
          !keys.length ||
          !keys.every(
            (row, i) =>
              Array.isArray(row) &&
              row.length === 4 &&
              row.every(Number.isFinite) &&
              row[0] >= 0 &&
              row[0] < c.duration &&
              (!i || row[0] > keys[i - 1][0]) &&
              Math.abs(row[1]) <= 0.25 &&
              Math.abs(row[2]) <= 0.25 &&
              row[3] >= 0 &&
              row[3] <= 1,
          ))) ||
      !Array.isArray(d.energy) ||
      (d.articulationMix !== undefined &&
        (!Number.isFinite(d.articulationMix) || d.articulationMix < 0 || d.articulationMix > 1)) ||
      (d.restraint !== undefined &&
        (!d.inflection || !Number.isFinite(d.restraint) || d.restraint < 0 || d.restraint > 1)) ||
      (d.phrasing !== undefined &&
        (!d.inflection || !Number.isFinite(d.phrasing) || d.phrasing < 0 || d.phrasing > 1)) ||
      (d.inflection !== undefined &&
        (!Array.isArray(d.inflection) ||
          d.inflection.length !== d.energy.length ||
          !d.inflection.every((v) => Number.isFinite(v) && Math.abs(v) <= 1))) ||
      !Array.isArray(d.beats) ||
      !Array.isArray(d.blinks) ||
      d.energy.length !== Math.ceil(c.duration * 25 - 1e-8) ||
      !d.energy.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) ||
      !d.blinks.every(
        (v, i) => Number.isFinite(v) && v >= 0 && v <= c.duration && (!i || v > d.blinks[i - 1]),
      ) ||
      d.beats.length < 2 ||
      !d.beats.every(
        (row, i) =>
          Array.isArray(row) &&
          row.length === 8 &&
          row.every(Number.isFinite) &&
          (i === 0 ? row[0] === 0 : row[0] > d.beats[i - 1][0]) &&
          row.slice(1, 6).every((v) => Math.abs(v) <= 1) &&
          row.slice(6).every((v) => v >= 0 && v <= 1),
      ) ||
      d.beats.at(-1)[0] !== c.duration
    )
      throw Error('Invalid delivery cues');
  }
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
        v < (extraControls.includes(k) && !['tongueLift', 'tongueReach', 'chestLift', 'incisorContact'].includes(k) ? -1 : 0) ||
        v > 1
      )
        throw Error('Invalid key on ' + k);
      last = t;
    }
  }
  if (c.targets !== undefined) {
    if (!c.targets || Array.isArray(c.targets) || typeof c.targets !== 'object')
      throw Error('Invalid targets');
    for (const [name, track] of Object.entries(c.targets)) {
      if (!['hand_l', 'hand_r'].includes(name) || !Array.isArray(track) || !track.length)
        throw Error('Unknown or empty target ' + name);
      let previous = -1;
      for (const frame of track) {
        if (
          !Array.isArray(frame) ||
          frame.length !== 4 ||
          !frame.every(Number.isFinite) ||
          frame[0] < 0 ||
          frame[0] > c.duration ||
          frame[0] <= previous ||
          frame.slice(1).some((v) => Math.abs(v) > 3)
        )
          throw Error('Invalid target key on ' + name);
        previous = frame[0];
      }
    }
  }
  return c;
}
// Dense recorded tracks can span many thousands of samples. Search by
// time so a seek near the end costs the same as one near the beginning.
function keyIndex(keys, t) {
  let lo = 0,
    hi = keys.length;
  while (lo < hi) {
    const m = Math.floor((lo + hi) / 2);
    if (keys[m][0] < t) lo = m + 1;
    else hi = m;
  }
  return lo === keys.length ? -1 : lo;
}
// Short corrections to the authored eyeline. Return to the underlying
// performance between groups of keys instead of holding edits indefinitely.
export function eyeOffset(keys, t) {
  if (!keys?.length) return [0, 0, 0];
  const j = keyIndex(keys, t);
  let a = j < 0 ? keys.at(-1) : keys[j - 1];
  let b = keys[j];
  if (a && b && b[0] - a[0] > 0.35) {
    if (t - a[0] <= 0.125) b = undefined;
    else a = undefined;
  }
  if (!a) a = [b[0] - 0.083, 0, 0, 0];
  if (!b) b = [a[0] + 0.125, 0, 0, 0];
  const f = smooth(a[0], b[0], t);
  return [1, 2, 3].map((k) => (1 - f) * a[k] + f * b[k]);
}

function sampleCue(curve, t) {
  const index = Math.max(0, Math.min(curve.length - 1, t * 25));
  const k = Math.floor(index);
  return curve[k] + (index - k) * ((curve[k + 1] ?? curve[k]) - curve[k]);
}

// Carry a syllable into the cheeks after the lips have already moved
// to its next consonant. Sample a fixed window for repeatable random seeks.
function phrase(voice, t, pitch, smile, roll, seal, rounded, values) {
  const strength = voice.phrasing;
  const energy = (delta) => sampleCue(voice.energy, t + delta);
  const sustained =
    0.18 * energy(-0.196) +
    0.32 * energy(-0.119) +
    0.29 * energy(-0.051) +
    0.16 * energy(0.02) +
    0.05 * energy(0.073);
  const attack = Math.max(0, energy(0.048) - energy(-0.08));
  const rise = sampleCue(pitch, t + 0.067) - sampleCue(pitch, t - 0.101);
  const release = sampleCue(pitch, t - 0.092);
  const emphasis = strength * sustained * (0.38 + 0.62 * Math.abs(release));
  const grin = strength * smile * (0.54 + sustained);
  const freedom = (1 - seal) * (1 - rounded);
  // An M, B or P closes the lips without relaxing the cheek pads.
  // Preserve the underlying smile while the lip solver holds the centre.
  const held = strength * seal * smile * smooth(0.075, 0.17, smile);
  const bias = Math.max(-0.55, Math.min(0.55, 4 * roll + 0.32 * release + 0.18));
  const shift = (0.105 * emphasis + 0.19 * grin) * bias;
  // Move the mandible with the cheeks without prying apart a lip seal.
  values.jawLeft += Math.max(0, shift) * freedom;
  values.jawRight += Math.max(0, -shift) * freedom;
  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const lead = 1 + sign * bias;
    const tighten = (0.29 * emphasis + 0.51 * grin) * lead;
    const add = (name, weight) => {
      const key = name + '_' + side;
      values[key] = clamp((values[key] || 0) + weight);
    };
    const open = 1 - values['eyeBlink_' + side];
    add('cheekRaiser', tighten + held * 1.07 * lead);
    add('cheekSquint', 0.61 * tighten + 0.52 * held * lead);
    add('eyeSquint', 0.34 * tighten * open);
    add('browDown', strength * (0.075 * sustained + 0.17 * Math.max(0, -rise)) * (2 - lead));
    add('browOuterUp', strength * (0.11 * attack + 0.09 * Math.max(0, rise)) * lead);
    add('noseSneer', 0.18 * tighten * freedom);
    add('mouthDimple', 0.54 * tighten * freedom);
    // Keep the mouth corners attached to the lifted cheeks during a seal.
    // The smaller lateral bias keeps lip compression close to bilateral.
    add('mouthSmile', 0.61 * grin * lead * freedom + held * 1.16 * (1 + 0.36 * sign * bias));
    add('mouthUpperUp', 0.095 * tighten * freedom);
    add('mouthLowerDown', 0.07 * emphasis * (2 - lead) * freedom);
  }
}

const articulation = new Set([
  'jawOffset', 'mouthPucker', 'mouthFunnel',
  ...['mouthSmile', 'mouthDimple', 'mouthStretch', 'mouthUpperUp', 'cheekRaiser', 'cheekSquint', 'noseSneer']
    .flatMap(name => [name + '_L', name + '_R']),
]);

export function sample(clip, seconds, talk = true) {
  const t = ((seconds % clip.duration) + clip.duration) % clip.duration;
  const pitchCue = talk && clip.delivery?.inflection;
  const phrasing = pitchCue ? clip.delivery.phrasing || 0 : 0;
  const releaseTail = 0.081 + 0.017 * phrasing;
  let jaw = 0,
    round = 0,
    wide = 0,
    weight = 0,
    seal = 0,
    lip = 0,
    purse = 0,
    show = 0,
    tongue = 0;
  let fricativeEnd = -Infinity, incisorExit = 0, incisorLead = 0;
  const releaseFricatives = clip.delivery?.releaseFricatives && !clip.tracks.jawOpen && !clip.tracks.mouthClose;
  if (talk)
    for (const [a, b, k] of clip.phones) {
      const adjacent = a - fricativeEnd <= 0.015;
      fricativeEnd = releaseFricatives && /^[FV]$/.test(k) ? b : -Infinity;
      if (adjacent && /^[BMP]$/.test(k)) {
        // Carry the inner-rim constraint through release of the stop.
        // The collision window extends beyond the phoneme blending tail.
        const window = smooth(a - 0.175, a - 0.115, t) * smooth(b + 0.155, b + 0.067, t);
        incisorExit = Math.max(incisorExit, window);
        // Only advance on the way out of the fricative. The approach
        // passes through the same contact weights in reverse.
        const lead = smooth(a - 0.04, a + 0.006, t) * smooth(a + 0.045, a + 0.006, t);
        incisorLead = Math.max(incisorLead, lead);
      }
      if (t < a - 0.115 || t > b + (pitchCue ? releaseTail : 0.06)) continue;
      const w = smooth(a - 0.115, a + 0.006, t) * smooth(b + 0.06, b - 0.028, t);
      // A diphthong travels between two vowel targets on a single phone.
      // Longer syllables expose the change in lip spread and jaw aperture.
      let [j, r, s] = shape.get(k) || [0.18, 0.04, 0.04];
      if (clip.delivery) {
        const glide = smooth(a - 0.028, b - 0.02, t);
        if (pitchCue) {
          // Strong vowels have time to reach their target. A short schwa
          // between two closures should barely move the jaw.
          const hold = smooth(0.037, 0.155, b - a);
          if (k === 'AH') j = 0.16 + 0.24 * hold;
          if (k === 'IH') {
            j = 0.14 + 0.06 * hold;
            s = 0.17 + 0.11 * hold;
          }
          // Make the narrow vowel and the following alveolar stop distinct
          // from a broad vowel even when they share an energy peak.
          if (k === 'IY') {
            j = 0.072 + 0.04 * hold;
            s = 0.65;
          }
          if (k === 'EH') {
            j = 0.327;
            s = 0.245;
          }
          if (k === 'AE') {
            j = 0.48;
            s = 0.29;
          }
          if (k === 'L') j = 0.158;
          if (k === 'N' || k === 'T' || k === 'D' || k === 'S' || k === 'Z') j = 0.074;
          if (k === 'W' || k === 'UW') j = 0.085;
          if (k === 'AO') {
            j = 0.26;
            r = 0.84;
          }
        }
        if (k === 'EY') {
          j = pitchCue ? 0.355 - 0.245 * glide : 0.43 - 0.245 * glide;
          s = 0.27 + 0.24 * glide;
        } else if (k === 'AY' || k === 'OY') {
          j -= 0.22 * glide;
          r *= 1 - glide;
          s += 0.26 * glide;
        } else if (k === 'AW' || k === 'OW') {
          j -= 0.19 * glide;
          r += (0.77 - r) * glide;
          s *= 1 - glide;
        }
        if (k === 'W' || k === 'UW' || k === 'SH' || k === 'CH') {
          // The lip gesture can lead the adjacent vowel. Blending all
          // phones equally erased brief rounding in "Queen Guinevere".
          purse = Math.max(purse, r * smooth(a - 0.094, a - 0.012, t) * smooth(b + 0.018, b - 0.035, t));
        }
        if (/^(S|Z|F|V|IY|IH|EY|EH|TH|DH)$/.test(k)) show += w * (k === 'IH' ? 0.6 : 1);
      }
      jaw += j * w;
      round += r * w;
      wide += s * w;
      weight += w;
      if (/^(M|B|P)$/.test(k)) {
        // The jaw scales down as the lips seal, then the contact solver
        // attenuates the same separation again. Invert that squared response
        // as the vowel opens. Leave a full hold through the phone midpoint.
        const release = pitchCue
          ? 1 -
            Math.sqrt(
              smooth(
                b - Math.min(0.039 + 0.017 * phrasing, (b - a) * (0.28 + 0.12 * phrasing)),
                b + releaseTail,
                t,
              ),
            )
          : smooth(b + 0.035, b - 0.02, t);
        // Anticipate the approaching bilabial across the preceding vowel.
        // The longer release still starts after the consonant midpoint.
        const lead = phrasing * 0.035;
        // Let the lower lip leave the incisors before closing on the upper
        // lip. Reach the seal by the midpoint even on a short following M.
        const onset = adjacent
          ? smooth(a - 0.010, a + Math.min(0.052, (b - a) * 0.42), t)
          : smooth(a - 0.085 - lead, a - 0.014, t);
        seal = Math.max(seal, onset * release);
        if (adjacent) {
          lip *= smooth(a + 0.012, a - 0.060, t);
        }
      }
      if (/^[FV]$/.test(k)) lip = Math.max(lip, w);
      if (/^(L|T|D|N|TH|DH)$/.test(k)) tongue = Math.max(tongue, w);
    }
  const div = Math.max(weight, 1),
    delivery = talk && clip.delivery;
  // Read the authored beats and the voice energy on the same absolute timeline.
  let yaw = 0,
    pitch = 0,
    roll = 0,
    aimX = 0.12,
    aimY = 0.01,
    lift = 0.05,
    smile = 0.05,
    energy = 0.58;
  if (delivery) {
    const { beats, energy: levels } = delivery;
    const i = beats.findIndex((row) => row[0] > t);
    const a = beats[i - 1],
      b = beats[i],
      f = smooth(a[0], b[0], t);
    [yaw, pitch, roll, aimX, aimY, lift, smile] = a.slice(1).map((x, k) => x + f * (b[k + 1] - x));
    const fixation = delivery.focus;
    if (fixation) {
      const j = keyIndex(fixation, t);
      const first = fixation[j < 1 ? (j === 0 ? 0 : fixation.length - 1) : j - 1];
      const last = j < 1 ? first : fixation[j];
      const move = first === last ? 0 : smooth(first[0], last[0], t);
      aimX += first[1] + move * (last[1] - first[1]);
      aimY += first[2] + move * (last[2] - first[2]);
    }
    const k = t * 25,
      start = Math.floor(k);
    energy = levels[start] + (k - start) * ((levels[start + 1] ?? levels[start]) - levels[start]);
  }
  function blinkAt(s) {
    let blink = 0;
    for (const at of delivery ? delivery.blinks : []) {
      const offset = s === 'L' ? 0 : 0.009;
      blink = Math.max(
        blink,
        smooth(at - 0.086, at, t - offset) * smooth(at + 0.173, at + 0.026, t - offset),
      );
    }
    return blink;
  }
  // A pitch accent guides the acting. Brows anticipate it and the cheek
  // settles later. No oscillators or stateful smoothing on random access.
  const accent = pitchCue ? sampleCue(pitchCue, t + 0.065) : 0;
  const release = pitchCue ? sampleCue(pitchCue, t - 0.072) : 0;
  const positive = Math.max(0, accent);
  const negative = Math.max(0, -accent);
  lift += 0.13 * positive - Math.min(lift, 0.04 * negative);
  let soften = 0;
  if (delivery?.eyeKeys) {
    const [x, y, amount] = eyeOffset(delivery.eyeKeys, t);
    aimX += x;
    aimY += y;
    soften = amount;
    lift *= 1 - 0.32 * soften;
  }
  const rounded = Math.max(round / div, purse * 0.93) * (1 - seal);
  const reveal = (show / div) * (1 - seal) * (1 - rounded);
  const emphasis = delivery ? (0.25 + 0.75 * energy) * (1 - seal) : 0;
  const values = {
    jawOpen:
      (0.5 + 0.39 * energy) *
      (jaw / div) *
      (1 - 0.87 * seal) *
      (delivery ? 1 - 0.38 * lip - 0.23 * purse : 1),
    mouthClose: 0.064 * seal,
    autoSeal: clip.tracks.mouthClose || clip.tracks.jawOpen ? 0 : seal,
    mouthPucker: (pitchCue ? 0.94 : 0.79) * rounded,
    mouthFunnel: (pitchCue ? 0.32 : 0.42) * rounded,
    mouthRollLower: lip * (delivery ? 0.65 : 0.42),
    mouthShrugLower: delivery ? 0.31 * lip * (1 - seal) : 0,
    jawForward: emphasis * (0.12 * rounded + 0.052 * reveal),
    jawLeft: emphasis * clamp(0.03 + roll + 0.085 * Math.max(0, release)),
    jawRight: emphasis * Math.max(0, -roll - 0.08 * Math.min(0, release)),
    tongueLift: tongue,
    gazeX: aimX - yaw,
    gazeY: aimY + pitch,
    neckYaw: yaw,
    neckPitch: pitch,
    neckRoll: roll,
  };
  for (const [s, f] of [
    ['L', 1],
    ['R', 0.84],
  ]) {
    const blink = blinkAt(s);
    // On a downward glance the upper lid descends with the cornea.
    // Keep actual blinks independent. Imported channels still win below.
    const follow = (pitchCue ? 0.27 : 0.43) * smooth(-0.038, -0.19, values.gazeY) * (1 - blink);
    // Keep the resting lid relaxed. Let the upper cheek carry the corners
    // of spread vowels and release that tension on rounded sounds.
    const rest = delivery
      ? Math.max(0.055, (s === 'L' ? 0.16 : 0.143) - 0.19 * lift - (pitchCue ? 0.074 : 0))
      : 0.055;
    const spread = (wide / div) * (1 - seal) * (1 - rounded);
    const cheek = delivery ? spread * (0.35 + energy * 0.32) : 0;
    const side = s === 'L' ? 1 : -1;
    const lead = 1 + side * Math.max(-0.25, Math.min(0.25, 0.055 + 2.6 * roll));
    const upper = (0.15 * jaw) / div;
    const sideAccent = pitchCue ? sampleCue(pitchCue, t + (s === 'L' ? 0.022 : -0.019)) : 0;
    const cheekAccent = Math.max(0, release) * (0.085 + 0.03 * side);
    Object.assign(values, {
      ['eyeBlink_' + s]: (rest + 0.135 * soften * f) * (1 - blink) + (s === 'L' ? 1 : 0.985) * blink + follow,
      ['eyeSquint_' + s]: (pitchCue ? 0.083 + smile * 0.5 : 0.115 + smile * 0.6) * f * (1 - blink),
      ['mouthStretch_' + s]: spread * f,
      ['cheekRaiser_' + s]: delivery
        ? clamp((0.58 * smile + 0.21 * reveal * emphasis + cheekAccent) * lead)
        : 0,
      ['noseSneer_' + s]: delivery ? reveal * emphasis * 0.058 * lead : 0,
      ['eyeWide_' + s]: delivery ? Math.max(0, lift - 0.12) * 0.52 * (1 - blink) * lead * (1 - soften) : 0,
      ['mouthPress_' + s]: 0.27 * seal,
      ['cheekSquint_' + s]: clamp(smile * 0.88 + cheek * 0.42) * f,
      ['mouthDimple_' + s]: cheek * 0.9 * f,
      ['browInnerUp_' + s]: clamp(lift * 0.65 * f + 0.081 * Math.max(0, sideAccent)),
      ['browOuterUp_' + s]: clamp(lift * lead * f),
      ['mouthSmile_' + s]:
        clamp(smile * lead + cheek * (pitchCue ? 0.38 : 0.53)) * f * (1 - seal) * (1 - rounded),
      ['mouthUpperUp_' + s]: delivery
        ? clamp((upper + (pitchCue ? 0.23 : 0.31) * reveal + 0.11 * cheek + 0.055 * energy) * lead) *
          (1 - seal)
        : upper,
      ['mouthLowerDown_' + s]: (0.24 * jaw) / div,
    });
  }
  if (pitchCue) {
    // The corners can travel independently of jaw opening. Keep the
    // authored consonant seals and the bilateral rounding shapes centred.
    const slack = (1 - seal) * (1 - rounded) * energy;
    const shift = 0.14 * release - 0.08 * accent + roll;
    values.mouthLeft = Math.max(0, shift) * slack;
    values.mouthRight = Math.max(0, -shift) * slack;
    values.browDown_L = 0.129 * negative;
    values.browDown_R = 0.085 * negative;
    values.mouthShrugUpper = 0.12 * Math.max(0, -release) * slack;
  }
  if (pitchCue && delivery.phrasing) phrase(delivery, t, pitchCue, smile, roll, seal, rounded, values);
  if (pitchCue && delivery.restraint) {
    // A wide vowel is articulation, not necessarily a smile. Keep the
    // emotional beat underneath it. Leave the jaw and closure targets alone.
    const strength = delivery.restraint * (1 - seal) * (1 - rounded);
    for (const side of ['L', 'R']) {
      const left = side === 'L';
      const drive = sampleCue(delivery.energy, t - (left ? 0.044 : 0.069));
      const corner = 'mouthSmile_' + side;
      // A descending jaw also pulls the corners down. Support them on
      // spread vowels, without lifting a rounded lip or breaking contact.
      const brace = 0.9 * values.jawOpen * smooth(0.04, 0.19, values['mouthStretch_' + side]);
      const target = smile * (left ? 1.02 : 0.81) * (0.88 + 0.22 * drive) + brace;
      values[corner] -= strength * Math.max(0, values[corner] - target);
      values['mouthDimple_' + side] *= 1 - 0.54 * strength;
      values['mouthStretch_' + side] *= 1 - 0.29 * strength;
      values['mouthUpperUp_' + side] *= 1 - strength * (left ? 0.34 : 0.44);
      const cheek = 'cheekRaiser_' + side;
      const support = clamp(0.9 * smile + 0.19 * drive);
      values[cheek] += 0.55 * strength * (support - values[cheek]);
      values['cheekSquint_' + side] *= 1 - 0.26 * strength;
    }
  }
  if (talk)
    for (const [key, keys] of Object.entries(clip.tracks)) {
      const generated = values[key] ?? 0;
      const i = keyIndex(keys, t);
      if (i < 1) values[key] = keys[i === 0 ? 0 : keys.length - 1][1];
      else {
        const [a, v] = keys[i - 1],
          [b, w] = keys[i];
        values[key] = v + ((w - v) * (t - a)) / (b - a);
      }
      // Only the selected speech overlay fades. Absolute capture controls,
      // gaze, blinks, neck motion and automatic contact retain their timing.
      if (delivery?.articulationMix < 1 && articulation.has(key))
        values[key] = generated + delivery.articulationMix * (values[key] - generated);
    }
  // An additive edit leaves phoneme contact active. Absolute jawOpen
  // and mouthClose imports still own their own closures.
  if (talk && releaseFricatives && clip.tracks.incisorContact) {
    if (incisorLead) values.incisorLead = incisorLead;
    if (incisorExit) values.incisorExit = incisorExit;
    else values.incisorGuard = smooth(0.015, 0.25, values.incisorContact);
  }
  if (values.jawOffset) values.jawOpen = clamp(values.jawOpen + values.jawOffset);
  // Compensate the authored turn for the automatic fixation only. Imported
  // gaze channels are expressed relative to the head and remain unchanged.
  if (delivery && !clip.tracks.gazeX) values.gazeX -= values.torsoYaw || 0;
  // Corrections to baked tracks are additive and evaluated last. The
  // procedural layer may already have been included in the imported keys.
  if (delivery?.eyeAdjustments) {
    const [x, y, relax] = eyeOffset(delivery.eyeAdjustments, t);
    values.gazeX += x;
    values.gazeY += y;
    for (const side of ['L', 'R']) {
      const blink = 'eyeBlink_' + side;
      values[blink] += (1 - values[blink]) * 0.135 * relax;
      values['eyeWide_' + side] *= 1 - relax;
      values['browInnerUp_' + side] *= 1 - 0.32 * relax;
      values['browOuterUp_' + side] *= 1 - 0.32 * relax;
    }
  }
  if (talk && clip.targets) {
    values.targets = {};
    for (const [name, track] of Object.entries(clip.targets)) {
      const i = keyIndex(track, t);
      if (i < 1) values.targets[name] = track[i === 0 ? 0 : track.length - 1].slice(1);
      else {
        const a = track[i - 1],
          b = track[i],
          f = smooth(a[0], b[0], t);
        values.targets[name] = a.slice(1).map((v, j) => v + (b[j + 1] - v) * f);
      }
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
