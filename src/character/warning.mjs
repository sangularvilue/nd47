// Final phrase of Flow, in source frames. The eyes find the listener before
// the head follows. Release the mouth first and carry concern into the pause.
import { smooth } from './performance.mjs';

export function warningLayer(tracks) {
  const edits = [], vowels = [];
  const jaw = tracks.jawOffset;
  if (jaw.at(-1)[0] >= 188 / 24 || jaw.at(-1)[1] !== 0)
    throw Error('Expected neutral jaw before the end of Flow');
  const count = jaw.length;
  for (const [i, [time]] of tracks.neckYaw.entries()) {
    const f = time * 24;
    if (f < 188 || f > 235) continue;
    const beat = (a, b, c, d) => smooth(a, b, f) * smooth(d, c, f);
    const add = (channel, delta, signed = false) => {
      const row = tracks[channel][i];
      if (row[0] !== time) throw Error('Misaligned warning control ' + channel);
      if (delta) edits.push({ row, base: row[1], delta, signed });
    };
    const turn = beat(199, 209, 212, 227);
    const nod = beat(209, 218, 220, 233);
    const seek = beat(196, 198.5, 215, 219);
    const pitch = 0.055 * nod - 0.029 * turn;
    const yaw = -0.046 * turn;
    add('neckPitch', pitch, true);
    add('neckYaw', yaw, true);
    add('neckRoll', -0.041 * beat(195, 207, 211, 224), true);
    add('gazeX', -0.097 * seek - yaw, true);
    add('gazeY', -0.027 * seek + pitch, true);

    // Stay clear of V and M contact. The pursing anticipates the
    // open vowel, then dissolves into the narrower final syllable.
    const round = beat(188, 191.5, 192, 196);
    const warn = beat(214.5, 217, 217.5, 220);
    vowels.push([time, 0.062 * round + 0.09 * warn]);
    add('mouthPucker', 0.105 * beat(192, 194.5, 195, 198) + 0.14 * beat(214, 215, 216, 218));
    add('mouthFunnel', 0.14 * beat(214, 216.5, 217.5, 220));
    for (const side of ['L', 'R']) {
      const left = side === 'L';
      const lag = left ? 0 : 1.5;
      const brace = beat(202 + lag, 212 + lag, 219, 232);
      const watch = beat(194 + lag, 200 + lag, 202, 209);
      const open = 1 - tracks['eyeBlink_' + side][i][1];
      add('eyeWide_' + side, 0.13 * watch * open);
      add('browOuterUp_' + side, (left ? 0.16 : 0.06) * watch);
      add('browDown_' + side, (left ? 0.08 : 0.26) * brace);
      add('browInnerUp_' + side, (left ? 0.27 : 0.095) * brace);
      add('eyeSquint_' + side, (left ? 0.10 : 0.17) * brace * open);
      add('cheekRaiser_' + side, (left ? 0.12 : 0.08) * beat(214, 219 + lag, 222, 230));
      add('mouthUpperUp_' + side, (left ? 0.085 : 0.045) * warn);
    }
  }
  return percent => {
    if (!Number.isFinite(percent) || percent < 0 || percent > 150) throw RangeError('Invalid warning');
    jaw.length = count;
    if (percent) for (const [t, delta] of vowels) jaw.push([t, delta * percent / 100]);
    for (const { row, base, delta, signed } of edits)
      row[1] = Math.max(signed ? -1 : 0, Math.min(1, base + delta * percent / 100));
  };
}
