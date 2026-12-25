// A public list of reports for the game's report tool (key B). Everybody may read it and add to it, without an account; a report can be changed or taken back
// only by the browser that made it. Runs inside worker.js when a database (DB) and a picture store (PHOTOS) are bound; see deploy.mjs.
//   GET  /reports/ping            { ok, app: 'campus-reports', open }
//   GET  /reports/list            newest first; [{ ...report, id, created, updated, photo }], photo: path of its picture or null
//   POST /reports/add             body: length of the text (4 bytes, big endian), the report as JSON, the picture as JPEG (may be missing); header x-report-key
//   POST /reports/change/ID       JSON { note, category, status }; header x-report-key
//   POST /reports/remove/ID       header x-report-key
//   GET  /reports/photo/ID.jpg
const MAX = { text: 8000, photo: 700000, note: 2000, list: 1000, all: 5000, day: 400, hour: 30 }; // hour: for one visitor
const ID = /^[\w-]{6,60}$/, KEY = /^[\w-]{20,100}$/, STATUS = ['open', 'fixed', 'wontfix'];
const TEXT = { category: 24, note: MAX.note, author: 40, place: 120, view: 160, mode: 16, quality: 12, version: 120 }, NUMBER = ['level', 'roll', 'fps', 'dpr', 'scale'];
const say = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } }), no = (status, error) => say({ error }, status);
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const plain = (s, n) => String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n);
const nums = (a, n) => (Array.isArray(a) && a.length === n && a.every((v) => Number.isFinite(v) && Math.abs(v) < 1e5) ? a : undefined);

// only what the tool knows, each in its own form; anything else is dropped
export function tidy(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null; const o = {};
  for (const k in TEXT) if (typeof r[k] === 'string' && r[k]) o[k] = plain(r[k], TEXT[k]);
  for (const k of NUMBER) if (Number.isFinite(r[k]) && Math.abs(r[k]) < 1e5) o[k] = r[k];
  o.status = STATUS.includes(r.status) ? r.status : 'open'; if (!o.view || !/^-?[\d.]+(,-?[\d.]+){6}$/.test(o.view)) return null;
  const p = r.point; if (p && typeof p === 'object') { o.point = {}; for (const k of ['x', 'y', 'h']) if (Number.isFinite(p[k]) && Math.abs(p[k]) < 1e5) o.point[k] = p[k]; o.point.world = nums(p.world, 3); o.point.normal = nums(p.normal, 3); }
  if (r.object && typeof r.object === 'object') { o.object = {}; for (const k of ['kind', 'name', 'id', 'material']) if (typeof r.object[k] === 'string' || Number.isFinite(r.object[k])) o.object[k] = plain(r.object[k], 120); }
  o.screen = nums(r.screen, 2); o.mark = nums(r.mark, 2); o.circle = nums(r.circle, 3); return o;
}

let ready = null;
const open = (env) => (ready ||= env.DB.batch(['CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, created INTEGER, updated INTEGER, body TEXT, photo INTEGER, key TEXT, who TEXT)', 'CREATE INDEX IF NOT EXISTS by_time ON reports (created)'].map((q) => env.DB.prepare(q))).catch((e) => { ready = null; throw e; }));

export async function reports(request, env, url) {
  const [, , what, last = ''] = url.pathname.split('/'), get = request.method === 'GET' || request.method === 'HEAD';
  if (!env.DB || !env.PHOTOS) return no(404, 'no shared list here');
  if (get && what === 'ping') return say({ ok: true, app: 'campus-reports', open: true });
  if (get && what === 'photo') {
    const id = last.replace(/\.jpg$/, ''); if (!ID.test(id)) return no(404, 'no such picture'); const f = await env.PHOTOS.get(id, { type: 'stream', cacheTtl: 3600 }); if (!f) return no(404, 'no such picture');
    return new Response(f, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'", 'x-robots-tag': 'noindex' } });
  }
  await open(env);
  if (get && what === 'list') {
    const { results } = await env.DB.prepare('SELECT id, created, updated, body, photo FROM reports ORDER BY created DESC LIMIT ?').bind(MAX.list).all();
    return say(results.map((r) => ({ ...JSON.parse(r.body), id: r.id, created: new Date(r.created).toISOString(), updated: new Date(r.updated).toISOString(), photo: r.photo ? `/reports/photo/${r.id}.jpg` : null })));
  }
  if (request.method !== 'POST') return no(405, 'not here');
  if (request.headers.get('origin') !== url.origin) return no(403, 'only from the game itself');
  const key = request.headers.get('x-report-key') || ''; if (!KEY.test(key)) return no(400, 'no key'); const mine = await hash('report ' + key), now = Date.now();
  if (+request.headers.get('content-length') > MAX.text + MAX.photo + 4) return no(413, 'too large');
  const buf = await request.arrayBuffer(); if (buf.byteLength > MAX.text + MAX.photo + 4) return no(413, 'too large');
  if (what === 'add') {
    let r = null, photo = null; try { const n = new DataView(buf).getUint32(0); if (n > MAX.text || n + 4 > buf.byteLength) return no(413, 'too large'); r = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); photo = buf.slice(4 + n); } catch (e) { return no(400, 'not a report'); }
    const id = r?.id, body = tidy(r); if (!body || !ID.test(id)) return no(400, 'not a report');
    const b = new Uint8Array(photo); if (b.length && !(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) return no(400, 'not a picture');
    const who = await hash(`${new Date(now).toISOString().slice(0, 10)} ${request.headers.get('cf-connecting-ip')}`); // tells visitors apart for a day, no address is kept
    const n = await env.DB.prepare('SELECT COUNT(*) AS every, COALESCE(SUM(created > ?), 0) AS day, COALESCE(SUM(created > ? AND who = ?), 0) AS hour FROM reports').bind(now - 864e5, now - 36e5, who).first();
    if (n.every >= MAX.all || n.day >= MAX.day || n.hour >= MAX.hour) return no(429, 'too many reports for now, try again later');
    const was = await env.DB.prepare('SELECT key FROM reports WHERE id = ?').bind(id).first(); if (was) return was.key === mine ? say({ ok: true, id }) : no(409, 'this number is taken'); // sent twice
    if (b.length) await env.PHOTOS.put(id, photo);
    await env.DB.prepare('INSERT INTO reports VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, now, now, JSON.stringify(body), b.length ? 1 : 0, mine, who).run(); return say({ ok: true, id });
  }
  if ((what === 'change' || what === 'remove') && ID.test(last)) {
    const was = await env.DB.prepare('SELECT body, key FROM reports WHERE id = ?').bind(last).first(); if (!was) return no(404, 'no such report'); if (was.key !== mine) return no(403, 'only the browser that made it can change it');
    if (what === 'remove') { await env.DB.prepare('DELETE FROM reports WHERE id = ?').bind(last).run(); await env.PHOTOS.delete(last); return say({ ok: true }); }
    let c; try { c = JSON.parse(new TextDecoder().decode(buf)); } catch (e) { return no(400, 'not a change'); } const old = JSON.parse(was.body), body = tidy({ ...old, ...Object.fromEntries(['note', 'category', 'status'].filter((k) => typeof c?.[k] === 'string').map((k) => [k, c[k]])) });
    await env.DB.prepare('UPDATE reports SET body = ?, updated = ? WHERE id = ?').bind(JSON.stringify(body), now, last).run(); return say({ ok: true });
  }
  return no(404, 'not here');
}
