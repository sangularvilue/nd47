// The figures of the crowd in Node: mesh and clips straight from assets/people, as far as tools/audit_people.js needs them. No three.js, no pictures
import fs from 'node:fs';
const DIR = new URL('../assets/people/', import.meta.url), T = { Int16Array, Int8Array, Uint16Array, Uint8Array };
function bin(name) { const f = fs.readFileSync(new URL(name, DIR)), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); h.data = h.parts.map(([t, o, l]) => new T[t](b, 4 + n + o, l)); return h; }
function anim(k) { const A = bin(`anim_${k}.bin`), [D] = A.data, B = A.bones, s = 1 / 8191; return { clips: Object.fromEntries(A.clips.map((c) => [c.name.replace(/^[mf]_/, ''), c])), pose(r, b) { const i = (r * B + b) * 7; let x = D[i], y = D[i + 1], z = D[i + 2], w = D[i + 3]; const k = 1 / Math.hypot(x, y, z, w); x *= k; y *= k; z *= k; w *= k;
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), D[i + 4] * s, 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), D[i + 5] * s, 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), D[i + 6] * s]; } }; }
const anims = {};
/** One figure as in kit.avatars: attrs, lods, anim */
export function figure(name) { const child = /Child/.test(name), sex = /Female/.test(name) ? 'f' : 'm', k = (child ? 'c' : '') + sex, [P, , , J, W, K, ...lods] = bin(name + '.bin').data; return { name, child, sex, anim: (anims[k] ||= anim(k)), lods, attrs: { position: { array: Float32Array.from(P, (v) => v / 12000) }, aJ: { array: J }, aW: { array: W }, aK: { array: K } } }; }
