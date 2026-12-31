// Reports on their way to the public list. One that could not be sent when it was saved waits in this browser and goes out by itself: when the game starts,
// when the connection comes back, and every few minutes as long as one is waiting. Only reports saved under the sentence that everyone can see them ('queued').
import * as store from './store.js';
import { makeShared } from './shared.js';

const EVERY = 3 * 60e3; let sending = null, watching = false;
export const shared = makeShared();
export const plain = ({ remote, mine, ...r }) => r; // as it is stored here
const onWay = new Map(); export const sent = new Set(); // a report on its way is not sent a second time
export function share(r, jpeg) { let p = onWay.get(r.id); if (!p) { p = shared.add(r, jpeg).then(() => { r.shared = 'public'; sent.add(r.id); return store.put(plain(r)).catch(() => {}); }).finally(() => onWay.delete(r.id)); onWay.set(r.id, p); } return p; }
export const sendQueued = () => (sending ||= (async () => {
  let trouble = ''; if ((await shared.probe()).open) for (const r of await store.all()) if (r.shared === 'queued') try { await share(r, await store.photo(r.id)); } catch (e) { trouble = e.message; if (![400, 409, 413].includes(e.status)) break; } // one bad report does not hold up the others, a list out of reach does
  return trouble;
})().catch((e) => e.message).then((t) => { if (t) console.warn('report: not sent', t); return t; }).finally(() => { sending = null; }));
export const waits = () => { try { return !!localStorage.getItem('nd47-report-key'); } catch (e) { return false; } }; // this browser has sent a report, or tried to
export function watch() {
  if (watching) return; watching = true;
  const look = async () => { if (navigator.onLine !== false && !sending && waits() && (await store.all().catch(() => [])).some((r) => r.shared === 'queued')) await sendQueued(); };
  addEventListener('online', () => setTimeout(look, 2000)); setInterval(look, EVERY); look(); // a connection that has just come back needs a moment
}
