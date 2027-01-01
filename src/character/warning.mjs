// Final phrase of Flow, in source frames. The eyes find the listener before
// the head follows. Release the mouth first and carry concern into the pause.
import { smooth } from './performance.mjs';

export function warningLayer(tracks) {
  const edits = [], vowels = [], reactions = [], lids = [];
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
      const blink = tracks['eyeBlink_' + side][i];
      const wide = tracks['eyeWide_' + side][i];
      if (blink[0] !== time || wide[0] !== time) throw Error('Misaligned eyelid control');
      const open = 1 - blink[1];
      // Drop the upper lids briefly during the shift. Let them recover
      // before following the downward rotation as the head catches up.
      // The original three-frame release reopened both eyes together
      // before follow took over. Overlap the two actions through landing.
      const shift = recovery => beat(195.5, 197.5, 197.75, 200.75 + (left ? 3.5 : 3) * recovery / 100);
      const follow = beat(199, 205, 207, 214);
      const soften = beat(193, 197, 205, 210);
      if (follow || soften) lids.push({
        blink, wide, rest: blink[1], lift: wide[1], soften,
        fall: recovery => open * ((left ? 0.156 : 0.13) * shift(recovery) + (left ? 0.083 : 0.071) * follow),
      });
      // The inner brow starts the question. Compress the cheek below the
      // eye as the brow settles, then release it after the stressed vowel.
      // Leave both contact frames and the blink clock to the original take.
      const react = (name, amount) => {
        if (!amount) return;
        const row = tracks[name + '_' + side][i];
        if (row[0] !== time) throw Error('Misaligned response control ' + name);
        reactions.push({ row, base: row[1], amount });
      };
      const raise = beat(193 + lag, 199 + lag, 201, 208);
      const draw = beat(203 + lag, 211 + lag, 214, 222);
      const cushion = beat(212 + lag, 218 + lag, 220, 227);
      const release = beat(212 + lag, 217 + lag, 219, 225);
      react('browInnerUp', (left ? 0.18 : 0.12) * raise - 0.07 * draw);
      react('browOuterUp', (left ? 0.085 : 0.14) * raise - 0.045 * draw);
      react('browDown', (left ? 0.24 : 0.125) * draw);
      react('cheekRaiser', (left ? 0.26 : 0.34) * cushion);
      react('cheekSquint', (left ? 0.19 : 0.24) * cushion);
      react('eyeWide', open * (0.12 * raise + (left ? 0.25 : 0.19) * release));
      react('eyeSquint', open * (0.085 * draw - 0.10 * release));
      add('eyeWide_' + side, 0.13 * watch * open);
      add('browOuterUp_' + side, (left ? 0.16 : 0.06) * watch);
      add('browDown_' + side, (left ? 0.08 : 0.26) * brace);
      add('browInnerUp_' + side, (left ? 0.27 : 0.095) * brace);
      add('eyeSquint_' + side, (left ? 0.10 : 0.17) * brace * open);
      add('cheekRaiser_' + side, (left ? 0.12 : 0.08) * beat(214, 219 + lag, 222, 230));
      add('mouthUpperUp_' + side, (left ? 0.085 : 0.045) * warn);
    }
  }
  return (percent, response = 0, settle = 0, recovery = 0) => {
    if (!Number.isFinite(recovery) || recovery < 0 || recovery > 150) throw RangeError('Invalid recovery');
    if (!Number.isFinite(settle) || settle < 0 || settle > 150) throw RangeError('Invalid settle');
    if (!Number.isFinite(response) || response < 0 || response > 150) throw RangeError('Invalid response');
    if (!Number.isFinite(percent) || percent < 0 || percent > 150) throw RangeError('Invalid warning');
    jaw.length = count;
    for (const { blink, wide, rest, lift } of lids) {
      blink[1] = rest;
      wide[1] = lift;
    }
    for (const { row, base } of reactions) row[1] = base;
    if (percent) for (const [t, delta] of vowels) jaw.push([t, delta * percent / 100]);
    for (const { row, base, delta, signed } of edits)
      row[1] = Math.max(signed ? -1 : 0, Math.min(1, base + delta * percent / 100));
    // Start from the clamped concern curve so either slider can be reset
    // independently without accumulating offsets across repeated edits.
    if (response) for (const { row, amount } of reactions)
      row[1] = Math.max(0, Math.min(1, row[1] + amount * response / 100));
    if (settle) for (const { blink, wide, fall, soften } of lids) {
      blink[1] += fall(recovery) * settle / 100;
      wide[1] *= 1 - 0.64 * soften * settle / 100;
    }
  };
}
