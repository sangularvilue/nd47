// The public list of reports, where the page's own address keeps one (tools/front/reports.js). Everywhere else nobody answers and the tool stays
// in this browser. Same origin only. A report can be changed or taken back only with the random key of the browser that made it.
import { clean, isJpeg } from './sheet.js';

const KEY = 'nd47-report-key', MOST = 590000, SIDE = 1600, TEXT = 7900;
let spare = null; // where nothing can be stored the key lasts as long as the page
function key() {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (v) => v.toString(16).padStart(2, '0')).join('');
  try { let k = localStorage.getItem(KEY); if (!/^[\w-]{32,100}$/.test(k || '')) localStorage.setItem(KEY, (k = make())); return k; } catch (e) { return (spare ||= make()); }
}
async function ask(path, body, ms = 30000, own = true) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms), opt = { credentials: 'omit', mode: 'same-origin', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer', signal: stop.signal };
  try {
    const r = await fetch('/reports/' + path, body === undefined ? opt : { ...opt, method: 'POST', headers: own ? { 'x-report-key': key() } : {}, body }), json = /json/.test(r.headers.get('content-type') || '') ? await r.json() : null; if (r.ok && json) return json;
    throw Object.assign(new Error({ 403: 'only the browser that made this report can change it', 404: 'this report is no longer in the shared list', 409: 'its number is taken', 413: 'it is too large', 429: 'too many reports for now, the list takes more later' }[r.status] || 'the shared list cannot be reached'), { status: r.status });
  } catch (e) { throw e.name === 'AbortError' ? new Error('the shared list did not answer in time') : e instanceof TypeError ? new Error('no connection') : e; } finally { clearTimeout(t); }
}
// a picture small enough for the list: up to 1600 px on the long side, under 600 kB
export async function fitted(jpeg) {
  const im = await createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' })); let k = Math.min(1, SIDE / Math.max(im.width, im.height)); if (k === 1 && jpeg.byteLength < MOST) { im.close(); return jpeg; }
  try { for (let i = 0; i < 8; i++, k *= 0.85) { const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', i ? 0.7 : 0.8)); if (b && b.size < MOST) return await b.arrayBuffer(); } } finally { im.close(); }
  throw new Error('the picture is too large');
}
// only what a reader of the list needs; the list has its own names for the marks and for the drawn thing
const outward = (r) => ({ id: r.id, category: r.category, note: r.note, author: r.author, status: r.status, place: r.place, view: r.view, level: r.level, roll: r.roll, mode: r.mode, point: r.point && { x: r.point.x, y: r.point.y, h: r.point.h, world: r.point.world, normal: r.point.normal }, object: r.object && { kind: r.object.kind, name: r.object.name, material: r.object.mesh }, mark: r.marks.pin, circle: r.marks.circle, screen: r.screen, quality: r.quality, dpr: r.dpr, scale: r.scale, fps: r.fps, version: r.version });
// what others wrote is untrusted: the same check as an imported file, and pictures only from the list's own place
function inward(n) {
  const r = n && typeof n === 'object' ? clean({ ...n, object: n.object && { ...n.object, mesh: n.object.material }, marks: { pin: n.mark, circle: n.circle } }) : null; if (!r) return null;
  r.remote = { photo: n.photo === `/reports/photo/${r.id}.jpg` ? n.photo : null }; return r;
}

export function makeShared() {
  let asked = null;
  const me = {
    open: false,
    probe() { return (asked ||= ask('ping', undefined, 6000).then((p) => { me.open = p.ok === true && p.app === 'campus-reports' && p.open === true; }, (e) => { if (e.status !== 404) asked = null; }).then(() => me)); }, // asked when the tool is opened; a plain "not here" is remembered
    async list() { const l = await ask('list'); if (!Array.isArray(l)) throw new Error('the shared list cannot be read'); return l.map(inward).filter(Boolean); },
    async add(r, jpeg) {
      const text = new TextEncoder().encode(JSON.stringify(outward(r))); if (text.length > TEXT) throw new Error('the note is too long to share');
      const pic = jpeg && isJpeg(new Uint8Array(jpeg)) ? await fitted(jpeg) : new ArrayBuffer(0), n = new DataView(new ArrayBuffer(4)); n.setUint32(0, text.length); await ask('add', new Blob([n.buffer, text, pic]), 90000);
    },
    change: (r) => ask('change/' + r.id, JSON.stringify({ note: r.note, category: r.category, status: r.status })),
    remove: (id) => ask('remove/' + id, '').catch((e) => { if (e.status !== 404) throw e; }), // gone already is as good
    async photo(url) { const r = await fetch(url, { credentials: 'omit', mode: 'same-origin', redirect: 'error' }); if (!r.ok) throw new Error('no picture'); return r.arrayBuffer(); },
  };
  return me;
}
