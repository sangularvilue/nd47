// Phone and tablet controls. Left half of the picture = a stick that starts where the thumb lands, right half = look, two fingers on
// the look side = pinch. Everything else the keyboard can do is a button or stands in the menu. tools/touch.cjs tests the whole table.
export const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

const R = 58, DEAD = 0.13, RIM = 0.97, RIM_OFF = 0.84, PINCH_SLACK = 10;
const HINT = {
  play: 'Left thumb walks, pushed to the rim it runs. Right thumb looks, two fingers move the camera nearer or further.',
  drone: 'Left thumb flies, right thumb looks. The bar on the right goes up and down. The drone button brings you back.',
  photo: 'Left thumb moves, right thumb looks, two fingers zoom.',
};

/** host: { mode(), look(dx, dy), zoom(f) with f > 1 as the fingers part, act(name, value), state() → { quality, ref, muted, volume, landmarks }, wake() } */
export function setupTouch(host) {
  // x, y: the stick, 0..1 past the dead zone; rim: pushed all the way; run: the run button; up: -1..1
  const state = { x: 0, y: 0, rim: false, run: false, up: 0, clear() {}, mode() {}, typing: () => false };
  if (!isTouch) return state;
  const $ = (id) => document.getElementById(id), body = document.body, root = $('touch'), base = root.querySelector('.stick'), knob = root.querySelector('.knob'), canvas = document.querySelector('canvas');
  body.classList.add('touch');
  $('prompt').querySelector('kbd')?.remove();

  // --- the picture: stick, look, pinch
  let stick = null, sx = 0, sy = 0, span = 0, slack = 0; const fingers = new Map(); // look fingers: id → [x, y]
  const steering = () => ['play', 'drone', 'photo'].includes(host.mode());
  const dropStick = () => { stick = null; state.x = state.y = 0; state.rim = false; knob.style.transform = ''; base.classList.remove('on', 'rim'); };
  // whenever a look finger comes or goes the others start afresh from where they are, so the picture never jumps
  const anchor = (touches) => { for (const t of touches) if (fingers.has(t.identifier)) fingers.set(t.identifier, [t.clientX, t.clientY]); span = fingers.size === 2 ? apart() : 0; slack = 0; };
  const apart = () => { const [a, b] = [...fingers.values()]; return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); };
  const place = () => { base.style.left = sx - R + 'px'; base.style.top = sy - R + 'px'; };
  canvas.addEventListener('touchstart', (e) => {
    if (!steering()) return; // on the title a tap stays a click: it goes to the next shot
    e.preventDefault();
    const live = new Set([...e.touches].map((t) => t.identifier)); // a finger the system took away without a word
    if (stick !== null && !live.has(stick)) dropStick(); for (const id of fingers.keys()) if (!live.has(id)) fingers.delete(id);
    for (const t of e.changedTouches) {
      if (stick === null && t.clientX < innerWidth / 2) { stick = t.identifier; sx = t.clientX; sy = t.clientY; place(); base.classList.add('on'); }
      else if (fingers.size < 2) fingers.set(t.identifier, [t.clientX, t.clientY]);
    }
    anchor(e.touches);
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    if (e.cancelable) e.preventDefault(); let pinched = false;
    for (const t of e.changedTouches) {
      if (t.identifier === stick) push(t.clientX, t.clientY);
      else if (fingers.has(t.identifier)) { const p = fingers.get(t.identifier); fingers.set(t.identifier, [t.clientX, t.clientY]); if (fingers.size === 1) host.look(t.clientX - p[0], t.clientY - p[1]); else pinched = true; }
    }
    if (pinched) { const d = apart(); if (Math.abs(d - span) > PINCH_SLACK || slack) { if (!slack) { slack = 1; span += Math.sign(d - span) * PINCH_SLACK; } host.zoom(d / span); span = d; } }
  }, { passive: false });
  function push(x, y) {
    let dx = x - sx, dy = y - sy, l = Math.hypot(dx, dy);
    if (l > R * 1.3) { const k = 1 - R * 1.3 / l; sx += dx * k; sy += dy * k; place(); dx = x - sx; dy = y - sy; l = Math.hypot(dx, dy); } // the ring follows a thumb that wanders off, so turning round is always one short move
    const m = Math.min(1, l / R), v = m < DEAD ? 0 : (m - DEAD) / (1 - DEAD);
    state.x = l ? dx / l * v : 0; state.y = l ? -dy / l * v : 0; state.rim = m >= (state.rim ? RIM_OFF : RIM); base.classList.toggle('rim', state.rim);
    const q = l > R ? R / l : 1; knob.style.transform = `translate(${dx * q}px, ${dy * q}px)`;
  }
  const end = (e) => { let n = 0; for (const t of e.changedTouches) { if (t.identifier === stick) dropStick(); if (fingers.delete(t.identifier)) n++; } if (n) anchor(e.touches); };
  canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);

  // --- up and down: one bar, slide between its halves
  const bar = root.querySelector('.tvert'); let barId = null;
  const lift = (t) => { const r = bar.getBoundingClientRect(), k = (r.top + r.height / 2 - t.clientY) / (r.height / 2); state.up = Math.sign(k) * Math.min(1, 0.35 + Math.abs(k)); bar.classList.toggle('up', k > 0); bar.classList.toggle('down', k < 0); };
  const dropBar = () => { barId = null; state.up = 0; bar.classList.remove('up', 'down'); };
  bar.addEventListener('touchstart', (e) => { e.preventDefault(); barId = e.changedTouches[0].identifier; lift(e.changedTouches[0]); }, { passive: false });
  bar.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === barId) lift(t); }, { passive: false });
  for (const n of ['touchend', 'touchcancel']) bar.addEventListener(n, (e) => { for (const t of e.changedTouches) if (t.identifier === barId) dropBar(); });

  // a call, another app, a sheet over the game: nobody keeps walking
  state.clear = () => { dropStick(); fingers.clear(); dropBar(); };
  document.addEventListener('visibilitychange', state.clear); for (const n of ['blur', 'pagehide', 'resize']) addEventListener(n, state.clear);

  // --- buttons. While one finger holds the stick the browser makes no click of a second one: the button acts as the finger leaves it
  for (const box of [root, $('prompt'), $('photo'), $('more')]) {
    const from = new Map();
    box.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) from.set(t.identifier, [t.clientX, t.clientY]); }, { passive: true });
    box.addEventListener('touchcancel', () => from.clear());
    box.addEventListener('touchend', (e) => { for (const t of e.changedTouches) { const p = from.get(t.identifier), b = t.target.closest?.('button'); from.delete(t.identifier); if (!b || !p || !e.cancelable) continue; e.preventDefault(); if (!b.disabled && Math.hypot(t.clientX - p[0], t.clientY - p[1]) < 24) b.click(); } });
  }
  const runBtn = root.querySelector('.trun'), setRun = (on) => { state.run = on; runBtn.classList.toggle('lit', on); runBtn.setAttribute('aria-pressed', on); };
  for (const b of document.querySelectorAll('#touch button[data-act]')) { const a = b.dataset.act; if (a !== 'up' && a !== 'down') b.addEventListener('click', () => { if (a === 'run') setRun(!state.run); else if (a === 'menu') menu(true); else host.act(a); }); }

  // --- the menu
  const more = $('more'), press = (sel, v) => { for (const b of more.querySelectorAll(sel)) b.setAttribute('aria-pressed', b.dataset.v === v); };
  function show() {
    const s = host.state(); press('[data-do=quality]', s.quality); press('[data-do=ref]', s.ref);
    $('moreMute').textContent = s.muted ? 'Sound is off' : 'Sound is on'; $('moreMute').setAttribute('aria-pressed', !s.muted); $('moreVol').value = Math.round(s.volume * 100);
    if (!$('moreViews').children.length) s.landmarks.forEach((n, i) => { const b = document.createElement('button'); b.dataset.do = 'tour'; b.dataset.v = i + 1; b.textContent = n; $('moreViews').append(b); });
  }
  function menu(on) { if (on) { state.clear(); show(); $('moreKeys').classList.add('hidden'); more.firstElementChild.scrollTop = 0; } more.classList.toggle('hidden', !on); }
  more.addEventListener('click', (e) => {
    if (e.target === more) return menu(false); const b = e.target.closest('button'); if (!b) return; const a = b.dataset.do;
    if (a === 'close') menu(false); else if (a === 'keys') { $('moreKeys').classList.toggle('hidden'); if (!$('moreKeys').classList.contains('hidden')) $('moreKeys').scrollIntoView({ block: 'nearest' }); }
    else if (a === 'quality' || a === 'mute') { host.act(a, b.dataset.v); show(); } else if (a) { menu(false); host.act(a, a === 'tour' ? +b.dataset.v : b.dataset.v); }
  });
  $('moreVol').addEventListener('input', (e) => { host.act('volume', +e.target.value); show(); });
  $('moreKeys').append($('thumbKeys').cloneNode(true)); $('moreKeys').firstChild.removeAttribute('id');
  $('mission').addEventListener('click', () => $('mission').classList.remove('open'));

  // --- one short hint the first time in each mode
  const told = new Set(); let tipT = 0;
  const tip = (t) => { const e = $('tip'); clearTimeout(tipT); e.textContent = t || ''; e.classList.toggle('on', !!t); if (t) tipT = setTimeout(() => e.classList.remove('on'), 7000); };
  let last = 'title';
  state.mode = (m) => {
    if (!steering()) state.clear(); if (m !== last) setRun(false); last = m; const d = root.querySelector('[data-act=drone]'); d.classList.toggle('lit', m === 'drone'); d.setAttribute('aria-label', m === 'drone' ? 'Back to walking' : 'Drone camera');
    if (HINT[m] && !told.has(m)) { told.add(m); tip(HINT[m]); } else tip('');
  };
  state.tip = tip;

  // --- the page itself stays put: no zoom, no menus on a long press, no rubber band
  for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input, textarea, a')) e.preventDefault(); });
  addEventListener('touchend', () => host.wake(), true); // after a phone call the sound needs a touch to go on

  // the on-screen keyboard covers the page instead of shrinking it: say what is left, the panels in index.html and src/report.js use it
  const vv = window.visualViewport, css = document.documentElement.style, text = () => { const a = document.activeElement; return !!a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && a.type !== 'range')); };
  const view = () => { const full = Math.max(document.documentElement.clientHeight, innerHeight), kb = text() && full - vv.height > 120; css.setProperty('--vt', vv.offsetTop + 'px'); css.setProperty('--vh', vv.height + 'px'); css.setProperty('--kb', kb ? Math.max(0, full - vv.height - vv.offsetTop) + 'px' : '0px'); if (kb !== body.classList.contains('kb')) { body.classList.toggle('kb', kb); if (kb) document.activeElement.scrollIntoView({ block: 'nearest' }); } };
  state.typing = text;
  if (vv) { for (const n of ['resize', 'scroll']) vv.addEventListener(n, view); addEventListener('focusin', view); addEventListener('focusout', () => setTimeout(view, 60)); view(); }
  // some phones report the old size while they turn, or while the keyboard folds away: look again a moment later
  let seen = innerWidth + 'x' + innerHeight; addEventListener('resize', () => { if (!text()) seen = innerWidth + 'x' + innerHeight; });
  const again = () => { for (const ms of [150, 600]) setTimeout(() => { if (!text() && seen !== innerWidth + 'x' + innerHeight) dispatchEvent(new Event('resize')); }, ms); };
  addEventListener('orientationchange', again); addEventListener('focusout', again);
  return state;
}
