// A phone's browser closes a tab that takes too much memory without a word: no event, no error, the page just starts over. So the loader
// leaves a note of where it is, and a start that finds an unfinished note begins lighter and says where the last one ended.
const KEY = 'nd47.load', store = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* private mode */ } } };

// how: a note from the last start; returns how much lighter to start, 0 to 2
export function lighter(note, now = Date.now()) {
  if (!note || now - note.t > 864e5) return 0; // a day later anything may have changed
  return Math.min(2, note.open ? (note.lean || 0) + 1 : note.lean || 0);
}

export function loadGuard(on) {
  if (!on) return { lean: 0, was: '', stage() {}, ready() {} };
  const last = store.get(), lean = lighter(last), note = { t: Date.now(), at: 'start', open: true, lean };
  const save = () => { note.t = Date.now(); store.set(note); };
  save(); addEventListener('pagehide', () => { note.open = false; save(); }); // left on purpose, not closed by the phone
  addEventListener('pageshow', (e) => { if (e.persisted) { note.open = true; save(); } });
  return {
    lean, was: last?.open && lean ? last.at : '',
    stage(t) { t = t.replace(/\s*[\d,]+\/[\d,]+$/, ''); if (t === note.at) return; note.at = t; save(); },
    // While one plays the note stays open: a tab the phone closes half an hour in must start lighter too, not just as heavy again. Put away in the background it is closed: what the phone clears there is no crash.
    // Ten minutes without one, and the next start may be a step heavier.
    ready(ms = 6e5) { note.at = 'playing'; save(); const mark = () => { note.open = document.visibilityState !== 'hidden'; save(); }; document.addEventListener('visibilitychange', mark); setInterval(() => { if (note.open) save(); }, 3e4); if (lean) setTimeout(() => { note.lean = lean - 1; save(); }, ms); },
  };
}
