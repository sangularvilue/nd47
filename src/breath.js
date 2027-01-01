// While the campus loads, long work stops for a moment now and then: the page can show how far it is and answers. `await breath()` costs nothing until ms
// milliseconds have gone by since the last pause. A message, not a timer: browsers hold timers back by 4 ms after a few in a row.
// Once the visitor is there (PACE.live, the rest of the campus still to come) the same work goes on a few milliseconds a frame: fewer on foot than behind the title.
export const PACE = { live: false, ms: 6 };
export const turn = () => new Promise((r) => { if (document.hidden) setTimeout(r, 20); else { let t = setTimeout(r, 250); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); } }); // after the next picture
export function breather(ms = 40) {
  let t = performance.now(), go = null; const c = typeof MessageChannel === 'undefined' ? null : new MessageChannel(); if (c) c.port1.onmessage = () => { t = performance.now(); go?.(); };
  return () => (performance.now() - t < (PACE.live ? PACE.ms : ms) ? null : PACE.live ? turn().then(() => { t = performance.now(); }) : new Promise((r) => { go = r; if (c) c.port2.postMessage(0); else setTimeout(() => { t = performance.now(); r(); }, 0); }));
}
