// The start quality and the governor, fed with made-up computers: node tools/test_fit.mjs
import assert from 'node:assert/strict';
import { cardClass, startQuality, afterReset, roomFor, LEVELS } from '../src/fit.js';
import { Governor } from '../src/governor.js';
const doc = { hidden: false, addEventListener() {} }; globalThis.document = doc;

// a computer: gpu(q, k) and cpu(q) in ms, the display asks every `beat` ms; the frame takes the longer one, rounded up to the next beat
function play({ gpu = () => 1, cpu = () => 1, beat = 1000 / 60, q = 'high', chosen = false, secs = 120, noise = 0.03, at = () => {}, still = false }) {
  let quality = q, was = q, now = 1000, seed = 7, log = [], empties = 0; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const G = new Governor(() => {}, { host: { fixed: () => chosen, canDrop: () => !chosen && quality !== 'low', drop: (toLow) => { const to = toLow ? 'low' : LEVELS[LEVELS.indexOf(quality) - 1]; log.push(quality + '>' + to); quality = to; }, giveBack: () => { log.push(quality + '>' + was); quality = was; }, held: () => log.push('held ' + quality) } }); G.reset(1500, now);
  const V = (x) => ({ x, clone() { return V(this.x); }, copy(o) { this.x = o.x; }, distanceTo(o) { return Math.abs(o.x - this.x); }, angleTo() { return 0; } }), cam = { position: V(0), quaternion: V(0), fov: 50 }, ks = new Set(); let slowTail = 0, tail = 0, frames = 0;
  const S = { set beat(v) { beat = v; }, gpu, cpu }; while (now < 1000 + secs * 1000) {
    at((now - 1000) / 1000, S); if (process.env.V && G.level !== S.l) console.log(((now - 1000) / 1000).toFixed(1), quality, 'level', S.l = G.level, 'k', G.k, 'beat', G.beat.toFixed(1)); const none = G.frame(now); if (none) empties++; else { if (!still) cam.position.x += 0.1; G.follow(cam, now); } ks.add(G.k); frames++;
    const work = none ? 0.5 : Math.max(S.gpu(quality, G.k), S.cpu(quality)) * (1 + rnd() * noise), ms = Math.max(1, Math.ceil(work / beat - 1e-6)) * beat; now += doc.hidden ? 5000 : ms; if (now > secs * 1000 - 20000) { tail++; if (ms > 21) slowTail++; }
  }
  return { quality, k: G.k, log, empties, ks: [...ks], fps: tail / 21, G };
}
const T = (name, f) => { f(); console.log('ok  ' + name); };

T('cards by name', () => {
  assert.equal(cardClass('ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Max, Unspecified Version)'), 'strong'); assert.equal(cardClass('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)'), ''); assert.equal(cardClass('Apple GPU'), ''); assert.equal(cardClass(''), '');
  assert.equal(cardClass('ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'strong'); assert.equal(cardClass('ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Laptop GPU Direct3D11)'), ''); assert.equal(cardClass('NVIDIA GeForce RTX 3060'), ''); assert.equal(cardClass('AMD Radeon RX 7900 XTX'), 'strong'); assert.equal(cardClass('AMD Radeon RX 6600'), '');
  assert.equal(cardClass('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)'), 'weak'); assert.equal(cardClass('ANGLE (Intel Inc., Intel(R) Iris(TM) Plus Graphics, OpenGL 4.1)'), 'weak'); assert.equal(cardClass('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics)'), ''); assert.equal(cardClass('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))'), 'weak');
});
T('start: address, then the visitor, then last time, then the card', () => {
  const saved = { choice: 'low', auto: 'ultra', card: 'X', t: 1e12 }, now = 1e12 + 5, q = (o) => startQuality({ now, ...o });
  assert.deepEqual([q({ hash: 'ultra', saved }).q, q({ hash: 'ultra', saved }).chosen], ['ultra', true]); assert.deepEqual([q({ saved }).q, q({ saved }).chosen], ['low', true]);
  assert.deepEqual([q({ saved: { ...saved, choice: null }, card: 'X' }).q, q({ saved: { ...saved, choice: null }, card: 'X' }).chosen], ['ultra', false]); assert.equal(q({ saved: { ...saved, choice: null }, card: 'other' }).q, 'high');
  assert.equal(q({}).q, 'high'); assert.equal(q({ card: 'Apple M4 Ultra' }).q, 'ultra'); assert.equal(q({ card: 'Intel UHD' }).q, 'low'); assert.equal(q({ film: true, hash: 'low' }).q, 'ultra');
  assert.equal(q({ touch: true }).q, 'high'); assert.equal(q({ touch: true, lean: 1, saved: { choice: 'high' } }).q, 'low'); assert.equal(q({ touch: true, saved: { choice: 'ultra', auto: 'ultra' } }).q, 'high');
});
T('after a reset: lower, remembered, and no endless loop', () => {
  const t = 1e12, a = afterReset('ultra', null, t), b = afterReset('high', a.reset, t + 3e5), c = afterReset('low', b.reset, t + 6e5), later = afterReset('high', a.reset, t + 864e5);
  assert.deepEqual([a.reset.q, a.stop, b.reset.q, b.stop, c.reset.q, c.stop, later.stop], ['high', false, 'low', true, 'low', true, false]);
  const q = (o) => startQuality({ now: t + 9, ...o }), saved = { choice: 'ultra', reset: b.reset, auto: 'ultra', card: 'X', t }; assert.deepEqual([q({ saved }).q, q({ saved }).chosen], ['low', false]); assert.equal(q({ saved, hash: 'ultra' }).q, 'ultra'); assert.equal(q({ saved, touch: true }).q, 'low');
  assert.equal(q({ saved, now: t + 20 * 864e5 }).q, 'ultra'); assert.equal(q({ saved: { choice: 'low', reset: a.reset } }).q, 'low');
});
T('up only on proof, for the next visit', () => {
  assert.equal(roomFor('high', { gpu: 3, cpu: 3 }), 'ultra'); assert.equal(roomFor('low', { gpu: 3, cpu: 3 }), 'high'); assert.equal(roomFor('high', { gpu: 9, cpu: 3 }), null); assert.equal(roomFor('high', { cpu: 3 }), null); assert.equal(roomFor('ultra', { gpu: 1, cpu: 1 }), null);
  assert.equal(roomFor('high', { gpu: 3, cpu: 3, now: 2e12, saved: { no: { ultra: 2e12 - 5 } } }), null);
});
const pix = (a, b) => (q, k) => a[q] + b[q] * k * k, by = (o) => (q) => o[q];
T('fast: nothing happens', () => { const r = play({ gpu: () => 6, cpu: () => 4 }); assert.deepEqual([r.quality, r.k, r.log.length, r.empties], ['high', 1, 0, 0]); });
T('fast at 120 Hz, and with jitter', () => { const r = play({ gpu: () => 6, cpu: () => 4, beat: 1000 / 120, noise: 0.3 }); assert.deepEqual([r.quality, r.k, r.log.length], ['high', 1, 0]); });
T('pixels a little too many: only the sharpness gives', () => { const r = play({ gpu: pix({ high: 5, low: 3 }, { high: 14, low: 7 }), secs: 115 }); assert.equal(r.quality, 'high'); assert.ok(r.k < 1 && r.k >= 0.7, 'k ' + r.k); assert.ok(r.fps > 55, 'fps ' + r.fps); });
T('far too many pixels: quality falls, then it holds 60', () => { const r = play({ gpu: pix({ ultra: 10, high: 8, low: 4 }, { ultra: 60, high: 32, low: 11 }), q: 'ultra' }); assert.equal(r.quality, 'low'); assert.ok(r.log.at(-1).startsWith('held'), r.log.join()); assert.ok(r.fps > 55, 'fps ' + r.fps); });
T('processor-bound: quality falls without a trace of blur left', () => { const r = play({ cpu: by({ ultra: 30, high: 24, low: 14 }), q: 'ultra' }); assert.equal(r.quality, 'low'); assert.equal(r.k, 1); assert.ok(r.fps > 55, 'fps ' + r.fps); assert.ok(r.log.length <= 3, r.log.join()); });
T('processor-bound and nothing helps: one trial, all given back, then rest', () => { const r = play({ cpu: () => 30, secs: 400 }); assert.deepEqual([r.quality, r.k, r.log], ['high', 1, ['high>low', 'low>high']]); });
T('5 pictures a second: down to low within 12 s', () => { const r = play({ gpu: pix({ ultra: 100, high: 80, low: 30 }, { ultra: 200, high: 130, low: 40 }), q: 'ultra', secs: 14 }); assert.equal(r.quality, 'low'); assert.equal(r.log[0], 'ultra>low'); });
T('2 pictures a second, every frame over 250 ms: noticed too', () => { const r = play({ gpu: () => 480, secs: 25 }); assert.equal(r.quality, 'low'); });
T('one picture in two seconds', () => { const r = play({ gpu: () => 2000, secs: 25 }); assert.equal(r.quality, 'low'); });
T('display held at 30 Hz: nothing is taken away', () => { const r = play({ gpu: () => 6, cpu: () => 5, beat: 1000 / 30, secs: 300 }); assert.deepEqual([r.quality, r.k, r.log.length], ['high', 1, 0]); assert.ok(r.empties <= 14, 'empty frames ' + r.empties); });
T('30 Hz begins in the middle, and ends', () => { const r = play({ gpu: () => 6, secs: 300, at: (t, S) => { S.beat = t > 100 && t < 200 ? 1000 / 30 : 1000 / 60; } }); assert.deepEqual([r.quality, r.log.length], ['high', 0]); });
T('tab in the background', () => { const r = play({ gpu: () => 6, at: (t) => { doc.hidden = t > 30 && t < 90; } }); doc.hidden = false; assert.deepEqual([r.quality, r.k, r.log.length], ['high', 1, 0]); });
T('stalls while things load are not a slow computer', () => { let n = 0; const r = play({ gpu: () => (++n % 40 === 0 ? 400 : 6) }); assert.deepEqual([r.quality, r.log.length], ['high', 0]); });
T('a level the visitor chose never falls', () => { const r = play({ gpu: pix({ ultra: 30, high: 20, low: 5 }, { ultra: 60, high: 30, low: 5 }), q: 'ultra', chosen: true }); assert.deepEqual([r.quality, r.log.length], ['ultra', 0]); assert.equal(r.k, 0.5); });
T('no swinging: heavy and light places in turn', () => { const r = play({ gpu: pix({ high: 8, low: 4 }, { high: 10, low: 5 }), secs: 600, at: (t, S) => { const f = t % 60 < 30 ? 1 : 2.2, g = pix({ high: 8 * f, low: 4 * f }, { high: 10 * f, low: 5 * f }); S.gpu = g; } }); assert.ok(r.log.filter((x) => x.includes('>')).length <= 1, r.log.join()); });
T('standing still: the sharpness waits for a movement, the quality does not', () => { const r = play({ gpu: () => 60, q: 'high', still: true, secs: 20 }); assert.equal(r.quality, 'low'); });
T('already at low and still 3 pictures a second: fewer pixels', () => { const r = play({ gpu: () => 330, q: 'low', secs: 60 }); assert.equal(r.quality, 'low'); assert.ok(r.ks.some((k) => k < 1)); });
console.log('all good');
