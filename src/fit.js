// Which quality this computer starts with, and what is remembered about it. Pure decisions, tested by tools/test_fit.mjs; the watching is done by src/governor.js.
// Order: a level in the address (#ultra #high #low), then what the visitor once picked, then what held here last time, then the name of the graphics card.
const KEY = 'nd47.fit', WEEKS = 14 * 864e5;
export const LEVELS = ['low', 'high', 'ultra'];

// What the name of a card says. Many browsers hide it ("Apple GPU"): then nothing is known, and nothing is guessed.
export function cardClass(name = '') {
  if (/SwiftShader|llvmpipe|softpipe|Basic Render|Software/i.test(name)) return 'weak';
  if (/Apple M\d+ (Max|Ultra)/i.test(name)) return 'strong';
  const rtx = /RTX\D{0,8}([2-9])0([5-9])0/i.exec(name); if (rtx) return !/Laptop|Mobile|Max-Q/i.test(name) && (+rtx[1] >= 4 ? +rtx[2] >= 7 : +rtx[1] >= 3 ? +rtx[2] >= 8 : false) ? 'strong' : '';
  const rx = /RX\s?([679])(\d)(\d)\d/i.exec(name); if (rx) return +rx[1] >= 9 || +rx[2] >= 8 ? 'strong' : '';
  if (/Intel/i.test(name) && !/Arc/i.test(name)) return 'weak'; // built-in graphics that share the main memory
  return '';
}

// The graphics card gave up (mostly: out of memory). Starts at most one level lower for two weeks; the second time within a quarter of an hour the page no longer starts itself again.
export function afterReset(q, reset, now = Date.now()) {
  const n = reset && now - reset.t < 9e5 ? reset.n + 1 : 1; return { reset: { q: LEVELS[Math.max(0, LEVELS.indexOf(q) - 1)], t: now, n }, stop: n >= 2 };
}

export function startQuality(o) {
  const s = pick(o), r = o.saved?.reset, now = o.now ?? Date.now(); if (o.film || LEVELS.includes(o.hash) || !r || now - r.t > (o.touch ? 864e5 : WEEKS)) return s;
  return LEVELS.indexOf(s.q) > LEVELS.indexOf(r.q) ? { q: r.q, chosen: false, why: 'graphics were reset last time' } : s;
}
function pick({ film = false, hash = '', touch = false, lean = 0, saved = null, card = '', now = Date.now() }) {
  if (film) return { q: 'ultra', chosen: true, why: 'film' };
  if (LEVELS.includes(hash)) return { q: hash, chosen: true, why: 'address' };
  if (touch) return lean ? { q: 'low', chosen: false, why: 'last start stopped' } : saved?.choice === 'low' ? { q: 'low', chosen: true, why: 'picked' } : { q: 'high', chosen: saved?.choice === 'high', why: 'phone' };
  if (LEVELS.includes(saved?.choice)) return { q: saved.choice, chosen: true, why: 'picked' };
  if (LEVELS.includes(saved?.auto) && saved.card === card && now - (saved.t || 0) < 6 * WEEKS) return { q: saved.auto, chosen: false, why: 'held last time' };
  const c = cardClass(card); return { q: c === 'strong' ? 'ultra' : c === 'weak' ? 'low' : 'high', chosen: false, why: c ? c + ' card' : 'card not known' };
}

// One level up for the next visit, only on proof of room: graphics and processor time of a frame at full sharpness, in ms, both the slow fifth. A display held at 60 Hz hides it, so frame times alone never are proof
export function roomFor(q, { gpu, cpu, saved = null, now = Date.now() }) {
  const up = LEVELS[LEVELS.indexOf(q) + 1]; if (!up || !(gpu > 0) || now - (saved?.no?.[up] || 0) < WEEKS) return null;
  return gpu < 5.5 && cpu < 6 ? up : null;
}

export const fitStore = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } },
  put(v) { try { localStorage.setItem(KEY, JSON.stringify({ ...this.get(), ...v })); } catch (e) { /* private mode */ } },
  choice(q) { this.put({ choice: q, reset: null }); },
  auto(q, card, failed) { const no = { ...this.get()?.no }; if (failed) no[failed] = Date.now(); this.put({ auto: q, card, t: Date.now(), no }); },
};

export function cardName(gl) { try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '').slice(0, 120); } catch (e) { return ''; } }

// Graphics and processor time of one frame in eight, until there is enough to judge by. Chrome and Edge have the timer; elsewhere nothing is measured and nothing is proved
export function makeTiming(gl, done, enough = 200) {
  const T = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!T) return null;
  const g = [], c = []; let n = 0, q = null, open = false, t0 = 0, over = false; const late = (a) => a.sort((x, y) => x - y)[Math.floor(a.length * 0.8)];
  return {
    begin(ok) { if (over || !ok || q || ++n % 8) return; q = gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, q); open = true; t0 = performance.now(); },
    end() {
      if (!q) return; if (open) { gl.endQuery(T.TIME_ELAPSED_EXT); open = false; c.push(performance.now() - t0); return; }
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return; const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); q = null; if (gl.getParameter(T.GPU_DISJOINT_EXT) || !(ms > 0)) c.pop(); else g.push(ms);
      if (g.length >= enough) { over = true; done({ gpu: late(g), cpu: late(c) }); }
    },
    again() { g.length = c.length = 0; },
  };
}
