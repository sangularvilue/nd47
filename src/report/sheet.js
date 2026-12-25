// What a report is: its categories, the check every foreign record goes through, and the exported files (issues.json, issues.html).
import { parseView, viewLink } from '../viewlink.js';

export const CATEGORIES = [['shape', 'Wrong shape'], ['material', 'Wrong material or colour'], ['missing', 'Something is missing'], ['extra', 'Should not be there'], ['tree', 'Tree or plant'], ['ground', 'Walk or ground'], ['people', 'People'], ['performance', 'Slow or jerky'], ['other', 'Something else']];
export const STATUS = [['open', 'Open'], ['fixed', 'Fixed'], ['wontfix', 'Won’t fix']];
const label = (list, k) => list.find((c) => c[0] === k)?.[1] || k;
export const categoryName = (k) => label(CATEGORIES, k), statusName = (k) => label(STATUS, k);
export const NOTE = 2000;

export function newId(d = new Date()) {
  const r = crypto.getRandomValues(new Uint8Array(12)); return 'nd_' + d.toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '_') + '_' + Array.from(r, (v) => (v & 31).toString(36)).join('');
}
// Friends' files are untrusted: only known fields, of the right kind and length, get through. null = not a report
export function clean(r) {
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^[\w-]{4,60}$/.test(r.id) || !parseView(r.view)) return null;
  const text = (s, n) => (typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, n) : ''), num = (v, a, b) => (typeof v === 'number' && v >= a && v <= b ? v : null), nums = (l, n, lim) => (Array.isArray(l) && l.length === n && l.every((v) => num(v, -lim, lim) != null) ? l.slice() : null);
  const one = (list, k, d) => (list.some((c) => c[0] === k) ? k : d), date = (s, d) => { const t = typeof s === 'string' ? new Date(s) : NaN; return isNaN(t) ? d : t.toISOString(); }, created = date(r.created, new Date(0).toISOString());
  const p = r.point, world = nums(p?.world, 3, 1e5), lv = num(r.level, -1, 20);
  return {
    id: r.id, created, updated: date(r.updated, created), category: one(CATEGORIES, r.category, 'other'), status: one(STATUS, r.status, 'open'), note: text(r.note, NOTE), place: text(r.place, 120), author: text(r.author, 40),
    view: r.view, level: Number.isInteger(lv) ? lv : null, roll: num(r.roll, -90, 90) || 0, mode: text(r.mode, 12),
    point: world && num(p.x, -1e5, 1e5) != null && num(p.y, -1e5, 1e5) != null && num(p.h, -1e4, 1e4) != null ? { x: p.x, y: p.y, h: p.h, world, normal: nums(p.normal, 3, 1.001), distance: num(p.distance, 0, 1e5) } : null,
    object: r.object && typeof r.object === 'object' ? { kind: text(r.object.kind, 24), name: text(r.object.name, 120), mesh: text(r.object.mesh, 160) } : null,
    marks: { pin: nums(r.marks?.pin, 2, 1), circle: nums(r.marks?.circle, 3, 2) },
    quality: text(r.quality, 12), dpr: num(r.dpr, 0, 20), scale: num(r.scale, 0, 20), fps: num(r.fps, 0, 1000), screen: nums(r.screen, 2, 2e4), version: text(r.version, 120),
  };
}
export const isJpeg = (b) => b && b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
export const whereText = (r) => [r.object?.name || r.object?.kind, r.place && r.place !== r.object?.name ? (r.object ? 'near ' : '') + r.place : ''].filter(Boolean).join(', ') || 'No place marked';
export const pointText = (r) => (r.point ? `x ${r.point.x.toFixed(1)}, y ${r.point.y.toFixed(1)}, ${r.point.h.toFixed(1)} m above ground` : 'no spot marked');

const forFile = (r, has) => { const { thumb, shared, remote, imported, mine, ...q } = r; return { ...q, photo: has ? `photos/${r.id}.jpg` : null, link: viewLink(r) }; };
export const issuesJson = (list, has) => JSON.stringify({ format: 'nd47-issues', formatVersion: 1, exported: new Date().toISOString(), coordinates: 'plan metres: x east, y north, h above ground; view = x,h,y,tx,th,ty,fov; world = three.js x, y up, z south; normal = east, north, up; marks = fractions of the picture width and height, circle radius of its width', issues: list.map((r) => forFile(r, has(r.id))) }, null, 1);

export const esc = (s) => String(s ?? '').replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
export function issuesHtml(list, has) {
  const card = (r, i) => `<article id="${esc(r.id)}"><a href="${has(r.id) ? `photos/${esc(r.id)}.jpg` : '#' + esc(r.id)}">${has(r.id) ? `<img loading="lazy" src="photos/${esc(r.id)}.jpg" alt="Picture of report ${i + 1}">` : '<span class="none">No picture</span>'}</a>
<h2>${i + 1}. ${esc(categoryName(r.category))} <small class="${esc(r.status)}">${esc(statusName(r.status))}</small></h2>
<p class="note">${esc(r.note) || '<i>No note</i>'}</p>
<p>${esc(whereText(r))}<br>${esc(pointText(r))}</p>
<p class="tech">View <code>${esc(r.view)}</code>${r.level != null ? ` level ${esc(r.level)}` : ''}<br>${r.author ? `By ${esc(r.author)}, ` : ''}${esc(new Date(r.created).toLocaleString('en-US'))}, quality ${esc(r.quality)}, pixel ratio ${esc(r.dpr)}, ${esc(r.fps ?? '?')} frames per second<br>Version ${esc(r.version || 'unknown')}<br>${esc(r.id)}</p>
<p><a href="${esc(viewLink(r))}" target="_blank" rel="noopener noreferrer">Open this view in the game</a></p></article>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; base-uri 'none'">
<title>Game Day: ${list.length} reported problems</title><style>
body { margin: 0; padding: 24px; background: #f4f3ef; color: #1b1c1f; font: 15px/1.45 system-ui, sans-serif; } h1 { font-size: 26px; margin: 0 0 4px; } main { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 400px), 1fr)); gap: 22px; margin-top: 20px; }
article { background: #fff; border: 1px solid #d8d6cf; padding: 0 16px 6px; break-inside: avoid; overflow-wrap: anywhere; } article > a { display: block; margin: 0 -16px; background: #22252a; } img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: contain; } .none { display: block; padding: 60px 0; text-align: center; color: #cfcfca; }
h2 { font-size: 18px; margin: 14px 0 6px; } h2 small { font-size: 13px; font-weight: 600; color: #a3261f; } h2 .fixed { color: #1f6b35; } h2 .wontfix { color: #5c5c58; } p { margin: 8px 0; } .note { white-space: pre-wrap; font-size: 16px; } .tech { color: #5a5a55; font-size: 13px; } a { color: #14417a; } @media print { body { background: #fff; padding: 0; } main { grid-template-columns: 1fr 1fr; } }
</style></head><body><h1>Game Day: ${list.length} reported ${list.length === 1 ? 'problem' : 'problems'}</h1><div>Exported ${esc(new Date().toLocaleString('en-US'))}. Coordinates are plan metres, x east and y north.</div><main>
${list.map(card).join('\n')}
</main></body></html>`;
}
