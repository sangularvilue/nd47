// Compass, minimap, location cards, objective list and the campus map.
import { centroid } from './geo.js';

export function buildHud(data, L) {
  const $ = (id) => document.getElementById(id);
  // --- pre-render full map
  const [X0, Y0, X1, Y1] = data.bounds;
  const S = 0.85; // px per metre
  const cv = document.createElement('canvas'); cv.width = (X1 - X0) * S; cv.height = (Y1 - Y0) * S;
  const g = cv.getContext('2d');
  const tx = (p) => [(p[0] - X0) * S, (Y1 - p[1]) * S];
  const poly = (r, fill) => { g.beginPath(); r.forEach((p, i) => { const [x, y] = tx(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = fill; g.fill(); };
  g.fillStyle = '#23292b'; g.fillRect(0, 0, cv.width, cv.height);
  for (const a of data.areas) {
    const c = { grass: '#2b352f', wood: '#253129', sand: '#4a4738', water: '#2c5066', fountain: '#2c5066', parking: '#2e3336', pitch: '#2f3d32', turf: '#2f3d32', track: '#4a3731', court: '#33464b', cemetery: '#2b352f' }[a.t];
    if (c) poly(a.o, c);
  }
  g.lineCap = 'round';
  for (const r of data.roads) {
    g.strokeStyle = r.f ? '#59605f' : '#6d7473'; g.lineWidth = Math.max(1, r.w * S * (r.f ? 0.8 : 1));
    g.beginPath(); r.p.forEach((p, i) => { const [x, y] = tx(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
  }
  for (const b of data.buildings) if (!b.part) poly(b.o, b.n === 'Main Building' ? '#d9b45a' : b.k === 1 ? '#8b8f8c' : '#c9c6bd');

  const zones = [];
  const namedArea = (n, label) => { const a = data.areas.find((q) => q.n === n); if (a) zones.push({ n: label || n, c: centroid(a.o), r: 130 }); };
  namedArea('South Quad'); namedArea('North Quad'); namedArea('Debartolo Quad', 'DeBartolo Quad'); namedArea('Irish Green'); namedArea('Far Quad');
  namedArea("Saint Mary's Lake", "St. Mary's Lake"); namedArea("Saint Joseph's Lake", "St. Joseph's Lake");
  zones.push({ n: 'God Quad', c: [25, -135], r: 110 }, { n: 'Main Quad', c: [25, -290], r: 90 }, { n: 'West Quad', c: [-220, -600], r: 140 },
    { n: 'Mod Quad', c: [410, 120], r: 110 }, { n: 'Library Quad', c: [420, -170], r: 110 }, { n: 'Engineering Quad', c: [130, -520], r: 90 },
    { n: 'Notre Dame Stadium', c: [L.stadium.x, L.stadium.y], r: 150 }, { n: 'Cedar Grove Cemetery', c: [-110, -930], r: 130 });

  zones.push({ n: 'Basilica of the Sacred Heart', c: [L.basilica.x, L.basilica.y], r: 38 }, { n: 'The Grotto', c: [L.grotto.x, L.grotto.y], r: 26 }, { n: 'Hesburgh Library', c: [L.mural.x, L.mural.y - 40], r: 48 });
  const SUB = { 'God Quad': 'Main Building and the Golden Dome', 'Main Quad': 'South of the Golden Dome', 'Library Quad': 'Hesburgh Library and the Radiation Research Building', 'Hesburgh Library': 'The Word of Life mural and the reflecting pool', 'Notre Dame Stadium': 'Kickoff tonight', 'The Grotto': 'Our Lady of Lourdes', "St. Mary's Lake": 'West of the Grotto', "St. Joseph's Lake": 'North of the Main Building' };

  const objectives = [
    { id: 'speech', label: 'The Lecture — Nieuwland Science Hall', sub: 'Target addresses the Physics Department at 11:00', p: L.nieuwland, col: '#e23b3b' },
    { id: 'doe', label: 'The Project — Radiation Research Building', sub: 'Investigate the DOE facility on Library Quad', p: L.doe, col: '#e8c547' },
    { id: 'box', label: 'The Box — Duncan Student Center', sub: 'Target watches the game from a private suite', p: L.box, col: '#e23b3b' },
  ];
  $('objectives').innerHTML = objectives.map((o) => `<div class="obj"><span class="dot" style="background:${o.col}"></span><div><div class="ol">${o.label}</div><div class="os">${o.sub}</div></div></div>`).join('');

  const mini = $('minimap'), mg = mini.getContext('2d');
  const big = $('bigmap'), bg = big.getContext('2d');
  const named = data.buildings.filter((b) => b.n && !b.part && b.a > 150);

  // location cards: shown on entering a named place, not again for the same place until you have been gone a while
  const shown = new Map(); let here = '', clock = 0, hold = 0;
  function card(title, sub = '') { const e = $('loc'); e.textContent = title; $('locSub').textContent = sub; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); hold = 5; for (const z of zones) if (title.startsWith(z.n)) { here = z.n; shown.set(z.n, clock); } }

  // take the finished card off the page: left in place, the browser keeps compositing its last frame
  $('locSub').addEventListener('animationend', () => { $('loc').classList.remove('show'); });

  const comp = $('compass'), cg = comp.getContext('2d'), NAMES = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
  function drawCompass(px, py, heading) {
    const w = comp.width, h = comp.height, deg = (((-heading * 180) / Math.PI) % 360 + 360) % 360, ppd = w / 130, off = (b) => ((b - deg + 540) % 360) - 180;
    const fade = (x) => Math.min(1, Math.max(0, (1 - Math.abs(x) / (w / 2)) * 2.6));
    cg.clearRect(0, 0, w, h); cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.shadowColor = 'rgba(0,0,0,0.75)'; cg.shadowBlur = 6; cg.fillStyle = '#fff';
    for (let b = 0; b < 360; b += 15) { const x = off(b) * ppd; if (Math.abs(x) > w / 2) continue; const n = NAMES[b]; cg.globalAlpha = fade(x) * (n ? 1 : 0.8); if (n) { cg.font = `${n.length > 1 ? 400 : 600} ${n.length > 1 ? 24 : 30}px ${FONT}`; cg.fillText(n, w / 2 + x, 22); } else cg.fillRect(w / 2 + x - 1.25, 16, 2.5, 13); }
    for (const o of objectives) if (o.p) { let x = off((Math.atan2(o.p.x - px, o.p.y - py) * 180) / Math.PI) * ppd; if (Math.abs(x) > w / 2 - 10) continue; cg.globalAlpha = fade(x); cg.fillStyle = o.col; cg.save(); cg.translate(w / 2 + x, 52); cg.rotate(Math.PI / 4); cg.fillRect(-5, -5, 10, 10); cg.restore(); }
    cg.globalAlpha = 1; cg.fillStyle = '#fff'; cg.beginPath(); cg.moveTo(w / 2, 39); cg.lineTo(w / 2 - 5, 46); cg.lineTo(w / 2 + 5, 46); cg.fill();
  }
  let lastNear = null;
  // The minimap draws from a small cut-out round the player. Drawing the whole campus canvas every frame made the browser copy all of it each time.
  const ZOOM = 1.6, SLACK = 60, patch = document.createElement('canvas'), ng = patch.getContext('2d'); patch.width = patch.height = Math.ceil(mini.width / ZOOM) + 2 * SLACK; let cutX = 1e9, cutY = 0;
  function cut(mx, my) { if (Math.abs(mx - cutX) < SLACK && Math.abs(my - cutY) < SLACK) return; cutX = Math.round(mx); cutY = Math.round(my); ng.clearRect(0, 0, patch.width, patch.height); ng.drawImage(cv, patch.width / 2 - cutX, patch.height / 2 - cutY); }
  function update(dt, px, py, heading, mode) {
    drawCompass(px, py, heading);
    // minimap (rotates with camera heading)
    const R = mini.width / 2, zoom = ZOOM, [mx, my] = tx([px, py]), c = Math.cos(heading), sn = Math.sin(heading);
    cut(mx, my); mg.save(); mg.clearRect(0, 0, mini.width, mini.height);
    mg.beginPath(); mg.arc(R, R, R - 4, 0, 7); mg.clip(); mg.fillStyle = '#23292b'; mg.fill();
    mg.translate(R, R); mg.rotate(heading); mg.scale(zoom, zoom); mg.drawImage(patch, cutX - patch.width / 2 - mx, cutY - patch.height / 2 - my); mg.restore();
    // field of view
    const cone = mg.createRadialGradient(R, R, 0, R, R, R * 0.62); cone.addColorStop(0, 'rgba(255,255,255,0.34)'); cone.addColorStop(1, 'rgba(255,255,255,0)');
    mg.fillStyle = cone; mg.beginPath(); mg.moveTo(R, R); mg.arc(R, R, R * 0.62, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); mg.fill();
    mg.strokeStyle = 'rgba(255,255,255,0.7)'; mg.lineWidth = 2.5; mg.beginPath(); mg.arc(R, R, R - 4, 0, 7); mg.stroke();
    // objectives further off sit on the rim, in their direction
    for (const o of objectives) if (o.p) { const [ox, oy] = tx([o.p.x, o.p.y]); let dx = (ox - mx) * zoom, dy = (oy - my) * zoom; [dx, dy] = [dx * c - dy * sn, dx * sn + dy * c]; const d = Math.hypot(dx, dy), m = R - 15, k = d > m ? m / d : 1, r = d > m ? 6 : 8; mg.save(); mg.translate(R + dx * k, R + dy * k); mg.rotate(Math.PI / 4); mg.fillStyle = o.col; mg.strokeStyle = 'rgba(0,0,0,0.65)'; mg.lineWidth = 2; mg.fillRect(-r, -r, 2 * r, 2 * r); mg.strokeRect(-r, -r, 2 * r, 2 * r); mg.restore(); }
    { const nx = R - sn * -(R - 18), ny = R - c * (R - 18); mg.font = `600 24px ${FONT}`; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillStyle = '#fff'; mg.shadowColor = '#000'; mg.shadowBlur = 5; mg.fillText('N', nx, ny); mg.shadowBlur = 0; }
    mg.save(); mg.translate(R, R); mg.fillStyle = '#fff'; mg.strokeStyle = 'rgba(0,0,0,0.6)'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, -11); mg.lineTo(8, 9); mg.lineTo(0, 4); mg.lineTo(-8, 9); mg.closePath(); mg.stroke(); mg.fill(); mg.restore();

    clock += dt; hold -= dt;
    let zone = null, best = 1e9;
    for (const z of zones) { const d = Math.hypot(px - z.c[0], py - z.c[1]) / z.r; if (d < (z.n === here ? 1.15 : 1) && d * z.r < best) { best = d * z.r; zone = z; } }
    const n = zone ? zone.n : ''; if (n !== here && hold < 0) { here = n; if (n && !(clock - (shown.get(n) ?? -1e9) < 60)) card(n, SUB[n] || ''); else if (n) shown.set(n, clock); }
    let near = null, nd = 45;
    for (const b of named) { const d = Math.hypot(px - b.c[0], py - b.c[1]) - Math.sqrt(b.a) / 2; if (d < nd) { nd = d; near = b.n; } }
    if (near !== lastNear) { lastNear = near; $('near').textContent = near || ''; }
  }
  // ---- full map: redrawn as vectors at any zoom, with labels that make room for each other
  const PAPER = '#20272a', INK = '#ecebe5', HALO = 'rgba(18,23,25,0.88)';
  const AC = { residential: '#252c2e', farm: '#2a302a', cemetery: '#2b372f', meadow: '#2c362d', grass: '#2c3a31', wood: '#27372d', paved: '#30373a', plaza: '#383f41', playground: '#423d36', parking: '#2b3235',
    sand: '#4d4a3a', track: '#5a413a', pitch: '#324636', turf: '#365039', court: '#375055', water: '#2d5670', fountain: '#2d5670' };
  const RANK = Object.keys(AC), areas = data.areas.filter((a) => AC[a.t]).sort((p, q) => RANK.indexOf(p.t) - RANK.indexOf(q.t));
  const boxOf = (o) => { let a = 1e9, b2 = 1e9, c = -1e9, d = -1e9; for (const [x, y] of o) { a = Math.min(a, x); b2 = Math.min(b2, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b2, c, d]; };
  const withBox = (list, k) => list.map((q) => ({ q, b: boxOf(q[k]) }));
  const mapA = withBox(areas, 'o'), mapR = withBox(data.roads.slice().sort((p, q) => q.f - p.f || p.w - q.w), 'p'), mapB = withBox(data.buildings.filter((b) => !b.part), 'o');
  const seen = new Set(), names = [];
  for (const z of zones) if (!named.some((b) => b.n === z.n)) names.push({ n: z.n, c: z.c, w: 9e5, zone: true });
  for (const b of named) if (!seen.has(b.n)) { seen.add(b.n); names.push({ n: b.n, c: centroid(b.o), w: b.a * (b.k === 0 ? 4 : 1) }); }
  for (const a of data.areas) if (a.n && !seen.has(a.n) && !zones.some((z) => z.n.toUpperCase() === a.n.toUpperCase()) && !/quad|lake/i.test(a.n) && a.t !== 'residential') { seen.add(a.n); const q = boxOf(a.o); names.push({ n: a.n, c: centroid(a.o), w: (q[2] - q[0]) * (q[3] - q[1]) * 0.15, area: a.t }); }
  names.sort((p, q) => q.w - p.w);
  const streets = []; { const best = new Map(); for (const r of data.roads) if (r.n && !r.f) for (let i = 0; i + 1 < r.p.length; i++) { const [a, b] = [r.p[i], r.p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > (best.get(r.n)?.L || 40)) best.set(r.n, { n: r.n, L, a, b }); } streets.push(...best.values()); }
  const view = { x: -80, y: -120, s: 0 };
  let me = [0, 0, 0];
  const toMap = (sx, sy) => [view.x + (sx - big.width / 2) / view.s, view.y - (sy - big.height / 2) / view.s];
  function drawBig(px, py, heading) {
    if (px != null) me = [px, py, heading || 0];
    const w = big.width, h = big.height, k = big.width / (big.clientWidth || big.width), fit = Math.min(w / (X1 - X0), h / (Y1 - Y0));
    if (!view.s) view.s = fit * 1.7;
    view.s = Math.min(8 * k, Math.max(fit * 0.92, view.s));
    const lim = (v, a, b, half) => (b - a < half * 2 ? (a + b) / 2 : Math.min(b - half, Math.max(a + half, v)));
    view.x = lim(view.x, X0, X1, w / 2 / view.s); view.y = lim(view.y, Y0, Y1, h / 2 / view.s);
    const s = view.s, vx = w / 2 / s, vy = h / 2 / s, X = (p) => (p[0] - view.x) * s + w / 2, Y = (p) => (view.y - p[1]) * s + h / 2;
    const vis = (b) => b[2] > view.x - vx && b[0] < view.x + vx && b[3] > view.y - vy && b[1] < view.y + vy;
    const ring = (o) => { o.forEach((p, i) => (i ? bg.lineTo(X(p), Y(p)) : bg.moveTo(X(p), Y(p)))); bg.closePath(); };
    bg.fillStyle = '#14181b'; bg.fillRect(0, 0, w, h);
    bg.fillStyle = PAPER; bg.fillRect(X([X0]), Y([0, Y1]), (X1 - X0) * s, (Y1 - Y0) * s);
    for (const { q, b } of mapA) if (vis(b)) { bg.fillStyle = AC[q.t]; bg.beginPath(); ring(q.o); (q.hl || []).forEach(ring); bg.fill('evenodd'); }
    bg.lineCap = bg.lineJoin = 'round';
    const road = (q, c, extra) => { bg.strokeStyle = c; bg.lineWidth = Math.max(q.f ? 0.6 * k : 1.1 * k, q.w * s * (q.f ? 0.7 : 1)) + extra; bg.beginPath(); q.p.forEach((p, i) => (i ? bg.lineTo(X(p), Y(p)) : bg.moveTo(X(p), Y(p)))); bg.stroke(); };
    const rv = mapR.filter((r) => vis(r.b) && (!r.q.f || s > 0.55 * k));
    for (const { q } of rv) if (!q.f) road(q, '#161b1d', 1.6 * k);
    for (const { q } of rv) road(q, q.f ? '#59635f' : /primary|secondary|tertiary|trunk|motorway/.test(q.t) ? '#8a8674' : '#6a7270', 0);
    if (s > 0.9 * k) { bg.fillStyle = 'rgba(98,138,92,0.34)'; for (const t of data.trees) { const x = X(t), y = Y(t); if (x < 0 || y < 0 || x > w || y > h) continue; bg.beginPath(); bg.arc(x, y, (1 + t[2] * 2.4) * s, 0, 7); bg.fill(); } }
    for (const { q, b } of mapB) if (vis(b)) {
      bg.fillStyle = q.n === 'Main Building' ? '#dcb04c' : q.k === 0 ? '#cdc8bb' : '#7d8482'; bg.beginPath(); ring(q.o); (q.hl || []).forEach(ring); bg.fill('evenodd');
      if (s > 0.8 * k) { bg.strokeStyle = 'rgba(18,22,24,0.7)'; bg.lineWidth = 0.7 * k; bg.stroke(); }
    }
    // labels, most important first; a label that would touch another waits for a closer zoom
    const taken = []; const place = (x, y, tw, th) => { const r = [x - tw / 2 - 4 * k, y - th / 2 - 2 * k, x + tw / 2 + 4 * k, y + th / 2 + 2 * k]; if (r[2] < 0 || r[0] > w || r[3] < 0 || r[1] > h) return false; for (const o of taken) if (r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]) return false; taken.push(r); return true; };
    bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.lineJoin = 'round';
    const text = (t, x, y, px2, col, font) => { bg.font = `${font} ${px2 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`; const lines = t.length > 20 && !/^[A-Z .']+$/.test(t) ? wrap(t) : [t], tw = Math.max(...lines.map((l) => bg.measureText(l).width)), lh = px2 * 1.05 * k; if (!place(x, y, tw, lh * lines.length)) return false; lines.forEach((l, i) => { const yy = y + (i - (lines.length - 1) / 2) * lh; bg.strokeStyle = HALO; bg.lineWidth = 3 * k; bg.strokeText(l, x, yy); bg.fillStyle = col; bg.fillText(l, x, yy); }); return true; };
    const wrap = (t) => { const ws = t.split(' '); let best = [t], bd = 1e9; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), d = Math.max(a.length, b.length); if (d < bd) { bd = d; best = [a, b]; } } return best; };
    taken.push([X(me) - 12 * k, Y(me) - 13 * k, X(me) + 12 * k, Y(me) + 13 * k]);
    for (const o of objectives) if (o.p) { const x = X([o.p.x, o.p.y]), y = Y([o.p.x, o.p.y]); bg.fillStyle = o.col; bg.strokeStyle = '#fff'; bg.lineWidth = 2 * k; bg.save(); bg.translate(x, y); bg.rotate(Math.PI / 4); bg.beginPath(); bg.rect(-5.5 * k, -5.5 * k, 11 * k, 11 * k); bg.stroke(); bg.fill(); bg.restore(); taken.push([x - 7 * k, y - 7 * k, x + 7 * k, y + 7 * k]); }
    for (const q of names) {
      const need = q.zone ? 0 : 5200 / Math.sqrt(q.w) / 100;                          // small places appear as you zoom in
      if (!q.zone && s / k < need * 0.9) continue;
      text(q.n, X(q.c), Y(q.c), q.zone ? 16 : 13.5, q.zone ? '#e6c983' : q.area ? '#a9c6a2' : INK, q.zone ? '600' : '500');
    }
    if (s > 0.5 * k) for (const q of streets) if (q.L * s > 40 * k) {
      const x = X([(q.a[0] + q.b[0]) / 2]), y = Y([0, (q.a[1] + q.b[1]) / 2]); let a = Math.atan2(-(q.b[1] - q.a[1]), q.b[0] - q.a[0]); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
      bg.font = `500 ${12 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`; const tw = bg.measureText(q.n).width; if (tw > q.L * s * 1.4 || !place(x, y, Math.abs(Math.cos(a)) * tw + 8 * k, Math.abs(Math.sin(a)) * tw + 10 * k)) continue;
      bg.save(); bg.translate(x, y); bg.rotate(a); bg.strokeStyle = HALO; bg.lineWidth = 3 * k; bg.strokeText(q.n, 0, 0); bg.fillStyle = '#b4b8b2'; bg.fillText(q.n, 0, 0); bg.restore();
    }
    { const x = X(me), y = Y(me); bg.save(); bg.translate(x, y); bg.rotate(-me[2]); bg.fillStyle = '#fff'; bg.strokeStyle = '#111'; bg.lineWidth = 2.5 * k; bg.beginPath(); bg.moveTo(0, -12 * k); bg.lineTo(8 * k, 9 * k); bg.lineTo(0, 4 * k); bg.lineTo(-8 * k, 9 * k); bg.closePath(); bg.stroke(); bg.fill(); bg.restore(); }
    // scale bar
    { const m = [50, 100, 200, 500, 1000].find((q) => q * s > 70 * k) || 1000, css = getComputedStyle(document.documentElement), pad = (n) => (parseFloat(css.getPropertyValue(n)) || 0) * k, x = 24 * k + pad('--sl'), y = h - 26 * k - pad('--sb'); bg.strokeStyle = INK; bg.lineWidth = 2 * k; bg.beginPath(); bg.moveTo(x, y - 5 * k); bg.lineTo(x, y); bg.lineTo(x + m * s, y); bg.lineTo(x + m * s, y - 5 * k); bg.stroke(); bg.font = `500 ${12 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`; bg.fillStyle = INK; bg.textAlign = 'left'; bg.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', x, y - 13 * k); }
  }
  // drag to pan, wheel or pinch to zoom, click or tap to travel there
  function mapInput(onTravel) {
    const pt = new Map(); let moved = 0, raf = 0, wasPinch = false;
    const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; drawBig(); }); };
    const at = (e) => { const k = big.width / big.clientWidth; return [e.offsetX * k, e.offsetY * k]; };
    const zoom = (f, sx, sy) => { const a = toMap(sx, sy); view.s *= f; drawBig(); const b = toMap(sx, sy); view.x += a[0] - b[0]; view.y += a[1] - b[1]; redraw(); };
    big.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); zoom(Math.exp(-e.deltaY * 0.0014), ...at(e)); }, { passive: false });
    big.addEventListener('pointerdown', (e) => { big.setPointerCapture(e.pointerId); pt.set(e.pointerId, at(e)); if (pt.size === 1) { moved = 0; wasPinch = false; } else wasPinch = true; });
    big.addEventListener('pointermove', (e) => {
      const p = pt.get(e.pointerId); if (!p) return; const q = at(e);
      if (pt.size === 1) { view.x -= (q[0] - p[0]) / view.s; view.y += (q[1] - p[1]) / view.s; moved += Math.hypot(q[0] - p[0], q[1] - p[1]); pt.set(e.pointerId, q); redraw(); }
      else { const o = [...pt].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(q[0] - o[0], q[1] - o[1]); pt.set(e.pointerId, q); if (d0 > 5) zoom(d1 / d0, (q[0] + o[0]) / 2, (q[1] + o[1]) / 2); }
    });
    big.addEventListener('pointerup', (e) => { const p = pt.get(e.pointerId); pt.delete(e.pointerId); if (p && !wasPinch && moved < 6 * big.width / big.clientWidth) { const m = toMap(...at(e)); if (m[0] > X0 && m[0] < X1 && m[1] > Y0 && m[1] < Y1) onTravel(m[0], m[1]); } });
    big.addEventListener('pointercancel', (e) => pt.delete(e.pointerId));
  }
  const nameAt = (x, y) => { let n = '', d = 60; for (const b of named) { const e = Math.hypot(x - b.c[0], y - b.c[1]) - Math.sqrt(b.a) / 2; if (e < d) { d = e; n = b.n; } } return n; };
  return { update, drawBig, mapInput, nameAt, view, zones, objectives, card };
}
