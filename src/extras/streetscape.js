// streetscape: lamp posts, benches, bins, bikes, hydrants, call posts, signs and game-day dressing. See src/extras.js for the interface.
// Everything solid is drawn by two batched meshes, everything printed by one lettering mesh cut into tiles.
import * as THREE from 'three';
import { Street, loadStreet, join } from './streetscape/kit.js';
import { Panes } from './streetscape/panes.js';
import { Print, FONT } from './streetscape/print.js';
import { Site, plan, along } from './streetscape/place.js';
import { installMaterial } from '../materials.js';
import * as M from './streetscape/models.js';
import { gather } from './streetscape/solid.js';
import { SURF } from '../surface.js';
import { bedPlan } from './planting.js';
import { fieldstone } from './streetscape/rock.js';
import { EDGE } from './stadium/plaza.js';
import { inPoly } from '../geo.js';

const both = (f, ...a) => ({ lods: [f(0, ...a), f(1, ...a)] });
const TYPES = () => ({
  lamp: { lods: [M.lamp(0), M.lamp(2), M.lamp(1)], near: 27, mid: 95, cull: 540 }, benchTimber: { ...both(M.benchTimber), alt: [M.benchTimber(0, 1), M.benchTimber(0, 2)], near: 23, cull: 240 }, benchIron: { lods: [M.benchIron(0), M.benchIron(1), M.benchIron(2)], alt: [M.benchIron(0, 1), M.benchIron(0, 2)], near: 14, mid: 48, cull: 240 }, benchPad: { ...both(M.benchPad), alt: [M.benchPad(0, 1), M.benchPad(0, 2)], near: 20, cull: 240 },
  bin: { ...both(M.bin, false), alt: [M.bin(0, false, 1), M.bin(0, false, 2)], near: 17, cull: 220 }, recycle: { ...both(M.bin, true), near: 24, cull: 220 }, hydrant: { ...both(M.hydrant), near: 26, cull: 200 }, callPost: { ...both(M.callPost), near: 35, cull: 420 },
  hallSign: { ...both(M.hallSign), near: 35, cull: 320 }, panelSign: { ...both(M.panelSign), near: 35, cull: 320 }, wayPanel: { ...both(M.wayPanel), near: 35, cull: 320 }, streetPole: { ...both(M.pole(2.85)), near: 35, cull: 300 }, signPole: { ...both(M.pole(2.55, true)), near: 30, cull: 260 },
  blade: { ...both(M.blade), near: 35, cull: 300 }, clamp: { ...both(M.bladeClamp), near: 25, cull: 60 }, oct: { ...both(M.octPlate), near: 40, cull: 300 }, plateP: { ...both(M.plate(0.46, 0.62)), near: 30, cull: 260 }, plateC: { ...both(M.plate(1.22, 0.76, 0.006, '#e9e8e4')), near: 40, cull: 320 }, plateW: { ...both(M.plate(1.16, 0.36, 0.006, '#d8d7d2')), near: 30, cull: 260 },
  bollard: { ...both(M.bollard), near: 32, cull: 240 }, manhole: { ...both(M.manhole), near: 18, cull: 70 }, grate: { ...both(M.grate), near: 18, cull: 70 }, transformer: { ...both(M.transformer), near: 30, cull: 260 },
  barrier: { ...both(M.barrier), near: 30, cull: 260 }, cone: { ...both(M.cone), near: 26, cull: 240 }, chair: { ...both(M.chair), near: 24, cull: 150 }, table: { ...both(M.table), near: 24, cull: 180 }, teakTable: { ...both(M.teakTable), near: 24, cull: 150 }, teakChair: { ...both(M.teakChair), near: 24, cull: 150 }, aBoard: { ...both(M.aBoard), near: 28, cull: 180 },
  banner: { ...both(M.bannerArm), near: 45, cull: 420 }, hoop: { ...both(M.hoop), alt: [M.hoop(0, 2), M.hoop(0, 1), M.hoop(0, 2)], near: 22, cull: 160 }, bike: { ...both(M.bike), alt: [M.bike(0, 1), M.bike(0, 2)], near: 21, cull: 160 }, railPost: { ...both(M.railPost), near: 28, cull: 200 }, railBar: { ...both(M.railBar), near: 28, cull: 200 },
});

// arm's length: [variants, up to this many metres in full], from tools/street
const CLOSE = { lamp: [['lamp'], 18], bin: [['bin0', 'bin1', 'bin2'], 6.5], recycle: [['recycle'], 7], hydrant: [['hydrant'], 6.5], barrier: [['barrier'], 5], hoop: [['hoop0', 'hoop1', 'hoop0'], 5], bike: [['bike0', 'bike1', 'bike2'], 3.6] };
const up = new THREE.Vector3(0, 1, 0), WHITE = '#e6e4dc', RED = '#9c1218', INK = '#1d1209', CREAM = '#e4d9bd', GOLD = '#b48a3c';
function lettering(P, it, F) { // F: the object's matrix; the printed face looks along +z
  const flip = (z = 0) => F.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)), S = P.solid();
  if (it.t === 'hallSign') { const words = it.name.toUpperCase().replace(' HALL', '\nHALL').replace('SAINT', 'ST.'), [a, b] = words.split('\n'); for (const f of [F, flip()]) {
    if (b) { P.put(f, P.text(a, 460, 97, { font: FONT.slab, size: 0.92, track: 0.04 }), 0, 1.075, 1.06, 0.222, 0.0305, INK, 0.75); P.put(f, S, 0, 0.945, 0.80, 0.006, 0.0305, INK, 0.75); P.put(f, P.text(b, 260, 66, { font: FONT.slab, size: 0.9, track: 0.18 }), 0, 0.855, 0.52, 0.13, 0.0305, INK, 0.75); }
    else P.put(f, P.text(a, 460, 97, { font: FONT.slab, size: 0.92, track: 0.04 }), 0, 0.98, 1.06, 0.222, 0.0305, INK, 0.75); } }
  else if (it.t === 'panelSign') { const w = it.name.split(' '); let two = it.name; if (it.name.length > 17) { let best = 1e9, k0 = 1; for (let k = 1; k < w.length; k++) { const v = Math.max(w.slice(0, k).join(' ').length, w.slice(k).join(' ').length); if (v < best) { best = v; k0 = k; } } two = w.slice(0, k0).join(' ') + '\n' + w.slice(k0).join(' '); }
    for (const f of [F, flip()]) P.put(f, P.text(two, 480, 134, { font: FONT.serif, weight: 400, size: two.includes('\n') ? 0.84 : 0.55 }), 0, 0.90, 1.34, 0.377, 0.0365, CREAM, 0.45); }
  else if (it.t === 'wayPanel') { P.put(F, P.text('UNIVERSITY OF NOTRE DAME', 520, 40, { font: FONT.serif, weight: 400, size: 0.8, track: 0.06 }), 0, 2.165, 0.82, 0.063, 0.0265, CREAM); P.put(F, S, 0, 2.11, 0.86, 0.005, 0.0265, GOLD, 0.35); it.rows.forEach(([n, d], i) => { const y = 2.0 - i * 0.158; P.put(F, P.arrow(d), -0.385, y, 0.088, 0.088, 0.0265, CREAM); P.put(F, P.text(n.replace(' of the Sacred Heart', '').replace('Performing Arts Center', 'Performing Arts').replace('Athletic Center', 'Center').replace('Notre Dame Stadium', 'Stadium'), 440, 70, { font: FONT.sans, weight: 600, size: 0.72 }), 0.075, y, 0.75, 0.119, 0.0265, CREAM); }); }
  else if (it.t === 'blade') { const s = it.name.replace('North ', 'N ').replace('South ', 'S ').replace('East ', 'E ').replace('West ', 'W ').replace('Boulevard', 'Blvd').replace('Avenue', 'Ave').replace('Street', 'St').replace(/Drive$/, 'Dr').replace(/Road$/, 'Rd').replace('Saint ', 'St ').replace('Circle', 'Cir'); for (const f of [F, flip()]) { P.put(f, P.text(s, 400, 68, { size: 0.9, weight: 600 }), 0, 0, 0.84, 0.142, 0.004, WHITE, 0.3); P.put(f, S, 0, 0.088, 0.88, 0.005, 0.004, WHITE, 0.3); P.put(f, S, 0, -0.088, 0.88, 0.005, 0.004, WHITE, 0.3); } }
  else if (it.t === 'oct') { P.put(F, P.octagon(), 0, 0, 0.752, 0.752, 0.003, WHITE, 0.32); P.put(F, P.octagon(), 0, 0, 0.71, 0.71, 0.0036, RED, 0.32); P.put(F, P.text('STOP', 360, 170, { size: 0.98 }), 0, 0, 0.56, 0.264, 0.0042, WHITE, 0.32); }
  else if (it.t === 'plateP') { const R = P.solid(5), k = it.kind; P.put(F, R, 0, 0, 0.45, 0.61, 0.0025, WHITE, 0.35); const c = k === 1 ? '#17592f' : k === 2 ? RED : '#16294f'; P.put(F, P.text(['PERMIT\nPARKING', 'GAME DAY\nPARKING', 'NO PARKING\nFIRE LANE'][k], 380, 210, { size: 0.86 }), 0, 0.10, 0.40, 0.221, 0.003, c, 0.35); P.put(F, S, 0, -0.045, 0.38, 0.006, 0.003, c, 0.35); P.put(F, P.text(['ALL HOURS\nEXCEPT AS POSTED', 'PASS REQUIRED\nFOLLOW ATTENDANTS', 'AT ANY TIME'][k], 380, 110, { size: 0.8, weight: 600 }), 0, -0.13, 0.36, 0.104, 0.003, c, 0.35); }
  else if (it.t === 'plateC') { P.put(F, P.text(it.name.replace(' ', '\n'), 640, 400, { size: 0.42, weight: 800 }), 0, 0, 1.12, 0.7, 0.004, INK, 0.4); } // the plate of closed roads, 48 by 30 inches (Manual on Uniform Traffic Control Devices, R11-2)
  else if (it.t === 'plateW') { P.put(F, P.text(it.name, 640, 150, { size: 0.95 }), 0, 0, 1.02, 0.239, 0.004, INK, 0.4); }
  else if (it.t === 'callPost') { const V = F.clone().multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)); for (const f of [V, new THREE.Matrix4().multiplyMatrices(F, new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2))]) P.put(f, P.text('EMERGENCY', 520, 90, { size: 0.95, track: 0.06 }), -1.90, 0, 0.92, 0.159, 0.1015, WHITE, 0.3); P.put(F, P.text('PUSH FOR HELP', 260, 36, { size: 0.9 }), 0, 1.195, 0.17, 0.0235, 0.1108, INK); }
  else if (it.t === 'aBoard') { const lines = it.menu ? ['STEAK\nSANDWICHES', 'SODA · WATER'] : ['BURGERS\nBRATS\nHOT DOGS', 'CHIPS · SODA']; for (const s of [0, 1]) { const f = F.clone().multiply(new THREE.Matrix4().makeRotationY(s * Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.19)).multiply(new THREE.Matrix4().makeRotationX(-0.2)); P.put(f, P.text(lines[0], 380, 330, { size: 0.82, font: '"Segoe Print", "Chalkboard SE", "Comic Neue", "DejaVu Sans", sans-serif', weight: 400 }), 0, 0.62, 0.48, 0.417, 0.0075, '#dcd9cc', 0.9); P.put(f, P.text(lines[1], 380, 80, { size: 0.7, font: '"Segoe Print", "Chalkboard SE", "Comic Neue", "DejaVu Sans", sans-serif', weight: 400 }), 0, 0.26, 0.46, 0.097, 0.0075, '#d8b454', 0.9); } }
  else if (it.t === 'transformer') { P.put(F, P.solid(5), -0.38, 0.95, 0.24, 0.17, 0.677, '#c99a1c', 0.45); P.put(F, P.text('WARNING\nHIGH VOLTAGE', 260, 130, { size: 0.72 }), -0.38, 0.95, 0.21, 0.105, 0.678, '#14120c', 0.45); }
  else if (it.t === 'banner') { // four plain cloths: words down the length, or bands of the day's colours; no marks
    const k = it.kind || 0, c = ['#c39a43', '#111d38', '#d8d0ba', '#16294f'][k]; for (const [f, x] of [[F, 0.46], [flip(), -0.46]]) {
      if (k === 2) { for (const [y, h] of [[2.18, 0.05], [2.34, 0.16], [2.62, 0.05], [2.92, 0.05], [3.20, 0.16], [3.36, 0.05]]) P.put(f, S, x, y, 0.56, h, 0.016, y === 2.34 || y === 3.20 ? '#c39a43' : c, 0.85); continue; }
      const V = f.clone().multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)); P.put(V, P.text(['GAME DAY', 'WELCOME', '', 'SATURDAY'][k], 560, 120, { font: k === 3 ? FONT.slab : FONT.serif, weight: 700, size: 0.9, track: 0.05 }), -2.76, x, 1.12, 0.24, 0.016, c, 0.85); for (const y of [2.10, 3.43]) P.put(f, S, x, y, 0.5, k === 1 ? 0.03 : 0.012, 0.016, c, 0.85); } }
}

// The older lamps, benches, bollards and stop signs in src/props.js are replaced by the ones here: found by their shape and taken out.
function retire(scene) {
  const gone = [], near = (a, b, e = 0.03) => Math.abs(a - b) < e;
  for (const o of [...scene.children]) {
    if (!o.isInstancedMesh || o.name) continue; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const { min: a, max: b } = g.boundingBox, w = b.x - a.x, n = o.instanceMatrix.count;
    const k = (near(b.y, 4.72) && w < 0.6) ? 'lamp' : (near(a.y, 3.74) && near(b.y, 4.25)) ? 'lamp glass' : (near(w, 1.8, 0.05) && b.y > 0.85 && b.y < 1) ? 'bench' : (n === 40 && w < 0.35 && b.y > 0.95 && b.y < 1.1) ? 'bollard' : (n === 6 && w > 0.7 && w < 0.85 && b.y > 2.4 && b.y < 2.7) ? 'stop' : null;
    if (k) { scene.remove(o); gone.push(k); }
  }
  return gone;
}

export async function build(ctx) {
  const { data, scene, TER, quality, lite } = ctx, K = lite ? 0.45 : quality === 'ultra' ? 1 : quality === 'high' ? 0.7 : 0.45, newGround = ctx.stage || !!ctx.world?.maps; // the earlier ground lays paths and roads a few centimetres above grade
  const solid = ctx.stage ? null : gather(ctx, await bedPlan(ctx).catch((e) => { console.warn('beds', e); return null; })), site = new Site(data), pl = plan(data, site, { solid, density: lite ? 0.5 : 1, lift: newGround ? { road: 0, path: 0 } : { road: 0.07, path: 0.055 } }), T = TYPES(), P = new Print(lite), items = [], pieces = await loadStreet().catch((e) => { console.warn('street pieces', e); return null; }), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const foot = (x, y) => (newGround ? SURF.h(x, y) : TER.h(x, y)); // the slabs of walks, kerbs and squares lie a little over the terrain
  // years of frost and shoulders: whatever stands on a post has settled a little out of true, the same way for everything at that spot
  const LEAN = { lamp: 0.007, banner: 0.007, bin: 0.018, recycle: 0.018, hallSign: 0.016, panelSign: 0.007, hydrant: 0.02, bollard: 0.018, benchTimber: 0.006, stop: 0.022, parkSign: 0.028, streetPole: 0.012, hoop: 0.008, wayPanel: 0.005 }, h2 = (x, y, k) => { const v = Math.sin(Math.round(x * 20) * 12.9898 + Math.round(y * 20) * 78.233 + k * 37.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }, tilt = new THREE.Quaternion(), eul = new THREE.Euler();
  const frame = (x, y, h, a, s = 1, k = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, foot(x, y) + h, -y), new THREE.Quaternion().setFromAxisAngle(up, a).premultiply(tilt.setFromEuler(eul.set(k * h2(x, y, 1), 0, k * h2(x, y, 2)))), new THREE.Vector3(s, s, s)), sub = (F, t, x, y, z, a, o) => { const m = F.clone().multiply(new THREE.Matrix4().makeRotationY(a)); m.setPosition(v.set(x, y, z).applyMatrix4(F)); const e = m.elements; const it = { t, x: e[12], y: -e[14], m, ...o }; items.push(it); lettering(P, it, m); return it; };
  if (pieces) for (const [k, [v, d]] of Object.entries(CLOSE)) Object.assign(T[k], { pieces: v.map((n, i) => (k === 'bike' ? [pieces[n][0], M.respoke(pieces[n][1], i)] : k === 'hydrant' ? pieces[n].map(M.weather) : pieces[n])), close: d });
  pl.items = pl.items.filter((i) => !(i.t === 'lamp' || i.t === 'banner') || !inPoly([i.x, i.y], EDGE)); // the square before the stadium has lamps of its own
  if (!lite) { T.hallSign.lods[0] = M.hallSignFine(); T.bollard.lods[0] = M.bollardFine(); if (T.lamp.pieces) T.lamp.pieces = T.lamp.pieces.map(([a, b]) => [join([a, M.lampFoot()]), b]); }
  if (ctx.stage) lineup(pl.items);
  for (const it of pl.items) if (it.t === 'benchIron' && !it.set) settle(it, ctx.stage ? null : ctx.world?.maps, { h: (x, y) => { const g = TER.h(x, y), f = foot(x, y); return f > g + 0.06 ? f : g; } }); // on the library's paving too
  if (!ctx.stage && ctx.world?.maps) { for (const it of pl.items) if (it.pad) ctx.world.maps.poly(2, it.pad, []); ctx.world.maps.texA.needsUpdate = true; } // no turf through the slabs
  for (const it of pl.items) {
    const k = LEAN[it.t] || 0, F = it.m || frame(it.x, it.y, it.z || 0, it.a, it.s, k); if (!/manhole|grate/.test(it.t)) it.m = F;
    if (it.t === 'streetPole') { items.push(it); it.blades.forEach(([name, d], n) => sub(frame(it.x, it.y, 0, 0, 1, k), 'blade', 0, 3.14 - n * 0.215, 0, Math.atan2(d[1], d[0]), { name })); sub(F, 'clamp', 0, 2.77, 0, 0); continue; }
    if (it.t === 'stop') { sub(F, 'signPole', 0, 0, 0, 0); sub(F, 'oct', 0, 2.2, 0.027, 0); continue; }
    if (it.t === 'parkSign') { sub(F, 'signPole', 0, -0.25, 0, 0); sub(F, 'plateP', 0, 1.95, 0.026, 0, { kind: it.kind }); continue; }
    if (it.lean) { it.m = F.clone().multiply(new THREE.Matrix4().makeRotationX(it.lean)); }
    items.push(it); lettering(P, it, F); if (it.t === 'benchIron' && !it.set) items.push({ t: 'benchPad', x: it.x, y: it.y, m: it.m }); if (it.note) sub(F, 'plateC', 0, 0.78, -0.028, Math.PI, { name: it.note }), sub(F, 'plateC', 0, 0.78, 0.028, 0, { name: it.note });
  }
  for (const run of pl.rails) { const pts = [[run[0][0], run[0][1]], ...along(run, 1.35, 1.35), run[run.length - 1]].map((p) => new THREE.Vector3(p[0], TER.h(p[0], p[1]) + 0.92, -p[1])); pts.forEach((p, i) => { items.push({ t: 'railPost', x: p.x, y: -p.z, a: 0 }); if (!i) return; const o = pts[i - 1], d = p.clone().sub(o), L = d.length(); if (L < 0.05) return; items.push({ t: 'railBar', x: p.x, y: -p.z, m: new THREE.Matrix4().compose(o.clone().add(p).multiplyScalar(0.5), q.setFromUnitVectors(v.set(1, 0, 0), d.divideScalar(L)).clone(), new THREE.Vector3(L, 1, 1)) }); }); }

  const street = new Street(T, items, scene, TER, { lite, K }); if (pieces) { street.panes = new Panes(scene); const q0 = new THREE.Vector3(1, 1, 1); items.forEach((it) => { if (it.t === 'lamp') it.glass = it.m || new THREE.Matrix4().compose(new THREE.Vector3(it.x, TER.h(it.x, it.y) + (it.z || 0), -it.y), new THREE.Quaternion().setFromAxisAngle(up, it.a || 0), q0.setScalar(it.s || 1)); }); } P.build(scene); if (ctx.stage) for (const m of [street.mat, P.mat, street.panes?.mat]) if (m) installMaterial(m, null); const gone = ctx.stage ? [] : retire(scene);
  { const [x, y] = ctx.stage ? [40, -300] : [28.85, -48.4], r = fieldstone(ctx.T, { lite }); r.position.set(x, TER.h(x, y) - r.userData.sunk, -y); r.rotation.y = 0.35; scene.add(r); if (ctx.stage) installMaterial(r.levels[0].object.material, null); ctx.colliders.push({ o: [[0.6, 0.2], [0.2, 0.48], [-0.5, 0.4], [-0.62, -0.1], [-0.2, -0.48], [0.45, -0.38]].map(([a, b]) => [x + a, y + b]) }); }
  if (!ctx.stage) ctx.colliders.push({ o: [[0.56, 0.14], [0.2, 0.47], [-0.36, 0.42], [-0.56, 0], [-0.3, -0.45], [0.34, -0.42]].map(([a, b]) => [12.6 + a, -49.58 + b]) }); // the grey boulder of the baked quad (STONES in src/crowd/aloof.js)
  // things a walker bumps into
  const R = { lamp: 0.26, bin: 0.35, recycle: 0.35, hydrant: 0.2, callPost: 0.2, bollard: 0.12, streetPole: 0.08, signPole: 0.08 }, B = { benchTimber: [0.92, 0.32], benchIron: [0.92, 0.34], hallSign: [0.76, 0.1], panelSign: [0.84, 0.08], wayPanel: [0.58, 0.08], transformer: [0.9, 0.82], barrier: [1.14, 0.08], table: [0.92, 0.38], teakTable: [0.46, 0.46], teakChair: [0.27, 0.27] };
  for (const it of items) { const r = R[it.t], b = B[it.t]; if (r) ctx.colliders.push({ o: [[r, 0], [0, r], [-r, 0], [0, -r]].map(([x, y]) => [it.x + x, it.y + y]) }); else if (b) { const c = Math.cos(it.a), s = Math.sin(it.a); ctx.colliders.push({ o: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [it.x + c * b[0] * i + s * b[1] * j, it.y + s * b[0] * i - c * b[1] * j]) }); } }
  if (!ctx.stage && ctx.engine) for (const it of items) if (it.t === 'benchIron') { const h = it.a, f = [Math.sin(h), -Math.cos(h)]; ctx.engine.addUse({ x: it.x + f[0] * 0.6, y: it.y + f[1] * 0.6, r: 1.1, label: 'Sit', when: (p) => (p.x - it.x) * f[0] + (p.y - it.y) * f[1] > 0.1, act: (p) => ctx.engine.sit(it.x - f[0] * 0.02, it.y - f[1] * 0.02, h, p) }); }
  if (pl.moved) console.log('street furniture made room', JSON.stringify(pl.moved), 'solids', solid.n.join('/'), solid.ms + ' ms');
  return { street, print: P, stats: { ...pl.count, room: pl.moved, items: items.length, trisPerSet: street.tris, replaced: gone }, items, update(dt, cam) { street.update(cam.x, -cam.z); P.update(cam.x, -cam.z, 220 * K); } };
}

// A bench of the quad's kind goes where its pad meets the walk: turned to run along the paving's edge there, lying with the ground, and somewhere to sit
function settle(it, maps, TER) {
  if (maps) {
    const f = [Math.sin(it.a), -Math.cos(it.a)], r = [Math.cos(it.a), Math.sin(it.a)], on = (u, v) => { const d = maps.at(it.x + r[0] * u + f[0] * v, it.y + r[1] * u + f[1] * v); return Math.min(d[0], d[2]); };
    const e = [-0.9, 0, 0.9].map((u) => { for (let v = 0, b = on(u, 0); v < 2.6; v += 0.05) { const c = on(u, v + 0.05); if (b > 0 && c <= 0) return v + 0.05 * b / (b - c); b = c; } return null; });
    if (!e.includes(null)) { const t = Math.atan2(e[2] - e[0], 1.8), a = Math.abs(t) < 0.35 ? t : 0, gap = (a ? (e[0] + e[2]) / 2 : e[1]) - M.PAD.front - 0.012, m = Math.max(0, Math.min(0.06, gap + M.PAD.front - e[1])) * 0.5; it.x += f[0] * (gap - m); it.y += f[1] * (gap - m); it.a -= a; } // turned: the slab's edge now lies along the walk's
  }
  const c = Math.cos(it.a), s = Math.sin(it.a), at = (u, v) => [it.x + c * u + s * v, it.y + s * u - c * v], h = (u, v) => TER.h(...at(u, v)), { w, back, front, top } = M.PAD, H = w / 2, lim = (v) => Math.max(-0.07, Math.min(0.07, v));
  const du = lim((h(H, front) + h(H, back) - h(-H, front) - h(-H, back)) / (2 * w)), dv = lim((h(-H, front) + h(H, front) - h(-H, back) - h(H, back)) / (2 * (front - back))), y0 = (h(-H, front) + h(H, front)) / 2 + top - dv * front; // the front edge keeps the walk's level
  const X = new THREE.Vector3(c, du, -s).normalize(), Z = new THREE.Vector3(s, dv, c), Y = new THREE.Vector3().crossVectors(Z, X).normalize(); Z.crossVectors(X, Y);
  it.m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(it.x, y0, -it.y); it.pad = [at(-H, back), at(H, back)];
  for (let k = 6; k >= 0; k--) { const u = (k / 3 - 1) * H; let v = front + 0.01; if (maps) for (let q = front - 0.3; q < front + 0.3; q += 0.02) { const d = maps.at(...at(u, q)); if (Math.min(d[0], d[2]) <= 0) { v = q; break; } } it.pad.push(at(u, v)); } // turf stays off as far as the walk itself
}

// Test stage only: one of each, shoulder to shoulder, at plan (25, -300)
function lineup(L) {
  const X = 0, Y = -300, row = [['lamp', 0], ['banner', 0, { dark: true, tint: '#12203f' }], ['bin', 1], ['recycle', 1.9], ['benchTimber', 4], ['benchIron', 6.8], ['hydrant', 8.8], ['callPost', 9.9], ['hallSign', 11.6, { name: 'Zahm Hall' }], ['panelSign', 13.8, { name: 'LaFortune Student Center' }], ['stop', 15.6], ['parkSign', 16.6, { kind: 1 }], ['wayPanel', 18, { rows: [['Notre Dame Stadium', 'up'], ['Hesburgh Library', 'upright'], ['Main Building', 'left'], ['Basilica of the Sacred Heart', 'upleft'], ['Morris Inn', 'back']] }], ['streetPole', 19.6, { blades: [['Moose Krause Circle', [1, 0]], ['Holy Cross Drive', [0.3, 1]]] }], ['bollard', 20.8], ['barrier', 22.8, { note: 'ROAD CLOSED' }], ['cone', 24.5], ['cone', 25.1], ['table', 26.8], ['chair', 26.4, {}, -0.8], ['chair', 27.3, {}, -0.8], ['chair', 28.4], ['aBoard', 29.4], ['transformer', 31.2], ['manhole', 33], ['grate', 34], ['hoop', 35, {}, 0, Math.PI / 2], ['bike', 35.18, { tint: '#1f3d66', lean: 0.1 }, 0, Math.PI / 2], ['hoop', 36, {}, 0, Math.PI / 2], ['bike', 37.6, { tint: '#7c1f1f' }]];
  for (const [t, x, o = {}, v = 0, a = 0] of row) L.push({ t, x: X + x, y: Y - v * -1, a, ...o });
}
