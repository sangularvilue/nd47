// Plans that come out the same for every visitor and take long to work out, worked out beforehand: data/plans/<name>.bin, written by tools/plans.mjs from the very modules
// that would work them out here. A plan is taken only if it was made from the same survey: `sum` goes over what the plan depends on (to a thousandth of a metre, so that
// the last digit of a sine on another browser does not matter), and the file carries the sum it was made from and the mark of the code that made it (src/plans_by.js, written
// by the tool too). If the file is missing, of other code, of another survey or cannot be unpacked, the page works the plan out itself. tools/test_plans.mjs says when a
// file is out of date. ?noplans does without.
import { BY } from './plans_by.js';
const files = new Map();
export const PLANS = { used: [], left: [], give: null }; // give(name, sum, bytes): the tool listens here
export const ONE = 1024; // steps to a metre, for plans that are rounded: they are, whether read or worked out, so both are the same

// Ask for the files early; `await` what comes back before the first plan is needed
export function fetchPlans(names, dir = 'data/plans/') {
  if (typeof DecompressionStream === 'undefined' || /[?&]noplans/.test(globalThis.location?.search || '')) return Promise.resolve();
  return Promise.all(names.map(async (n) => {
    try { const r = await fetch(dir + n + '.bin'); if (!r.ok) throw new Error(r.status); files.set(n, new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); } catch (e) { console.warn('plan ' + n + ' is worked out here:', e.message); }
  }));
}

// a running sum over numbers, texts and lists of them
export class Sum {
  constructor() { this.a = 0x811c9dc5 | 0; this.b = 0x2545f491; }
  int(v) { this.a = Math.imul(this.a ^ v, 0x01000193); this.a ^= this.a >>> 15; this.b = Math.imul(this.b + v | 0, 0x5bd1e995) ^ this.b >>> 13; return this; }
  num(v) { return this.int(v == null ? -77777777 : Math.round(v * ONE)); }
  text(s) { s = s == null ? '' : String(s); this.int(s.length); for (let i = 0; i < s.length; i++) this.int(s.charCodeAt(i)); return this; }
  ring(r) { this.int(r.length); for (let i = 0; i < r.length; i++) this.num(r[i][0]).num(r[i][1]); return this; }
  rings(l) { l ||= []; this.int(l.length); for (const r of l) this.ring(r); return this; }
  get value() { return [this.a >>> 0, this.b >>> 0]; }
}

// whole numbers in as few bytes as they need; small ones of either sign are short
export class Writer {
  constructor() { this.o = []; }
  int(v) { let z = v < 0 ? -v * 2 - 1 : v * 2; while (z > 127) { this.o.push(z % 128 + 128); z = Math.floor(z / 128); } this.o.push(z); return this; }
  // numbers as they are, 8 bytes each: all first bytes, then all second ones, which packs better
  exact(l) { this.int(l.length); const b = new Uint8Array(new Float64Array(l).buffer); for (let k = 0; k < 8; k++) for (let i = k; i < b.length; i += 8) this.o.push(b[i]); return this; }
  // n rows of k numbers each, column after column, every number as its step from the row before
  table(rows, k) { this.int(rows.length); for (let c = 0; c < k; c++) { let was = 0; for (const r of rows) { this.int(r[c] - was); was = r[c]; } } return this; }
}
export class Reader {
  constructor(b, i = 0) { this.b = b; this.i = i; }
  int() { const b = this.b; let v = b[this.i++]; if (v > 127) { v -= 128; for (let m = 128; ; m *= 128) { const q = b[this.i++]; if (q > 127) v += (q - 128) * m; else { v += q * m; break; } } } return v % 2 ? -(v + 1) / 2 : v / 2; }
  exact() { const n = this.int() * 8, b = new Uint8Array(n); for (let k = 0; k < 8; k++) for (let i = k; i < n; i += 8) b[i] = this.b[this.i++]; return new Float64Array(b.buffer); }
  table(k) { const n = this.int(), o = new Int32Array(n * k); for (let c = 0; c < k; c++) { let was = 0; for (let i = c; i < o.length; i += k) o[i] = was += this.int(); } return o; }
}

// The plan `name` for a survey with this sum, or null; the file is let go
export function take(name, sum) {
  const b = files.get(name), [x, y] = sum.value; files.delete(name); let why = b ? '' : 'no file';
  if (b) { const d = new DataView(b.buffer, b.byteOffset); if (b.length < 16 || d.getUint32(0, true) !== BY[name]) why = 'made by other code'; else if (d.getUint32(4, true) !== x || d.getUint32(8, true) !== y) why = 'another survey'; }
  if (why) { PLANS.left.push(name + ': ' + why); if (b) console.warn('plan ' + name + ' is worked out here: ' + why); return null; } PLANS.used.push(name); return new Reader(b, 12);
}
// what was worked out, for the tool that writes the files
export function give(name, sum, fill) {
  if (!PLANS.give) return; const w = new Writer(), h = new Uint8Array(12), d = new DataView(h.buffer), [x, y] = sum.value; fill(w); d.setUint32(0, BY[name], true); d.setUint32(4, x, true); d.setUint32(8, y, true);
  const o = new Uint8Array(12 + w.o.length); o.set(h); o.set(w.o, 12); PLANS.give(name, sum.value, o);
}
