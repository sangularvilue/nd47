// Time-aligned with Flow. Positive pitch tips the head down. Preserve
// a world-space target while the head turns underneath the eyes.
import { smooth } from './performance.mjs';

export function attentionLayer(tracks) {
  const rows = [];
  for (const [index, [t]] of tracks.neckYaw.entries()) {
    const f = t * 24;
    if (f <= 120 || f >= 150) continue;
    const beat = (start, peak, hold, end) => smooth(start, peak, f) * smooth(end, hold, f);
    const away = beat(120, 122, 128, 130);
    const dip = beat(122, 128, 128, 135);
    const returnTurn = beat(129, 137, 138, 150);
    const tilt = beat(123, 133, 136, 149);
    const yaw = -0.065 * dip + 0.046 * returnTurn;
    const pitch = 0.051 * dip - 0.027 * returnTurn;
    function add(key, delta, normalized = false) {
      const row = tracks[key][index];
      if (row[0] !== t) throw Error('Mismatched attention timing on ' + key);
      rows.push({ row, base: row[1], delta, normalized });
    }
    add('neckYaw', yaw);
    add('neckPitch', pitch);
    add('neckRoll', -0.052 * tilt);
    add('gazeX', -0.081 * away - yaw);
    add('gazeY', -0.046 * away + pitch);
    for (const side of ['L', 'R']) {
      const left = side === 'L';
      const lag = left ? 0 : 1.25;
      const lift = beat(125 + lag, 130 + lag, 131 + lag, 141 + lag);
      add('browOuterUp_' + side, (left ? 0.22 : 0.105) * lift, true);
      add('browInnerUp_' + side, (left ? 0.12 : 0.084) * lift, true);
      const open = 1 - tracks['eyeBlink_' + side][index][1];
      add('eyeWide_' + side, 0.087 * lift * open, true);
      add('eyeBlink_' + side, 0.046 * away * open, true);
    }
  }
  return percent => {
    if (!Number.isFinite(percent) || percent < 0 || percent > 150) throw RangeError('Invalid attention');
    for (const { row, base, delta, normalized } of rows) {
      const value = base + delta * percent / 100;
      row[1] = normalized ? Math.min(1, value) : value;
    }
  };
}
