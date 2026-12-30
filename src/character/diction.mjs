// Two different vowel shapes on Queen Guinevere, on the Flow narration clock.
// Keep the rounded onsets, then uncover the incisors as the vowel spreads.
import { smooth } from './performance.mjs';

export function dictionLayer(tracks) {
  const edits = [];
  for (const side of ['L', 'R']) {
    const lag = side === 'L' ? 0 : 0.5;
    for (const [name, scale] of [['mouthUpperUp', 0.25], ['mouthStretch', 0.045]]) {
      const curve = tracks[name + '_' + side];
      for (const [i, row] of curve.entries()) {
        const frame = row[0] * 24;
        const queen = smooth(130 + lag, 134.5 + lag, frame) * smooth(139, 135 + lag, frame);
        const second = smooth(139, 141.5, frame) * smooth(143, 141.5, frame);
        if (!queen && !second) continue;
        const [time, pucker] = tracks.mouthPucker[i];
        if (time !== row[0]) throw Error('Mismatched diction timing');
        const weight = (queen + 0.32 * second) * (1 - pucker) * (side === 'L' ? 1 : 0.87);
        edits.push({ row, base: row[1], gain: scale * weight });
      }
    }
  }
  // Flow's sparse jaw track ends on a neutral key before Queen. Add an
  // isolated 48 Hz gesture, then remove it completely at zero intensity.
  const jaw = tracks.jawOffset;
  if (jaw.at(-1)[0] >= 131 / 24 || jaw.at(-1)[1] !== 0)
    throw Error('Expected the neutral Flow jaw tail');
  const originalLength = jaw.length;
  const opening = [];
  for (let f = 131; f <= 136.5; f += 0.5) {
    const open = smooth(131, 133.5, f) * smooth(136.5, 134, f);
    opening.push([f / 24, 0.055 * open]);
  }
  return percent => {
    if (!Number.isFinite(percent) || percent < 0 || percent > 150) throw RangeError('Invalid diction');
    jaw.length = originalLength;
    if (percent) for (const [time, gain] of opening) jaw.push([time, gain * percent / 100]);
    for (const { row, base, gain } of edits) row[1] = base + (1 - base) * gain * percent / 100;
  };
}
