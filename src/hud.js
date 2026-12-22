// Minimap, location callouts and objective list.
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
  g.fillStyle = '#1b1f22'; g.fillRect(0, 0, cv.width, cv.height);
  for (const a of data.areas) {
    const c = { grass: '#24302a', wood: '#1f2a22', golf: '#24302a', fairway: '#2a3a2e', green: '#33483a', sand: '#4a4636', water: '#1d3a4c', fountain: '#1d3a4c', parking: '#2a2c2f', pitch: '#26342a', turf: '#26342a', track: '#4a302b', court: '#2b3f45', cemetery: '#27302b' }[a.t];
    if (c) poly(a.o, c);
  }
  g.lineCap = 'round';
  for (const r of data.roads) {
    g.strokeStyle = r.f ? '#3b4043' : '#50565a'; g.lineWidth = Math.max(1, r.w * S * (r.f ? 0.8 : 1));
    g.beginPath(); r.p.forEach((p, i) => { const [x, y] = tx(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
  }
  for (const b of data.buildings) if (!b.part) poly(b.o, b.k === 1 ? '#5a5f63' : '#8b8f92');

  const zones = [];
  const namedArea = (n, label) => { const a = data.areas.find((q) => q.n === n); if (a) zones.push({ n: label || n.toUpperCase(), c: centroid(a.o), r: 130 }); };
  namedArea('South Quad'); namedArea('North Quad'); namedArea('Debartolo Quad', 'DEBARTOLO QUAD'); namedArea('Irish Green'); namedArea('Far Quad');
  namedArea("Saint Mary's Lake", "ST. MARY'S LAKE"); namedArea("Saint Joseph's Lake", "ST. JOSEPH'S LAKE");
  zones.push({ n: 'GOD QUAD', c: [25, -135], r: 110 }, { n: 'MAIN QUAD', c: [25, -290], r: 90 }, { n: 'WEST QUAD', c: [-220, -600], r: 140 },
    { n: 'MOD QUAD', c: [410, 120], r: 110 }, { n: 'LIBRARY QUAD', c: [420, -170], r: 110 }, { n: 'ENGINEERING QUAD', c: [130, -520], r: 90 },
    { n: 'NOTRE DAME STADIUM', c: [L.stadium.x, L.stadium.y], r: 150 }, { n: 'EDDY STREET COMMONS', c: [210, -1180], r: 150 },
    { n: "SAINT MARY'S COLLEGE", c: [-1520, 560], r: 330 }, { n: 'HOLY CROSS COLLEGE', c: [-1230, -420], r: 170 }, { n: 'ST. JOSEPH RIVER', c: [-1450, -120], r: 150 },
    { n: 'WARREN GOLF COURSE', c: [1000, 900], r: 380 }, { n: 'BURKE GOLF COURSE', c: [-680, -650], r: 230 }, { n: 'CEDAR GROVE CEMETERY', c: [-110, -930], r: 130 });

  const objectives = [
    { id: 'speech', label: 'The Lecture — Nieuwland Science Hall', sub: 'Target addresses the Physics Department at 11:00', p: L.nieuwland, col: '#e23b3b' },
    { id: 'doe', label: 'The Project — Radiation Research Building', sub: 'Investigate the DOE facility on Library Quad', p: L.doe, col: '#e8c547' },
    { id: 'box', label: 'The Box — Duncan Student Center', sub: 'Target watches the game from a private suite', p: L.box, col: '#e23b3b' },
  ];
  $('objectives').innerHTML = objectives.map((o) => `<div class="obj"><span class="dot" style="background:${o.col}"></span><div><div class="ol">${o.label}</div><div class="os">${o.sub}</div></div></div>`).join('');

  const mini = $('minimap'), mg = mini.getContext('2d');
  const big = $('bigmap'), bg = big.getContext('2d');
  let lastZone = '', zoneT = 0;
  const named = data.buildings.filter((b) => b.n && !b.part && b.a > 150);

  function update(dt, px, py, heading, mode) {
    // minimap (rotates with camera heading)
    const R = mini.width / 2, zoom = 1.6;
    mg.save(); mg.clearRect(0, 0, mini.width, mini.height);
    mg.beginPath(); mg.arc(R, R, R - 2, 0, 7); mg.clip();
    mg.translate(R, R); mg.rotate(heading); mg.scale(zoom, zoom);
    const [mx, my] = tx([px, py]);
    mg.drawImage(cv, -mx, -my);
    for (const o of objectives) if (o.p) { const [ox, oy] = tx([o.p.x, o.p.y]); mg.fillStyle = o.col; mg.beginPath(); mg.arc(ox - mx, oy - my, 5 / zoom * 1.6, 0, 7); mg.fill(); }
    mg.restore();
    mg.save(); mg.translate(R, R); mg.fillStyle = '#fff'; mg.beginPath(); mg.moveTo(0, -8); mg.lineTo(6, 6); mg.lineTo(0, 3); mg.lineTo(-6, 6); mg.closePath(); mg.fill(); mg.restore();
    mg.strokeStyle = 'rgba(255,255,255,0.35)'; mg.lineWidth = 2; mg.beginPath(); mg.arc(R, R, R - 2, 0, 7); mg.stroke();

    // location callout
    let zone = '';
    let bestD = 1e9;
    for (const z of zones) { const d = Math.hypot(px - z.c[0], py - z.c[1]); if (d < z.r && d < bestD) { bestD = d; zone = z.n; } }
    let near = null, nd = 45;
    for (const b of named) { const d = Math.hypot(px - b.c[0], py - b.c[1]) - Math.sqrt(b.a) / 2; if (d < nd) { nd = d; near = b.n; } }
    const label = zone || (near ? near.toUpperCase() : 'UNIVERSITY OF NOTRE DAME');
    if (label !== lastZone) { lastZone = label; zoneT = 0; $('loc').textContent = label; $('loc').classList.remove('show'); void $('loc').offsetWidth; $('loc').classList.add('show'); }
    $('near').textContent = near || '';
  }
  // ---- full map: redrawn as vectors at any zoom, with labels that make room for each other
  const PAPER = '#ece6d8', INK = '#2b2a26';
  const AC = { residential: '#e6dfce', farm: '#e3dcbd', cemetery: '#cfdcb8', golf: '#c5d8a4', meadow: '#d8d8a8', grass: '#cbdcae', wood: '#a9c391', paved: '#ddd6c8', plaza: '#e9dfc9', playground: '#d9bfa0', parking: '#d3cec4',
    fairway: '#b0cd8c', green: '#92bd74', tee: '#9fc381', sand: '#f0e2b6', track: '#c98a70', pitch: '#aacb86', turf: '#8fbd77', court: '#9db9a8', water: '#9cc3d8', fountain: '#9cc3d8' };
  const RANK = Object.keys(AC), areas = data.areas.filter((a) => AC[a.t]).sort((p, q) => RANK.indexOf(p.t) - RANK.indexOf(q.t));
  const boxOf = (o) => { let a = 1e9, b2 = 1e9, c = -1e9, d = -1e9; for (const [x, y] of o) { a = Math.min(a, x); b2 = Math.min(b2, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b2, c, d]; };
  const withBox = (list, k) => list.map((q) => ({ q, b: boxOf(q[k]) }));
  const mapA = withBox(areas, 'o'), mapR = withBox(data.roads.slice().sort((p, q) => q.f - p.f || p.w - q.w), 'p'), mapB = withBox(data.buildings.filter((b) => !b.part), 'o');
  const seen = new Set(), names = [];
  for (const z of zones) names.push({ n: z.n, c: z.c, w: 9e5, zone: true });
  for (const b of named) if (!seen.has(b.n)) { seen.add(b.n); names.push({ n: b.n, c: centroid(b.o), w: b.a * (b.k === 0 ? 4 : 1) }); }
  for (const a of data.areas) if (a.n && !seen.has(a.n) && !zones.some((z) => z.n === a.n.toUpperCase()) && !/quad|lake/i.test(a.n) && a.t !== 'residential') { seen.add(a.n); const q = boxOf(a.o); names.push({ n: a.n, c: centroid(a.o), w: (q[2] - q[0]) * (q[3] - q[1]) * 0.15, area: a.t }); }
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
    bg.fillStyle = '#d5cdbb'; bg.fillRect(0, 0, w, h);
    bg.fillStyle = PAPER; bg.fillRect(X([X0]), Y([0, Y1]), (X1 - X0) * s, (Y1 - Y0) * s);
    for (const { q, b } of mapA) if (vis(b)) { bg.fillStyle = AC[q.t]; bg.beginPath(); ring(q.o); (q.hl || []).forEach(ring); bg.fill('evenodd'); }
    bg.lineCap = bg.lineJoin = 'round';
    const road = (q, c, extra) => { bg.strokeStyle = c; bg.lineWidth = Math.max(q.f ? 0.6 * k : 1.1 * k, q.w * s * (q.f ? 0.7 : 1)) + extra; bg.beginPath(); q.p.forEach((p, i) => (i ? bg.lineTo(X(p), Y(p)) : bg.moveTo(X(p), Y(p)))); bg.stroke(); };
    const rv = mapR.filter((r) => vis(r.b) && (!r.q.f || s > 0.55 * k));
    for (const { q } of rv) if (!q.f) road(q, '#b9b0a0', 1.4 * k);
    for (const { q } of rv) road(q, q.f ? '#f7f1e2' : /primary|secondary|tertiary|trunk|motorway/.test(q.t) ? '#f6dda2' : '#fbf8f0', 0);
    if (s > 0.9 * k) { bg.fillStyle = 'rgba(86,128,70,0.5)'; for (const t of data.trees) { const x = X(t), y = Y(t); if (x < 0 || y < 0 || x > w || y > h) continue; bg.beginPath(); bg.arc(x, y, (1 + t[2] * 2.4) * s, 0, 7); bg.fill(); } }
    for (const { q, b } of mapB) if (vis(b)) {
      bg.fillStyle = q.n === 'Main Building' ? '#d9a521' : q.k === 0 ? '#b98a58' : '#bdb5a8'; bg.beginPath(); ring(q.o); (q.hl || []).forEach(ring); bg.fill('evenodd');
      if (s > 0.8 * k) { bg.strokeStyle = 'rgba(70,50,30,0.55)'; bg.lineWidth = 0.7 * k; bg.stroke(); }
    }
    // labels, most important first; a label that would touch another waits for a closer zoom
    const taken = []; const place = (x, y, tw, th) => { const r = [x - tw / 2 - 4 * k, y - th / 2 - 2 * k, x + tw / 2 + 4 * k, y + th / 2 + 2 * k]; if (r[2] < 0 || r[0] > w || r[3] < 0 || r[1] > h) return false; for (const o of taken) if (r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]) return false; taken.push(r); return true; };
    bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.lineJoin = 'round';
    const text = (t, x, y, px2, col, font) => { bg.font = `${font} ${px2 * k}px "Barlow Condensed", Arial, sans-serif`; const lines = t.length > 20 && !/^[A-Z .']+$/.test(t) ? wrap(t) : [t], tw = Math.max(...lines.map((l) => bg.measureText(l).width)), lh = px2 * 1.05 * k; if (!place(x, y, tw, lh * lines.length)) return false; lines.forEach((l, i) => { const yy = y + (i - (lines.length - 1) / 2) * lh; bg.strokeStyle = 'rgba(250,246,236,0.92)'; bg.lineWidth = 3 * k; bg.strokeText(l, x, yy); bg.fillStyle = col; bg.fillText(l, x, yy); }); return true; };
    const wrap = (t) => { const ws = t.split(' '); let best = [t], bd = 1e9; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), d = Math.max(a.length, b.length); if (d < bd) { bd = d; best = [a, b]; } } return best; };
    taken.push([X(me) - 12 * k, Y(me) - 13 * k, X(me) + 12 * k, Y(me) + 13 * k]);
    for (const o of objectives) if (o.p) { const x = X([o.p.x, o.p.y]), y = Y([o.p.x, o.p.y]); bg.fillStyle = o.col; bg.strokeStyle = '#fff'; bg.lineWidth = 2 * k; bg.beginPath(); bg.arc(x, y, 6 * k, 0, 7); bg.fill(); bg.stroke(); taken.push([x - 7 * k, y - 7 * k, x + 7 * k, y + 7 * k]); }
    for (const q of names) {
      const need = q.zone ? 0 : 5200 / Math.sqrt(q.w) / 100;                          // small places appear as you zoom in
      if (!q.zone && s / k < need * 0.9) continue;
      text(q.n, X(q.c), Y(q.c), q.zone ? 14 : 12.5, q.zone ? '#5b4a1c' : q.area ? '#3f5f35' : INK, q.zone ? '600' : '500');
    }
    if (s > 0.5 * k) for (const q of streets) if (q.L * s > 40 * k) {
      const x = X([(q.a[0] + q.b[0]) / 2]), y = Y([0, (q.a[1] + q.b[1]) / 2]); let a = Math.atan2(-(q.b[1] - q.a[1]), q.b[0] - q.a[0]); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
      bg.font = `500 ${11 * k}px "Barlow Condensed", Arial, sans-serif`; const tw = bg.measureText(q.n).width; if (tw > q.L * s * 1.4 || !place(x, y, Math.abs(Math.cos(a)) * tw + 8 * k, Math.abs(Math.sin(a)) * tw + 10 * k)) continue;
      bg.save(); bg.translate(x, y); bg.rotate(a); bg.strokeStyle = 'rgba(250,246,236,0.9)'; bg.lineWidth = 3 * k; bg.strokeText(q.n, 0, 0); bg.fillStyle = '#6d6455'; bg.fillText(q.n, 0, 0); bg.restore();
    }
    { const x = X(me), y = Y(me); bg.save(); bg.translate(x, y); bg.rotate(-me[2]); bg.fillStyle = '#0c2340'; bg.strokeStyle = '#fff'; bg.lineWidth = 2.5 * k; bg.beginPath(); bg.moveTo(0, -12 * k); bg.lineTo(8 * k, 9 * k); bg.lineTo(0, 4 * k); bg.lineTo(-8 * k, 9 * k); bg.closePath(); bg.stroke(); bg.fill(); bg.restore(); }
    // scale bar
    { const m = [50, 100, 200, 500, 1000].find((q) => q * s > 70 * k) || 1000, x = 24 * k, y = h - 26 * k; bg.strokeStyle = INK; bg.lineWidth = 2 * k; bg.beginPath(); bg.moveTo(x, y - 5 * k); bg.lineTo(x, y); bg.lineTo(x + m * s, y); bg.lineTo(x + m * s, y - 5 * k); bg.stroke(); bg.font = `500 ${12 * k}px "Barlow Condensed", Arial, sans-serif`; bg.fillStyle = INK; bg.textAlign = 'left'; bg.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', x, y - 13 * k); }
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
  return { update, drawBig, mapInput, nameAt, view, zones, objectives };
}
