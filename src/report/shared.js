// The shared list. Where the page's own address also runs the older app of this project (tools/front), its API answers at /api/…, and reports go
// into the same notes that app shows. Everywhere else the first question gets no answer and the tool stays in this browser. Same origin only.
// The right to write is a cookie the server set in exchange for the key of a share link (index.html, first script); this file never sees the key.
import { clean } from './sheet.js';

const PHOTOS = /^owner\/thumbs\/\w[\w.-]{1,160}$/, BACK = { walk: 'ground' }, THERE = { ground: 'walk', people: 'other', performance: 'other' }; // its categories are fewer
const q = (v, n = 3) => +v.toFixed(n), D = 180 / Math.PI;
// The older app's frame: metres, origin at a corner of the Main Building, turned with its front; heights as here
const O = [19.4, -28.5], A = Math.atan2(4.1, 99.4), C = Math.cos(A), S = Math.sin(A);
const turn = (x, y) => [x * C + y * S, x * S - y * C], to = (x, y) => turn(x - O[0], y - O[1]), from = (a, b) => [O[0] + a * C + b * S, O[1] + a * S - b * C];

export function toNote(r, ground, thumb) {
  const [x, h, y, tx, th, ty, fov] = r.view.split(',').map(Number), H = h + ground(x, y), T = th + ground(tx, ty), [cx, cz] = to(x, y), [dx, dz] = turn(tx - x, ty - y);
  const cam = { pos: [q(cx), q(H), q(cz)], yaw: q(Math.atan2(-dx, -dz) * D, 2), pitch: q(Math.atan2(T - H, Math.hypot(tx - x, ty - y)) * D, 2), roll: r.roll || 0, fov }, w = r.point?.world, at = w ? to(w[0], -w[2]) : null, n = r.point?.normal, m = n && turn(n[0], n[1]);
  const { author, ...game } = r; delete game.thumb; delete game.shared;
  return { id: r.id, kind: 'note', source: 'game', category: THERE[r.category] || r.category, note: r.note, author: author || '', status: r.status, created: r.created, pos: at ? [q(at[0]), q(w[1]), q(at[1])] : cam.pos, normal: m ? [q(m[0]), q(n[2]), q(m[1])] : [0, 1, 0],
    object: { path: r.object?.name || r.object?.kind || null, group: 'game', material: null }, plan: w ? { x: q(w[0], 2), y: q(-w[2], 2), h: q(w[1], 2) } : null, near_building: r.place ? { name: r.place } : null, cam, view: r.screen ? { w: r.screen[0], h: r.screen[1] } : null, ...(thumb ? { thumb } : {}), game };
}
// Notes of others are untrusted: the same check as an imported file, and nothing but a picture of the server's own kind of name
export function fromNote(n, ground) {
  if (!n || typeof n !== 'object') return null; let g = n.game && typeof n.game === 'object' ? n.game : null;
  if (!g) { // a note made in the older app
    const c = n.cam, ok = (l) => Array.isArray(l) && l.length === 3 && l.every((v) => Number.isFinite(v) && Math.abs(v) < 5000); if (!ok(c?.pos) || !Number.isFinite(c.yaw) || !Number.isFinite(c.pitch)) return null;
    const [x, y] = from(c.pos[0], c.pos[2]), a = c.yaw / D, p = Math.max(-1.5, Math.min(1.5, c.pitch / D)), [fx, fy] = from(c.pos[0] - Math.sin(a) * Math.cos(p) * 30, c.pos[2] - Math.cos(a) * Math.cos(p) * 30), fov = Math.min(120, Math.max(5, +c.fov || 50));
    g = { view: [q(x), q(c.pos[1] - ground(x, y)), q(y), q(fx), q(c.pos[1] + Math.sin(p) * 30 - ground(fx, fy)), q(fy), q(fov, 2)].join(','), place: n.near_building?.name, mode: 'older app', object: { kind: 'object', name: n.object?.path } };
    if (ok(n.pos)) { const [px, py] = from(n.pos[0], n.pos[2]); g.point = { x: q(px), y: q(py), h: q(n.pos[1] - ground(px, py)), world: [q(px), q(n.pos[1]), q(-py)] }; }
  }
  const mine = n.game_category || g.category, top = n.category, category = mine && (THERE[mine] || mine) === top ? mine : BACK[top] || top;
  const r = clean({ ...g, id: n.id, category, note: n.note, status: n.status || 'open', author: n.author, created: n.created, updated: n.updated || n.created }); if (!r) return null;
  r.remote = { photo: typeof n.thumb === 'string' && PHOTOS.test(n.thumb) ? '/hero/main/' + n.thumb : null, game: !!n.game }; return r;
}

async function ask(path, opt = {}, ms = 30000) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(path, { credentials: 'same-origin', mode: 'same-origin', redirect: 'error', cache: 'no-store', ...opt, signal: stop.signal }), json = /json/.test(r.headers.get('content-type') || '') ? await r.json() : null;
    if (r.status === 404 && !json) return null; if (!r.ok || !json) throw new Error(r.status === 403 ? 'this browser may not write there any more' : r.status === 429 ? 'too many at once, the server asks to wait an hour' : 'the server answered ' + r.status);
    return json;
  } catch (e) { throw e.name === 'AbortError' ? new Error('the server did not answer in time') : e instanceof TypeError ? new Error('no connection') : e; } finally { clearTimeout(t); }
}
const send = (id, body) => ask('/api/notes/' + encodeURIComponent(id), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export function makeShared(ground) {
  let asked = null;
  const me = {
    there: false, canWrite: false, badKey: false,
    probe() { // once per page, when the tool is opened for the first time
      return (asked ||= (async () => {
        me.badKey = (await window.__shareLink) === false;
        const p = await ask('/api/ping', {}, 6000); me.there = p?.ok === true && typeof p.app === 'string' && typeof p.canWrite === 'boolean'; me.canWrite = me.there && p.canWrite;
      })().catch(() => { asked = null; }).then(() => me));
    },
    async list() { const l = await ask('/api/notes'); if (!Array.isArray(l)) throw new Error('the server sent no list'); return l.map((n) => fromNote(n, ground)).filter(Boolean); },
    async add(r, jpeg) {
      let thumb = null; if (jpeg) { const u = await ask(`/api/upload?kind=thumbs&name=${encodeURIComponent(r.id)}.jpg`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpeg }, 90000); if (typeof u?.file === 'string' && PHOTOS.test(u.file)) thumb = u.file; else throw new Error('the server did not take the picture'); }
      if (!(await send(r.id, { ...toNote(r, ground, thumb), game_category: r.category }))) throw new Error('the server did not take the report');
    },
    // only what was changed is sent, the server keeps the rest of the note
    change: (r) => send(r.id, { category: THERE[r.category] || r.category, game_category: r.category, note: r.note, status: r.status }),
    remove: (id) => ask('/api/notes/' + encodeURIComponent(id), { method: 'DELETE' }),
    async photo(url) { const r = await fetch(url, { credentials: 'same-origin', mode: 'same-origin', redirect: 'error' }); if (!r.ok) throw new Error('no picture'); return r.blob(); },
  };
  return me;
}
