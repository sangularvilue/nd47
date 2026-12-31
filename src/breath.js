// While the campus loads, long work stops for a moment now and then: the page can show how far it is and answers. `await breath()` costs nothing until ms
// milliseconds have gone by since the last pause. A message, not a timer: browsers hold timers back by 4 ms after a few in a row.
export function breather(ms = 40) {
  let t = performance.now(), go = null; const c = typeof MessageChannel === 'undefined' ? null : new MessageChannel(); if (c) c.port1.onmessage = () => { t = performance.now(); go?.(); };
  return () => (performance.now() - t < ms ? null : new Promise((r) => { go = r; if (c) c.port2.postMessage(0); else setTimeout(() => { t = performance.now(); r(); }, 0); }));
}
