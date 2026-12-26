// Report a problem (key B): holds the picture still, lets the player point at what is wrong, and keeps a list in this browser. Loaded at the first use.
// Nothing is uploaded, unless the page's own address keeps a public list of reports (src/report/shared.js); the dialog says so before anything is saved.
// The whole list can be saved as a ZIP: issues.json, issues.html and the pictures.
import * as store from './report/store.js';
import { writeZip, readZip } from './report/zip.js';
import { CATEGORIES, STATUS, NOTE, categoryName, statusName, newId, clean, isJpeg, whereText, pointText, issuesJson, issuesHtml } from './report/sheet.js';
import { readDepth, pickPoint, nameThing, meshAt } from './report/pick.js';
import { makeShared } from './report/shared.js';
import { isTouch } from './touch.js';
import { parseView, viewOf, viewLink } from './viewlink.js';

const CSS = `
#report { position: fixed; inset: 0; z-index: 25; background: #08090b; touch-action: none; -webkit-user-select: none; user-select: none; }
#report .rshot { position: absolute; cursor: crosshair; touch-action: none; } #report .rshot canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
#report .rbar { position: absolute; left: 50%; top: calc(14px + var(--st)); transform: translateX(-50%); width: max-content; max-width: calc(100vw - 20px); box-sizing: border-box; display: flex; align-items: center; gap: 8px 14px; background: rgba(10,11,13,0.88); padding: 8px 8px 8px 16px; }
#report .rbar p { margin: 0; font-size: 15px; line-height: 1.35; } #report .rbar p b { display: block; font-family: var(--cond); font-weight: 600; font-size: 19px; } #report .rbar .btns { flex: none; flex-wrap: nowrap; gap: 8px; }
#report button { font-size: 15px; padding: 9px 13px; text-transform: none; } #report button[aria-pressed=true] { background: #f3f2ee; color: #14161a; border-color: #f3f2ee; }
#report .rform { position: absolute; top: calc(84px + var(--st)); width: 330px; max-height: calc(100% - 100px - var(--st) - var(--sb)); overflow: auto; box-sizing: border-box; background: rgba(10,11,13,0.93); padding: 16px 18px; touch-action: pan-y; } #report .rform.l { left: calc(16px + var(--sl)); } #report .rform.r { right: calc(16px + var(--sr)); }
#report h2 { font-family: var(--cond); font-weight: 600; font-size: 21px; margin: 0; } #report .where { font-size: 14px; line-height: 1.4; margin: 4px 0 12px; color: #dcdbd6; overflow-wrap: anywhere; } #report .where small { display: block; font-size: 13px; color: var(--dim); }
#report .rform > .btns { position: sticky; bottom: calc(-16px); margin: 0 -18px -16px; padding: 10px 18px calc(14px + var(--sb)); gap: 8px; background: #0d0e11; } #report .public { flex-basis: 100%; margin: 0; font-size: 14px; line-height: 1.35; color: var(--gold); } #report .offer { flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; font-size: 14.5px; }
#report .rform .msg { flex-basis: 100%; margin: 0; } #report .rform .msg:empty { display: none; }
#report fieldset { border: 0; margin: 0 0 12px; padding: 0; } #report legend, #report .lab { font-family: var(--cond); font-size: 16px; padding: 0; margin: 0 0 6px; display: block; } #report .cats { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; } #report .cats button { padding: 9px 8px; line-height: 1.15; min-height: 42px; text-align: left; }
#report textarea { width: 100%; box-sizing: border-box; min-height: 84px; resize: vertical; background: #0b0c0e; color: #fff; border: 1px solid var(--line); padding: 9px 11px; font: 16px/1.4 'Barlow', system-ui, sans-serif; margin: 0 0 12px; -webkit-user-select: text; user-select: text; }
#report .msg { font-size: 14px; line-height: 1.4; margin-top: 10px; min-height: 1.4em; } #report .msg.err { color: #ff9a90; }
#report .rlist { position: absolute; inset: 0; display: flex; flex-direction: column; background: #101215; touch-action: pan-y; } #report .rhead { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; padding: calc(16px + var(--st)) calc(20px + var(--sr)) 12px calc(20px + var(--sl)); border-bottom: 1px solid var(--line); } #report .rhead div:first-child { flex: 1 1 260px; } #report .rhead p { margin: 3px 0 0; font-size: 14px; color: var(--dim); } #report .rhead .msg { flex-basis: 100%; margin: 0; } #report .rhead .msg:empty { display: none; }
#report .items { flex: 1; overflow: auto; padding: 16px calc(20px + var(--sr)) calc(24px + var(--sb)) calc(20px + var(--sl)); display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 430px), 1fr)); gap: 14px; align-content: start; overscroll-behavior: contain; }
#report .item { display: grid; grid-template-columns: 168px 1fr; gap: 0 14px; background: #181b1f; align-items: start; } #report .item.edit { grid-template-columns: 1fr; } #report .thumb { padding: 0; border: 0; background: #22252a; width: 168px; aspect-ratio: 16 / 10; overflow: hidden; } #report .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; } #report .thumb:hover { opacity: .85; }
#report .body { padding: 10px 12px 12px 0; min-width: 0; } #report .item.edit .body { padding: 14px; } #report .body h3 { font-family: var(--cond); font-weight: 600; font-size: 18px; margin: 0; } #report .body h3 small { font-weight: 500; font-size: 14px; color: var(--gold); margin-left: 8px; } #report .body p { margin: 4px 0; font-size: 14.5px; line-height: 1.4; overflow-wrap: anywhere; white-space: pre-wrap; max-height: 8.4em; overflow: auto; } #report .body .meta { color: var(--dim); font-size: 13px; } #report .body .btns { gap: 6px; margin-top: 8px; } #report .body .btns button { font-size: 14px; padding: 7px 10px; } #report .stat { display: flex; gap: 6px; margin-bottom: 12px; }
#report label.lab input { display: block; width: 100%; box-sizing: border-box; margin: 6px 0 10px; background: #0b0c0e; color: #fff; border: 1px solid var(--line); padding: 8px 11px; font: 16px 'Barlow', system-ui, sans-serif; -webkit-user-select: text; user-select: text; }
#report input.link { width: 100%; box-sizing: border-box; margin-top: 8px; background: #0b0c0e; color: #fff; border: 1px solid var(--line); padding: 8px; font: 13px ui-monospace, Consolas, monospace; -webkit-user-select: text; user-select: text; } #report .danger { background: var(--red); border-color: var(--red); } #report .empty { grid-column: 1 / -1; color: var(--dim); font-size: 16px; line-height: 1.5; max-width: 560px; }
@media (max-width: 760px), (max-height: 460px) { #report .rbar { align-items: stretch; flex-direction: column; width: calc(100vw - 20px); padding: 10px 12px; } #report .items { padding-left: calc(10px + var(--sl)); padding-right: calc(10px + var(--sr)); } #report .thumb { width: 118px; } #report .item { grid-template-columns: 118px 1fr; } }
@media (max-width: 760px) and (min-height: 461px) { #report .rform, #report .rform.l, #report .rform.r { left: 0; right: 0; width: auto; top: auto; bottom: 0; max-height: 50%; } #report .rform.up { bottom: auto; top: 0; padding-top: calc(16px + var(--st)); } }
body.touch #report button { min-height: 44px; min-width: 44px; } body.touch #report .rform :is(textarea, input, .cats button) { scroll-margin: 12px 0 calc(130px + var(--sb)); }
/* phones: the note first, so that it is in sight without scrolling */
body.touch #report .rform { display: flex; flex-direction: column; } body.touch #report .rform > * { flex: none; } body.touch #report .rform > fieldset { order: 1; } body.touch #report .rform > .btns { order: 2; } body.touch #report textarea { min-height: 72px; resize: none; } body.touch #report .body .btns button { font-size: 15px; }
@media (max-height: 460px) { #report .rbar { width: auto; max-width: min(430px, calc(100vw - 40px)); } #report .rform { top: calc(10px + var(--st)); max-height: calc(100% - 20px - var(--st) - var(--sb)); width: 384px; } #report .rform > .btns { padding-bottom: 12px; gap: 6px; } #report .rform > .btns > button { padding: 9px 10px; font-size: 14.5px; } #report:has(.rform.l) .rbar { left: auto; right: calc(16px + var(--sr)); transform: none; } #report:has(.rform.r) .rbar { left: calc(16px + var(--sl)); transform: none; } }
/* the on-screen keyboard is up: only what is being typed, and the buttons, in the part of the page that is left */
body.kb #report .rbar, body.kb #report .rform > :is(h2, fieldset, .where) { display: none; } body.kb #report .rform, body.kb #report .rform.up { top: var(--vt); bottom: auto; max-height: var(--vh); padding-top: calc(12px + var(--st)); } body.kb #report .rform > .btns { position: static; } body.kb #report .rform :is(textarea, input) { scroll-margin: 8px 0; } body.kb #report .rlist { bottom: var(--kb); }`;

// text goes in as text, never as markup
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) { const v = props[k]; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k.includes('-') || k === 'role' || k === 'for') e.setAttribute(k, v); else e[k] = v; } e.append(...kids.filter((x) => x != null)); return e; }
const button = (text, onclick, cls = '') => el('button', { type: 'button', class: cls, onclick }, text);
const toJpeg = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? b.arrayBuffer().then(ok, no) : no(new Error('the browser returned no picture'))), 'image/jpeg', q));
// phones hand a file to the share sheet (Save to Files, mail); everywhere else, and when the sheet will not open, it is a download
const saveFile = (blob, name) => { const file = isTouch && navigator.canShare ? new File([blob], name, { type: blob.type || 'application/zip' }) : null; if (file && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') download(blob, name); }); else download(blob, name); };
const download = (blob, name) => { const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
const WIDE = 1280, CLICK = isTouch ? 'Tap' : 'Click';

let version = null; // which release is running: a ?v= stamp if the page carries one, else when the server last changed the page
async function gameVersion() {
  if (version != null) return version; const stamps = new Set([new URL(import.meta.url).searchParams.get('v'), ...[...document.querySelectorAll('script[src], link[href]')].map((e) => new URL(e.src || e.href, location.href)).filter((u) => u.origin === location.origin).map((u) => u.searchParams.get('v'))]); stamps.delete(null);
  let date = ''; try { const h = (await fetch(location.pathname, { method: 'HEAD', signal: AbortSignal.timeout?.(4000) })).headers, t = h.get('last-modified'); date = t ? 'page of ' + new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : ''; } catch (e) { /* offline: the stamp has to do */ }
  return (version = [...stamps].map((v) => 'v' + v).concat(date || []).join(', '));
}

// host: { renderer, camera, scene, render, depthTexture(), ground(x, y), data, people(), info() → { mode, level, roll, place, quality, dpr, scale, fps, credit }, go(view), closed({ back, saved }) }
export function makeReport(host) {
  document.head.append(el('style', {}, CSS)); gameVersion();
  let root = null, shot = null, urls = [], esc = null, busy = false, sending = null; const shared = makeShared();
  const PUBLIC = 'Everyone can see your report: picture, note and name.';
  // a record's `shared`: 'queued' = saved under that sentence and still to be sent, 'public' = sent by this browser; without it the report is only here
  const plain = ({ remote, mine, ...r }) => r; // as it is stored here
  const onWay = new Map(), sent = new Set(); // a report on its way is not sent a second time
  function share(r, jpeg) { let p = onWay.get(r.id); if (!p) { p = shared.add(r, jpeg).then(() => { r.shared = 'public'; sent.add(r.id); return store.put(plain(r)).catch(() => {}); }).finally(() => onWay.delete(r.id)); onWay.set(r.id, p); } return p; }
  // reports that could not be sent when they were saved go out the next time the tool is open
  const sendQueued = () => (sending ||= (async () => {
    let trouble = ''; if ((await shared.probe()).open) for (const r of await store.all()) if (r.shared === 'queued') try { await share(r, await store.photo(r.id)); } catch (e) { trouble = e.message; if (![400, 409, 413].includes(e.status)) break; } // one bad report does not hold up the others, a list out of reach does
    return trouble;
  })().catch((e) => e.message).then((t) => { if (t) console.warn('report: not sent', t); return t; }).finally(() => { sending = null; }));

  // While the tool is open the game must not hear anything: not the note being typed, not the mouse
  function keys(e) {
    if (e.type === 'keydown' && !e.isComposing) {
      const t = e.target, typing = t instanceof HTMLTextAreaElement || t instanceof HTMLInputElement;
      if (e.code === 'Escape') { e.preventDefault(); if (typing) t.blur(); else esc?.(); }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && shot?.save) { e.preventDefault(); shot.save(); }
      else if (e.key === 'Enter' && shot && !shot.form && !(t instanceof HTMLButtonElement)) { e.preventDefault(); shot.mark([0.5, 0.5]); }
      else if (e.key === 'Tab') trap(e);
    }
    e.stopPropagation();
  }
  function trap(e) { const l = [...root.querySelectorAll('button, textarea, input')].filter((b) => !b.disabled && b.offsetParent); if (!l.length) return; const i = l.indexOf(document.activeElement), n = i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + l.length) % l.length; e.preventDefault(); l[n].focus(); }
  const EV = ['keydown', 'keyup', 'keypress'], MOUSE = ['mousemove', 'mousedown', 'mouseup', 'click', 'wheel', 'pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend'];
  function mount() { if (root) return; root = el('div', { id: 'report', role: 'dialog', 'aria-label': 'Report a problem', 'aria-modal': 'true' }); for (const t of MOUSE) root.addEventListener(t, (e) => e.stopPropagation(), { passive: true }); document.body.append(root); for (const t of EV) addEventListener(t, keys, true); addEventListener('resize', layout); }
  function close(out = {}) { if (!root) return; for (const t of EV) removeEventListener(t, keys, true); removeEventListener('resize', layout); freeUrls(); root.remove(); root = shot = esc = null; busy = false; host.closed(out); }
  function freeUrls() { for (const u of urls) URL.revokeObjectURL(u); urls = []; }

  // ---- the picture
  function freeze() {
    const { renderer, camera } = host, cv = renderer.domElement; camera.updateMatrixWorld(); host.render();
    const k = Math.min(1, WIDE / Math.max(cv.width, cv.height)), w = Math.round(cv.width * k), h = Math.round(cv.height * k), pic = el('canvas', { width: w, height: h }), g = pic.getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, w, h);
    const info = host.info(); if (info.credit) { g.font = `${Math.round(h / 55)}px sans-serif`; g.textAlign = 'right'; g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 4; g.fillText(info.credit, w - 8, h - 8); }
    let depth = null; try { depth = readDepth(renderer, host.depthTexture(), w, h, camera.far); } catch (e) { console.warn('report: no depth', e); }
    return { pic, w, h, info, view: viewOf(camera, host.ground), at: { w, h, depth, far: camera.far, inverse: camera.projectionMatrixInverse.clone(), matrix: camera.matrixWorld.clone(), position: camera.position.clone().setFromMatrixPosition(camera.matrixWorld) }, pin: null, circle: null, point: null, object: null, category: null, form: null, screen: [innerWidth, innerHeight] };
  }
  function drawMarks(g, w, h, s, px = 1) { // white under red, readable on brick, sky and grass
    for (const [col, lw] of [['rgba(255,255,255,0.95)', 7 * px], ['#e0242e', 3.5 * px]]) {
      g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
      if (s.circle) { g.beginPath(); g.arc(s.circle[0] * w, s.circle[1] * h, s.circle[2] * w, 0, 7); g.stroke(); }
      if (s.pin) { const x = s.pin[0] * w, y = s.pin[1] * h, r = 11 * px; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * r * 0.35, y + b * r * 0.35); g.lineTo(x + a * r * 1.5, y + b * r * 1.5); } g.stroke(); }
    }
  }
  function layout() { if (!shot?.box) return; const W = root.clientWidth, H = root.clientHeight, k = Math.min(W / shot.w, H / shot.h), w = shot.w * k, h = shot.h * k, s = shot.box.style; s.width = w + 'px'; s.height = h + 'px'; s.left = (W - w) / 2 + 'px'; s.top = (H - h) / 2 + 'px'; paint(); }
  function paint() { const c = shot.over, r = Math.min(2, devicePixelRatio || 1), w = shot.box.clientWidth, h = shot.box.clientHeight; c.width = w * r; c.height = h * r; drawMarks(c.getContext('2d'), c.width, c.height, shot, r); }

  function point() { // step 1: what is wrong?
    const s = shot; s.over = el('canvas'); s.box = el('div', { class: 'rshot' }, s.pic, s.over); s.count = button('My list', () => list());
    s.tip = el('p', { role: 'status' }); s.whole = button('Whole picture', () => { s.pin = s.circle = s.point = s.object = null; paint(); form(); });
    root.replaceChildren(s.box, el('div', { class: 'rbar' }, s.tip, el('div', { class: 'btns' }, s.whole, s.count, button('Cancel', () => leave()))));
    tip(CLICK + ' the spot that is wrong', 'Drag to draw a circle round it.'); layout(); const n = () => store.count().then((c) => { s.count.textContent = shared.open ? 'All reports' : `My list (${c})`; }).catch(() => {}); n(); shared.probe().then(() => { n(); if (shot === s && s.form) form(); sendQueued(); });
    let id = null, from = null; const uv = (e) => { const r = s.box.getBoundingClientRect(); return [Math.min(0.9999, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(0.9999, Math.max(0, (e.clientY - r.top) / r.height))]; };
    const size = (a, b) => Math.hypot((a[0] - b[0]) * s.w, (a[1] - b[1]) * s.h) / s.w, small = () => 9 / s.box.clientWidth;
    s.box.addEventListener('pointerdown', (e) => { if (id != null || e.button) return; id = e.pointerId; try { s.box.setPointerCapture(id); } catch (x) { /* the pointer is gone already */ } from = uv(e); s.was = s.circle; document.activeElement?.blur?.(); });
    s.box.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const r = size(from, uv(e)); s.circle = r > small() ? [...from, r] : s.was; paint(); });
    s.box.addEventListener('pointercancel', (e) => { if (e.pointerId === id) { id = null; s.circle = s.was; paint(); } });
    s.box.addEventListener('pointerup', (e) => { if (e.pointerId !== id) return; id = null; const r = size(from, uv(e)); if (r > small()) { s.circle = [...from, Math.min(2, r)]; if (!s.pin || size(s.pin, from) > r) s.mark(from); else { paint(); form(); } } else { if (s.circle && size(s.circle, from) > s.circle[2]) s.circle = null; s.mark(from); } });
    s.mark = (p) => {
      s.pin = p; s.flip = false; const hit = pickPoint(s.at, p[0], p[1]); s.point = null; s.object = { kind: s.at.depth ? 'sky' : '', name: s.at.depth ? 'Sky' : '', mesh: '' };
      if (hit) {
        const { x, y, z } = hit.world, q = (v, n = 3) => +v.toFixed(n); s.point = { x: q(x), y: q(-z), h: q(y - host.ground(x, -z)), world: [q(x), q(y), q(z)], normal: hit.normal ? [q(hit.normal.x), q(-hit.normal.z), q(hit.normal.y)] : null, distance: q(hit.distance, 2) };
        let mesh = ''; try { mesh = meshAt(host.scene, hit.world); } catch (e) { console.warn('report: mesh', e); } s.object = { ...nameThing({ data: host.data, people: host.people(), ground: host.ground }, x, -z, y, hit.normal?.y ?? 1), mesh };
      }
      paint(); form();
    };
    esc = () => leave('Press Escape');
  }
  function tip(head, more) { shot.tip.replaceChildren(el('b', {}, head), more); }
  // a report that has been started asks once before it is thrown away
  function kept(again) { const s = shot; if (!s?.form || s.asked === again || !(s.note.value.trim() || s.category)) return false; s.asked = again; say(s.msg, `Not saved yet. ${again} again to discard this report.`, true); s.msg.scrollIntoView({ block: 'nearest' }); return true; }
  const leave = (how = 'Press Cancel') => { if (!(busy && shot) && !kept(how)) close({ back: true }); };

  function choice(items, get, set, cls = 'cats') { const box = el('div', { class: cls }), show = () => { for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.k === get()); }; for (const [k, t] of items) { const b = button(t, () => { set(k); show(); }); b.dataset.k = k; box.append(b); } show(); return box; }

  function form() { // step 2: what kind of problem, and a note
    const s = shot; if (!s.form) {
      s.where = el('div', { class: 'where' }); s.msg = el('div', { class: 'msg', role: 'status' }); s.note = el('textarea', { id: 'rNote', maxLength: NOTE, placeholder: 'What should it look like?' }); s.go = button('Save report', () => s.save(), 'primary');
      s.uncircle = button('Remove circle', () => { s.circle = null; paint(); form(); });
      s.name = el('input', { type: 'text', maxLength: 40, autocomplete: 'off', 'aria-label': 'Your name' }); s.names = el('label', { class: 'lab hidden' }, 'Your name (if you like)', s.name); s.public = el('p', { class: 'public' }, PUBLIC);
      s.form = el('div', { class: 'rform' }, el('h2', {}, 'What is wrong here?'), s.where, el('fieldset', {}, el('legend', {}, 'Kind of problem'), choice(CATEGORIES, () => s.category, (k) => { s.category = k; s.msg.textContent = ''; })), el('label', { class: 'lab', for: 'rNote' }, 'Note'), s.note, s.names, el('div', { class: 'btns' }, s.msg, s.public, s.go, s.uncircle, button('Move panel', () => { s.flip = !s.flip; form(); }), button('Cancel', () => leave())));
      s.save = () => save(); root.append(s.form);
    }
    s.told = shared.open; for (const e of [s.names, s.public]) e.classList.toggle('hidden', !s.told); s.uncircle.classList.toggle('hidden', !s.circle); s.whole.classList.toggle('hidden', !s.pin && !s.circle);
    s.where.replaceChildren(whereText({ ...s, place: s.info.place }), el('small', {}, s.pin ? (s.point ? pointText(s) : 'no position in the sky') : 'the whole picture'));
    const [u, v] = s.pin || [0, 0], c = s.form.classList, flip = !!s.flip; c.toggle('r', (u < 0.5) !== flip); c.toggle('l', (u < 0.5) === flip); c.toggle('up', (v > 0.5) !== flip);
    tip(CLICK + (s.pin ? ' again to move the mark' : ' a spot, or keep the whole picture'), 'Drag to draw a circle round it.');
  }

  async function save() {
    const s = shot; if (busy) return; if (!s.category) { say(s.msg, 'Choose the kind of problem first.', true); return; }
    const told = s.told; busy = true; s.go.disabled = true; say(s.msg, 'Saving…'); // only a report saved under the sentence about everyone is sent
    let rec, jpeg; try {
      const c = el('canvas', { width: s.w, height: s.h }), g = c.getContext('2d', { alpha: false }); g.drawImage(s.pic, 0, 0); drawMarks(g, s.w, s.h, s, Math.max(1, s.w / 850)); jpeg = await toJpeg(c, 0.8);
      const t = el('canvas', { width: 336, height: 210 }), k = Math.max(336 / s.w, 210 / s.h), cut = (a, b, f) => Math.min(0, Math.max(b - a, b / 2 - f * a)), p = s.circle || s.pin || [0.5, 0.5]; t.getContext('2d').drawImage(c, cut(s.w * k, 336, p[0]), cut(s.h * k, 210, p[1]), s.w * k, s.h * k);
      const now = new Date(), i = s.info, q = (v, n) => (Number.isFinite(v) ? +v.toFixed(n) : null), r4 = (l) => l && l.map((v) => q(v, 4));
      rec = clean({ id: newId(now), created: now.toISOString(), updated: now.toISOString(), category: s.category, note: s.note.value.trim(), status: 'open', place: i.place, view: s.view, level: i.level, roll: q(i.roll, 1), mode: i.mode, point: s.point, object: s.object, marks: { pin: r4(s.pin), circle: r4(s.circle) }, quality: i.quality, dpr: q(i.dpr, 2), scale: q(i.scale, 2), fps: q(i.fps, 1), screen: s.screen, version: await gameVersion() });
      if (!rec) throw new Error('this camera position cannot be described');
      rec.thumb = await toJpeg(t, 0.75); if (told) { rec.author = clean({ ...rec, author: s.name.value.trim() }).author; rec.shared = 'queued'; }
    } catch (e) { console.warn('report', e); if (shot === s) { busy = false; s.go.disabled = false; say(s.msg, 'Could not make the report: ' + e.message, true); } return; }
    if (shot !== s) { busy = false; return; } // cancelled meanwhile
    let kept = true; try { await store.put(rec, jpeg); } catch (e) { kept = false; if (told) try { await share(rec, jpeg); kept = true; } catch (x) { console.warn('report: not sent', x.message); }
      if (!kept) { // nothing typed is lost: it can still leave as a file
      busy = false; if (shot !== s) return; s.go.disabled = false; say(s.msg, e.message, true); s.msg.append(' ', button('Download this report', () => saveFile(pack([rec], new Map([[rec.id, new Uint8Array(jpeg)]])), `${rec.id}.zip`))); return;
      } }
    const n = await store.count().catch(() => 0); close({ back: true, saved: n || 1 }); if (rec.shared === 'queued') share(rec, jpeg).then(() => host.say('Report shared', 'Everyone can see it in the list'), (e) => { console.warn('report: not sent', e.message); host.say('Report saved, not shared yet', `It stays in this browser (${e.message}) and is sent the next time you ${isTouch ? 'open the reports' : 'press B'}.`); });
  }
  const say = (m, text, err = false) => { m.textContent = text; m.classList.toggle('err', err); };

  // ---- the list
  const pack = (l, photos) => { const has = (id) => photos.has(id); return writeZip([{ name: 'issues.json', data: issuesJson(l, has) }, { name: 'issues.html', data: issuesHtml(l, has) }, ...l.filter((r) => has(r.id)).map((r) => ({ name: `photos/${r.id}.jpg`, data: photos.get(r.id), time: new Date(r.created) }))]); };
  // this browser's reports and, where there is a public list, everybody's; what the list says of a report counts
  let trouble = ''; async function everything() {
    let mine = [], theirs = []; trouble = ''; try { mine = await store.all(); } catch (e) { trouble = e.message; if (!shared.open) throw e; }
    if (!shared.open) return mine; try { theirs = await shared.list(); } catch (e) { trouble = `The shared list cannot be read right now: ${e.message}. These are the reports in this browser.`; return mine.map((r) => ({ ...r, mine: r.shared === 'public' })); }
    const all = new Map(mine.map((r) => [r.id, r.shared === 'public' ? { ...r, shared: 'gone' } : r])); for (const r of theirs) { const o = all.get(r.id), mine = o?.shared === 'gone' || o?.shared === 'queued' || sent.has(r.id); all.set(r.id, { ...r, created: mine && o ? o.created : r.created, thumb: o?.thumb || null, shared: 'public', mine }); }
    return [...all.values()].sort((p, q) => (p.created < q.created ? 1 : -1));
  }
  async function exportAll(m) {
    const l = await everything(), photos = new Map(); let i = 0; for (const r of l) { say(m, `Collecting pictures… ${++i} of ${l.length}`); let p = await store.photo(r.id).catch(() => null); if (!p && r.remote?.photo) p = await shared.photo(r.remote.photo).then((b) => (isJpeg(new Uint8Array(b)) ? b : null)).catch(() => null); if (p) photos.set(r.id, new Uint8Array(p)); }
    const blob = pack(l, photos); saveFile(blob, `nd47-issues-${new Date().toISOString().slice(0, 10)}.zip`); return `Exported ${l.length} ${l.length === 1 ? 'report' : 'reports'}, ${(blob.size / 1e6).toFixed(1)} MB. Open issues.html in the ZIP to look through them.`;
  }
  async function importFiles(files, m) {
    const have = new Map((await store.all()).map((r) => [r.id, r])); let added = 0, newer = 0, same = 0, bad = 0, bare = 0;
    for (const f of files) {
      say(m, `Reading ${f.name}…`); if (f.size > 2e9) throw new Error(f.name + ' is too large'); const buf = await f.arrayBuffer(), b = new Uint8Array(buf); let zip = null, root2 = '', text;
      if (b[0] === 0x50 && b[1] === 0x4b) { zip = readZip(buf); const j = [...zip.keys()].find((n) => /(^|\/)issues\.json$/.test(n) && !n.startsWith('__MACOSX')); if (!j) throw new Error(`${f.name} holds no issues.json`); root2 = j.slice(0, -11); text = new TextDecoder().decode(await zip.get(j)()); } else text = new TextDecoder().decode(b);
      let j; try { j = JSON.parse(text); } catch (e) { throw new Error(f.name + ' is not a list of reports'); } if (!Array.isArray(j?.issues)) throw new Error(f.name + ' is not a list of reports');
      for (const raw of j.issues.slice(0, 20000)) {
        const r = clean(raw); if (!r) { bad++; continue; } const old = have.get(r.id); if (old && old.updated >= r.updated) { same++; continue; }
        let jpeg = null; const get = zip?.get(`${root2}photos/${r.id}.jpg`); if (get) { const d = await get().catch(() => null); if (isJpeg(d)) jpeg = d.slice().buffer; }
        r.thumb = (jpeg && (await thumbOf(jpeg).catch(() => null))) || old?.thumb || null; if (!jpeg && !old?.thumb) bare++;
        if (old) { r.shared = old.shared; r.imported = old.imported; } else r.imported = true; await store.put(r, jpeg); have.set(r.id, r); old ? newer++ : added++; say(m, `Reading ${f.name}… ${added + newer}`);
      }
    }
    return [`${added} added`, newer && `${newer} updated`, same && `${same} already in the list`, bare && `${bare} without a picture`, bad && `${bad} unreadable`].filter(Boolean).join(', ') + '.';
  }
  async function thumbOf(jpeg) { const im = await createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' })), k = Math.max(336 / im.width, 210 / im.height), t = el('canvas', { width: 336, height: 210 }); t.getContext('2d').drawImage(im, (336 - im.width * k) / 2, (210 - im.height * k) / 2, im.width * k, im.height * k); im.close(); return toJpeg(t, 0.75); }

  async function list(text = '', err = false) {
    mount(); if (busy || kept('Press My list')) return;
    shot = null; esc = () => leave(); root.replaceChildren(el('div', { class: 'rlist' }, el('p', { class: 'items' }, 'Opening the list…'))); let l;
    const here = root.firstChild; await shared.probe(); const unsent = await sendQueued(); if (unsent && !text) { text = `Some reports could not be sent and stay in this browser: ${unsent}.`; err = true; } try { l = await everything(); if (trouble && !text) { text = trouble; err = true; } } catch (e) { l = []; text = e.message; err = true; } if (!here.isConnected) return; // closed meanwhile
    freeUrls(); const m = el('div', { class: 'msg', role: 'status' }), file = el('input', { type: 'file', accept: '.zip,.json,application/zip,application/json', multiple: true, class: 'hidden' }), items = el('div', { class: 'items' });
    const work = async (f) => { if (busy) return; busy = true; for (const b of [exp, imp]) b.disabled = true; let t, bad = false; try { t = await f(m); } catch (e) { console.warn('report', e); t = e.message; bad = true; } busy = false; if (!m.isConnected) return; for (const b of [exp, imp]) b.disabled = false; return [t, bad]; };
    const exp = button('Export all', async () => { const r = await work(exportAll); if (r) say(m, ...r); }, 'primary'), imp = button('Import', () => file.click()); if (!l.length) exp.classList.add('hidden');
    file.addEventListener('change', async () => { const fs = [...file.files]; file.value = ''; if (!fs.length) return; const r = await work((q) => importFiles(fs, q)); if (r) list(...r); });
    // reports from before, or saved where there was no list, go out only when the player says so
    const only = shared.open ? l.filter((r) => !r.shared && !r.imported) : [], offer = only.length ? el('div', { class: 'offer' }, el('span', {}, `${only.length === 1 ? 'One of your reports is' : only.length + ' of your reports are'} only in this browser. ${PUBLIC}`), button(only.length === 1 ? 'Share it with everyone' : `Share these ${only.length} with everyone`, async () => {
      const r = await work(async () => { for (const o of only) { o.shared = 'queued'; await store.put(plain(o)); } say(m, 'Sending…'); await sending; const e = await sendQueued(); if (e) throw new Error(`Not everything could be sent: ${e}. The rest follows the next time you press B.`); return only.length === 1 ? 'Your report is shared.' : `Your ${only.length} reports are shared.`; }); if (r) list(...r);
    })) : null;
    root.replaceChildren(el('div', { class: 'rlist' }, el('div', { class: 'rhead' }, el('div', {}, el('h2', {}, `Problem reports (${l.length})`), el('p', {}, shared.open ? 'Everyone’s reports, newest first. Everyone can see them: picture, note and name.' : 'Kept in this browser only. Nothing is uploaded.')), el('div', { class: 'btns' }, exp, imp, file, button('Close', () => leave())), ...(offer ? [offer] : []), m), items)); say(m, text, err);
    if (!l.length) items.append(el('p', { class: 'empty' }, 'No reports yet. Close this list, press B where something looks wrong, and click the spot. Import adds reports from a ZIP or an issues.json.'));
    for (const r of l) items.append(item(r));
    exp.focus();
  }
  function item(r) {
    const box = el('div', { class: 'item' }), msg = el('div', { class: 'meta', role: 'status' }), go = () => { const v = parseView(r.view); if (v) { close({ back: false }); host.go({ ...v, level: r.level, roll: r.roll }); } }, fail = (e) => { msg.textContent = e.message; };
    const own = r.shared !== 'public' || r.mine; let src = ''; if (r.thumb) { src = URL.createObjectURL(new Blob([r.thumb], { type: 'image/jpeg' })); urls.push(src); }
    const show = () => {
      box.classList.remove('edit'); msg.textContent = '';
      const del = button('Delete', () => { const yes = button(r.shared === 'public' ? 'Delete for everyone' : 'Delete for good', async () => { try { if (r.shared === 'public') await shared.remove(r.id); await store.remove(r.id).catch((e) => { if (r.shared !== 'public') throw e; }); const n = box.nextElementSibling || box.previousElementSibling; box.remove(); const h = root.querySelector('.rhead h2'); h.textContent = `Problem reports (${root.querySelectorAll('.item').length})`; n?.querySelector('button')?.focus(); } catch (e) { fail(e); } }, 'danger'), no = button('Keep', () => { row.replaceChildren(...usual); del.focus(); }); row.replaceChildren(yes, no); no.focus(); });
      const usual = [button('Go there', go), ...(own ? [button('Edit', edit)] : []), button('Copy link', copy), ...(own ? [del] : [])], row = el('div', { class: 'btns' }, ...usual);
      box.replaceChildren(el('button', { type: 'button', class: 'thumb', onclick: go, 'aria-label': 'Go to this view: ' + categoryName(r.category) }, src || r.remote?.photo ? el('img', { src: src || r.remote.photo, alt: '', loading: 'lazy' }) : 'No picture'),
        el('div', { class: 'body' }, el('h3', {}, categoryName(r.category), el('small', {}, statusName(r.status) + (!shared.open ? '' : r.shared === 'public' ? (r.mine ? ', yours' : '') : r.shared === 'queued' ? ', yours, not sent yet' : r.shared === 'gone' ? ', yours, no longer in the shared list' : r.imported ? ', imported, in this browser only' : ', yours, in this browser only'))), el('p', {}, r.note || 'No note'), el('div', { class: 'meta' }, whereText(r)), el('div', { class: 'meta' }, (r.author ? r.author + ', ' : '') + new Date(r.created).toLocaleString()), row, msg));
    };
    const edit = () => {
      const d = { ...r }, note = el('textarea', { maxLength: NOTE, value: r.note, 'aria-label': 'Note' }); box.classList.add('edit');
      box.replaceChildren(el('div', { class: 'body' }, el('fieldset', {}, el('legend', {}, 'Kind of problem'), choice(CATEGORIES, () => d.category, (k) => { d.category = k; })), el('span', { class: 'lab' }, 'Note'), note, el('span', { class: 'lab' }, 'Status'), choice(STATUS, () => d.status, (k) => { d.status = k; }, 'stat'),
        el('div', { class: 'btns' }, button('Save', async () => { d.note = note.value.trim(); d.updated = new Date().toISOString(); try { if (d.shared === 'public') { await shared.change(d); if (await store.photo(d.id).catch(() => null)) await store.put(plain(d)).catch(() => {}); } else await store.put(plain(d)); Object.assign(r, d); show(); } catch (e) { fail(e); } }, 'primary'), button('Cancel', show)), msg)); note.focus();
    };
    const copy = async () => { const t = viewLink(r); try { await navigator.clipboard.writeText(t); msg.textContent = 'Link copied.'; } catch (e) { const i = el('input', { class: 'link', readOnly: true, value: t, 'aria-label': 'Link to this view' }); msg.replaceChildren('Copy this link:', i); i.focus(); i.select(); } };
    show(); return box;
  }

  return { open() { mount(); shot = freeze(); point(); }, list: () => list(), get isOpen() { return !!root; }, get shot() { return shot; } };
}
