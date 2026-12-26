// The baked shell of the Main Building carries its great door shut. Take out the two leaves, their handles, the board they lie on (which also hid the side lights) and the dark one behind; extras/mainhall.js hangs leaves of the same pattern that open.
import { toHero } from '../../signature/mainframe.js';
/** m, v, ix: a part of a baked hall as godquad.js decodes it, its heights already set right by mainRoof() */
export function cutDoor(m, v, ix) {
  if (m.c !== 'plain') return ix; const s = new Uint16Array(v.buffer, v.byteOffset, v.byteLength >> 1), q = m.s / 65535, out = new Uint32Array(ix.length); let n = 0;
  for (let t = 0; t < ix.length; t += 3) {
    let leaf = true, back = true, board = true, low = 9, w = 0, e = 0; for (let c = 0; c < 3 && (leaf || back || board); c++) { const i = ix[t + c] * 10, y = m.lo[1] + s[i + 1] * q; if (y < 4 || y > 8.7) { leaf = back = board = false; break; } const [a, b] = toHero(m.lo[0] + s[i] * q, -(m.lo[2] + s[i + 2] * q)); leaf = leaf && Math.abs(a) < 0.93 && b > 2.5 && b < 2.77 && y < 7.43; back = back && Math.abs(a) < 1.84 && b > 2.44 && b < 2.515; board = board && Math.abs(Math.abs(a) - 1.785) < 0.03 && b > 2.5 && b < 2.68 && y < 7.43; low = Math.min(low, y); if (a < 0) w = 1; else e = 1; }
    if (leaf || back || (board && w && e && low < 7)) continue; out[n++] = ix[t]; out[n++] = ix[t + 1]; out[n++] = ix[t + 2];
  }
  return n === ix.length ? ix : out.slice(0, n);
}
