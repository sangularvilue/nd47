import { smooth } from './performance.mjs';

// Flow's return from the glance on "called to her knights". Lead with the
// upper lid, follow with a brow lift and let the cheeks catch the vowel.
export function inflectionLayer(tracks) {
  const edits = [];
  for (const side of ['L', 'R']) {
    const left = side === 'L';
    const lag = left ? 0 : 0.75;
    for (const [i, [t, blink]] of tracks['eyeBlink_' + side].entries()) {
      const f = t * 24;
      if (f <= 160 || f >= 182) continue;
      const beat = (start, peak, hold, end) =>
        smooth(start + lag, peak + lag, f) * smooth(end, hold + lag, f);
      const open = 1 - smooth(0.15, 0.65, blink);
      const see = beat(160, 164, 166, 174) * open;
      const arch = beat(161, 166, 168, 179);
      const cheek = beat(165, 171, 173, 182);
      function add(name, change) {
        const row = tracks[name + '_' + side][i];
        if (row[0] !== t) throw Error('Misaligned ' + name);
        if (change) edits.push({ row, base: row[1], change });
      }
      add('eyeWide', (left ? 0.34 : 0.29) * see);
      add('eyeBlink', -0.42 * blink * see);
      add('browOuterUp', (left ? 0.22 : 0.09) * arch);
      add('browInnerUp', (left ? 0.12 : 0.085) * arch);
      add('cheekRaiser', (left ? 0.18 : 0.13) * cheek);
      add('cheekSquint', (left ? 0.12 : 0.10) * cheek);
      add('eyeSquint', 0.08 * cheek * open);
    }
  }
  return percent => {
    if (!Number.isFinite(percent) || percent < 0 || percent > 150) throw RangeError('Invalid inflection');
    for (const { row, base, change } of edits)
      row[1] = Math.min(1, Math.max(0, base + percent / 100 * change));
  };
}
