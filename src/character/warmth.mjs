// One remembered name. Author a left-led smile with a trailing cheek release.
// Frames are on the original 24 Hz narration clock. Bake into ordinary curves.
import { smooth } from './performance.mjs';

export function warmthLayer(tracks) {
  const edits = [];
  for (const side of ['L', 'R']) {
    const lag = side === 'L' ? 0 : 1.75;
    const gain = side === 'L' ? 1 : 0.78;
    for (const [name, amplitude, delay] of [
      ['mouthSmile', 0.39, 0], ['mouthDimple', 0.16, 1],
      ['cheekRaiser', 0.26, 1.5], ['cheekSquint', 0.21, 2],
      ['eyeSquint', 0.11, 2.5], ['mouthUpperUp', 0.06, 1],
    ]) {
      const key = name + '_' + side;
      for (const [i, row] of tracks[key].entries()) {
        const frame = row[0] * 24;
        const onset = smooth(124 + delay + lag, 134 + delay + lag, frame);
        const decay = smooth(149 + delay + lag, 137 + delay + lag, frame);
        if (!onset || !decay) continue;
        // Leave room for the W in Queen and the V in Guinevere.
        const amount = k => {
          const [t, v] = tracks[k][i];
          if (t !== row[0]) throw Error('Mismatched expression timing');
          return v;
        };
        const freedom = name.startsWith('mouth')
          ? (1 - 0.86 * amount('mouthPucker')) * (1 - 0.85 * amount('incisorContact'))
          : name === 'eyeSquint' ? 1 - amount('eyeBlink_' + side) : 1;
        edits.push({ row, gain: gain * amplitude * onset * decay * freedom, base: row[1] });
      }
    }
  }
  return percent => {
    if (!Number.isFinite(percent) || percent < 0 || percent > 150) throw RangeError('Invalid warmth');
    for (const edit of edits) {
      const { row, base, gain } = edit;
      row[1] = base + (1 - base) * gain * percent / 100;
    }
  };
}
