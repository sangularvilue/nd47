// Does everybody's shadow have the shape of the body that casts it? Runs in tools/stage.html, driven by tools/shadowfit.cjs.
// For one person at a time two pictures are taken from the sun: what is drawn (the real materials, seen along the light) and what the real shadow
// map holds. Their overlap (IoU: common area / joint area) is 1 when a shadow has exactly the outline of its person.
import * as THREE from 'three';
import { loadKit } from '../src/avatars.js';
import { enhancePeople } from '../src/extras/faces.js';
import { makeCrowd, ACTS } from '../src/crowd.js';
import { makeMasses, LEVELS } from '../src/crowd/masses.js';
import { cardPose } from '../src/crowd/sheet.js';
import { ACC, ROWS } from '../src/extras/clothing/outfits.js';
import { installMaterial } from '../src/materials.js';
import { TER } from '../src/terrain.js';

const N = 224, SPAN = 2.8; // pixels, metres
export function makeFit(stage, sunDir) {
  const { renderer, scene } = stage, light = new THREE.DirectionalLight(0xffffff, 0), rt = new THREE.WebGLRenderTarget(N, N, { samples: 0 }), A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4);
  light.castShadow = true; light.shadow.mapSize.set(N, N); const cam = light.shadow.camera; Object.assign(cam, { left: -SPAN / 2, right: SPAN / 2, top: SPAN / 2, bottom: -SPAN / 2, near: 1, far: 100 }); cam.updateProjectionMatrix();
  const only = (objs) => { const keep = new Set(), was = []; for (const o of objs) { o.traverse((c) => keep.add(c)); for (let p = o.parent; p; p = p.parent) keep.add(p); } scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !keep.has(o)) { was.push([o, o.layers.mask]); o.layers.mask = 0; } }); return () => { for (const [o, m] of was) o.layers.mask = m; }; };
  // at: centre of the person in world axes
  scene.add(light, light.target); stage.sun.shadow.autoUpdate = false; stage.sun.shadow.needsUpdate = false;
  function pair(at, objs, keepPictures = false) {
    light.target.position.copy(at); light.position.copy(at).addScaledVector(sunDir, 50); light.updateMatrixWorld(); light.target.updateMatrixWorld(); light.shadow.updateMatrices(light);
    const sm = renderer.shadowMap, bg = scene.background, fog = scene.fog, col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), back = only(objs); scene.background = null; scene.fog = null; sm.autoUpdate = true; light.shadow.needsUpdate = true;
    renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, N, N, A); renderer.readRenderTargetPixels(light.shadow.map, 0, 0, N, N, B); renderer.setRenderTarget(null); renderer.setClearColor(col, al); back(); scene.background = bg; scene.fog = fog;
    let both = 0, a = 0, b = 0, ax = 0, bx = 0, ay = 0, by = 0; for (let i = 0; i < N * N; i++) { const p = A[i * 4 + 3] > 127, q = !(B[i * 4] === 255 && B[i * 4 + 1] === 255 && B[i * 4 + 2] === 255); if (p) { a++; ax += i % N; ay += (i / N) | 0; } if (q) { b++; bx += i % N; by += (i / N) | 0; } if (p && q) both++; }
    const px = SPAN / N, r = { iou: a + b ? both / (a + b - both) : 0, drawn: a * px * px, cast: b * px * px, off: a && b ? Math.hypot(ax / a - bx / b, ay / a - by / b) * px : a || b ? 9 : 0 };
    if (keepPictures) r.pic = { a: Uint8Array.from({ length: N * N }, (_, i) => (A[i * 4 + 3] > 127 ? 1 : 0) + (B[i * 4] === 255 && B[i * 4 + 1] === 255 && B[i * 4 + 2] === 255 ? 0 : 2)) }; return r;
  }
  // the outline alone, to compare two pictures taken at different times
  const mask = (at, objs) => { const r = pair(at, objs, true).pic.a; return { drawn: Uint8Array.from(r, (v) => v & 1), cast: Uint8Array.from(r, (v) => v >> 1) }; };
  const iou = (p, q) => { let i = 0, u = 0; for (let k = 0; k < p.length; k++) { i += p[k] & q[k]; u += p[k] | q[k]; } return u ? i / u : 1; };
  // the same after the map of the middle cascade (about 14 cm a texel) and its filter have had their say
  const soft = (p, q, k = 11) => { const g = (m) => { const S = new Float32Array((N + 1) * (N + 1)); for (let y = 0; y < N; y++) { let r = 0; for (let x = 0; x < N; x++) { r += m[y * N + x]; S[(y + 1) * (N + 1) + x + 1] = S[y * (N + 1) + x + 1] + r; } } return (x, y) => S[(y + k) * (N + 1) + x + k] - S[y * (N + 1) + x + k] - S[(y + k) * (N + 1) + x] + S[y * (N + 1) + x]; }, P = g(p), Q = g(q); let a = 0, b = 0; for (let y = 0; y + k <= N; y += 2) for (let x = 0; x + k <= N; x += 2) { const u = P(x, y), v = Q(x, y); a += Math.min(u, v); b += Math.max(u, v); } return b ? a / b : 1; };
  return { pair, mask, iou, soft, N };
}
// red: drawn but casts nothing, blue: casts where nothing is drawn, grey: both
export function board(cells, cols = 8, S = 150) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = cols * S; c.height = Math.ceil(cells.length / cols) * (S + 16); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.font = '10px sans-serif'; const t = document.createElement('canvas'); t.width = t.height = N; const h = t.getContext('2d');
  cells.forEach(({ a, b, text }, k) => { const D = h.createImageData(N, N); for (let i = 0; i < N * N; i++) { const p = a[i], q = b[i], o = ((N - 1 - ((i / N) | 0)) * N + (i % N)) * 4, v = p && q ? [120, 120, 120] : p ? [230, 40, 40] : q ? [40, 80, 240] : [255, 255, 255]; D.data.set([...v, 255], o); } h.putImageData(D, 0, 0); const x = (k % cols) * S, y = Math.floor(k / cols) * (S + 16); g.drawImage(t, x, y + 14, S, S); g.fillStyle = '#000'; g.fillText(text.slice(0, 30), x + 2, y + 11); });
  return c.toDataURL('image/jpeg', 0.85);
}

export async function run(stage, sunDir, opt = {}) {
  const real = window.fetch, abs = (p) => (typeof p === 'string' && p.startsWith('assets/') ? '../' + p : p); window.fetch = (p, o) => real(abs(p), o); THREE.DefaultLoadingManager.setURLModifier(abs);
  const { scene, renderer } = stage, F = makeFit(stage, sunDir), kit = await loadKit(null, {}); await enhancePeople(kit, { sunDir, lite: false }); const out = { bodies: [], levels: [], cards: [], walk: [], double: [], other: [] }, cells = [], v = new THREE.Vector3(), W = kit.wardrobe, cx = 60, cy = -260;
  for (const A of Object.values(kit.avatars)) for (const m of [A.near, A.far]) installMaterial(m, null);
  const names = Object.keys(kit.avatars).sort(), row = (n, test) => { for (let i = 0; i < 400; i++) { const r = W.outfit(n, { act: '', child: kit.avatars[n].child }); if (test(W.data[(r * 8 + 7) * 4 + 3], W.data[(r * 8 + 6) * 4 + 3])) return r; } return null; };
  // ---- bodies: every figure in a few states, some figures in every act
  const full = new Set([names.find((n) => /Female_Adult_0[1-9]/.test(n)), names.find((n) => /Male_Adult_0[1-9]/.test(n) && !/Fem/.test(n)), names.find((n) => /Child/.test(n))]), seen = opt.quick ? [...full] : names;
  const meshes = () => scene.children.filter((o) => o.isInstancedMesh && o.geometry.attributes.iA && o.count);
  for (const n of seen) {
    const A = kit.avatars[n], L = [], add = (what, o) => L.push({ what, o }); W.tex.needsUpdate = true;
    add('standing', { act: 'idle' }); for (let k = 0; k < 4; k++) add('walking ' + k, { act: 'walk', at: k / 4 }); for (const h of [1, 2, 3, 20, 21, 22, 23, 24]) if (h < 3 || A.hats?.third === h) add('hat ' + h, { act: 'idle', hat: h });
    for (const [k, b] of [['backpack', ACC.backpack], ['clear bag', ACC.clear], ['scarf', ACC.scarf], ['hood', ACC.hood]]) if (b) { const r = row(n, (acc) => acc & b); if (r != null) add(k, { act: 'idle', look: r }); }
    add('head turned', { act: 'idle', gaze: [0.8, 0.15, 0.9, 1] }); if (full.has(n)) for (const a of Object.keys(ACTS)) add(a, { act: a, at: 0.4 });
    const people = L.map(({ o }, i) => ({ x: cx + i * 6, y: cy, h: 0.6 + i * 0.7, act: o.act, role: A.child ? 'child' : /Security/.test(n) ? 'guard' : '', speed: 0, z: TER.h(cx, cy), look: o.look })), lod = [0, 0, 0], crowd = makeCrowd({ ...kit, avatars: { [n]: A } }, people, scene, { lod, cap: [900, 900], far: 5000, farMax: 5000 });
    people.forEach((P, i) => { const o = L[i].o; P.hat = o.hat ?? 0; if (o.at != null) P.phase = o.at * P.frames; P.rate = 0; P.gaze = o.gaze || [0, 0, 0, 0]; P.wide = 1; P.s = A.child ? 0.8 : 1; }); let side = 0;
    const shape = []; for (let l = 0; l < 4; l++) { for (let k = 0; k < 3; k++) lod[k] = k >= l ? 1e6 : -1; crowd.update(0, v.set(cx - 200 * (side ^= 1), 0, -cy)); W.tex.needsUpdate = false; const M = meshes();
      people.forEach((P, i) => { v.set(P.x, P.z + 0.95 * P.s, -P.y); const r = F.pair(v, M, true), a = Uint8Array.from(r.pic.a, (q) => q & 1), b = Uint8Array.from(r.pic.a, (q) => q >> 1); delete r.pic; const e = { n, what: L[i].what, l, clip: P.clip.name, ...r }; out.bodies.push(e); if (r.iou < 0.95 && cells.length < 160) cells.push({ a, b, text: `${r.iou.toFixed(2)} L${l} ${n.replace('_Adult', '')} ${L[i].what}`, iou: r.iou });
        shape[i] ||= []; if (l) out.levels.push({ n, what: L[i].what, l, iou: F.iou(shape[i][l - 1], b) }); shape[i][l] = b;
        if (l === 2) { /* the levels before stay inside the first cascade */ const g = M[0].geometry, ix = g.index, I = M[0].userData.instances?.shadowIndex; if (I) { g.setIndex(I); const t = F.mask(v, M).cast; g.setIndex(ix); out.levels.push({ n, what: L[i].what, l: l + 10, iou: F.soft(a, t) }); } } }); }
    for (const o of scene.children.filter((o) => o.isInstancedMesh)) { scene.remove(o); o.dispose(); }
  }
  // ---- cards: the same people first as bodies, then as cards
  { const R = 90, C = Math.round(2 * Math.PI * R), D = new Float32Array(C * 4), gx = 60, gy = -330; for (let i = 0; i < C; i++) { const a = i / C * 6.2832; D.set([gx + Math.cos(a) * R, gy + Math.sin(a) * R, 3, 4], i * 4); }
    const circuit = { base: 0, len: C, layer: 0, samples: D, wide: 4, open: false }, routes = { data: D, count: C, circuits: [circuit] }, level = { ...LEVELS.ultra, reach: 700, most: 4000 }, masses = makeMasses({ kit, renderer, scene, routes, sunDir, max: 1200, level }), acts = Object.keys(ACTS).filter((a) => !/^walk/.test(a)), list = [];
    const w = acts.length, per = opt.quick ? 3 : 8; for (let j = 0; j < per; j++) acts.forEach((a, i) => { const x = gx - 60 + i * 6, y = gy - 40 + j * 9, h = (i * 2.4 + j * 1.9) % 6.28, k = masses.stand(x, y, 3, h, a, a === 'ground' ? {} : {}); list.push({ k, a, x, y, h }); }); void w;
    const solo = (a, side) => ({ who: [{ act: a, side: 0, back: 0 }], speed: 1.25, w: side }), M0 = masses.count, step = 6.5, nw = Math.min(opt.quick ? 24 : 84, Math.floor(C / step)); const walks = ['walk', 'walk', 'walk', 'walkPockets', 'walkText', 'walkCarry', 'walkFast']; for (let i = 0; i < nw; i++) masses.walk(circuit, i * step, solo(walks[i % walks.length])); void M0;
    masses.build(); installMaterial(masses.group.children[0].material, null); const lod = [-1, 1e6, 1e6], crowd = makeCrowd(kit, [], scene, { lod, cap: [900, 3000], far: 5000, farMax: 5000, masses }); let s = 0; const near = () => { masses.group.visible = true; crowd.update(0, v.set(gx + (s ^= 1) * 15, 3, -gy)); return meshes(); }, cards = masses.group.children, shots = new Map(), cut = kit.uCut.value, keep0 = cut.clone();
    for (const t of opt.quick ? [0.4] : [0.4, 0.71]) { kit.uT.value = t; const B = near(), P = [...masses.live.values()]; for (const p of P) { v.set(p.x, p.z + (p.up || 0) + 0.95 * p.s, -p.y); shots.set(p.i, [v.clone(), F.pair(v, B, true), { x: p.x, y: p.y, h: p.h }]); }
      // what the card shows: the figure it was taken of, in the pose of the picture, where the person stands
      const real = P.map((p) => ({ av: p.av, row: p.row, frames: p.frames, phase: p.phase, rate: p.rate, gaze: p.gaze, wide: p.wide, clip: p.clip })), ref = new Map(); for (const p of P) { const q = masses.picture(p.i), { C, frame } = cardPose(q.body.anim.clips, q.pose, q.stride); Object.assign(p, { av: q.body, row: C.row, frames: C.frames, phase: frame, rate: 0, gaze: [0, 0, 0, 0], wide: q.wide, prop0: p.prop, prop: 0 }); }
      near(); for (const p of P) ref.set(p.i, F.mask(shots.get(p.i)[0], meshes()).drawn); P.forEach((p, k) => { Object.assign(p, real[k]); p.prop = p.prop0; }); near();
      const keep = cut.clone(); cut.set(1e5, 1e5, 70, 8); for (const m of B) m.visible = false; for (const p of P) { const [at, r, pos] = shots.get(p.i), b = F.mask(at, cards).cast, a = Uint8Array.from(r.pic.a, (q) => q & 1), i = F.iou(a, b); let ax = 0, bx = 0, na = 0, nb = 0, ay = 0, by = 0; for (let k = 0; k < a.length; k++) { if (a[k]) { na++; ax += k % F.N; ay += (k / F.N) | 0; } if (b[k]) { nb++; bx += k % F.N; by += (k / F.N) | 0; } }
        const own = F.iou(ref.get(p.i), b), e = { act: p.act, walk: !!p.w, body: r.iou, iou: own, leaves: i, soft: F.soft(a, b), area: nb / Math.max(1, na), dx: na && nb ? (bx / nb - ax / na) * SPAN / F.N : 9, dy: na && nb ? (by / nb - ay / na) * SPAN / F.N : 9, hat: p.hat, h: +pos.h.toFixed(2), clip: p.clip.name, n: p.av.name }; out.cards.push(e); if (cells.length < 320 && out.cards.length % (opt.quick ? 3 : 14) === 0) cells.push({ a: ref.get(p.i), b, text: `${own.toFixed(2)} card ${p.act} ${p.clip.name.slice(2, 16)}`, iou: own, card: true }); }
      cut.copy(keep); for (const m of B) m.visible = true; }
    // ---- the soft shade underfoot, over a second of walking
    kit.uCut.value.copy(keep0); { near(); let far = 0; const m = new THREE.Matrix4(), c = v.clone(); for (let i = 0; i < 60; i++) { crowd.update(1 / 60, c); for (const p of masses.live.values()) if (p.w && p.spot >= 0) { crowd.blob.getMatrixAt(p.spot, m); far = Math.max(far, Math.hypot(m.elements[12] - p.x, m.elements[14] + p.y)); } } out.contact = far; }
    // ---- where a body hands over to its card: nobody may cast twice, or not at all
    kit.uT.value = 0.4; const B = near(), P = [...masses.live.values()].filter((p) => !p.w).slice(0, 60); for (const p of P) for (const d of [-0.8, -0.2, 0.2, 0.8, 3]) { cut.set(p.x + 100, -p.y, 100, 1 + 1e-6); cut.z = 100 - d + 0.5; v.set(p.x, p.z + (p.up || 0) + 0.95 * p.s, -p.y); const b = F.pair(v, B), c = F.pair(v, cards); out.double.push({ d, body: +b.cast.toFixed(2), bodyDrawn: +b.drawn.toFixed(2), card: +c.cast.toFixed(2) }); }
  }
  // ---- summary
  const mean = (l, f) => l.reduce((q, e) => q + f(e), 0) / Math.max(1, l.length), by = (l, key, f = (e) => e.iou) => { const m = new Map(); for (const e of l) { const k = key(e); if (!m.has(k)) m.set(k, []); m.get(k).push(f(e)); } return Object.fromEntries([...m].map(([k, q]) => { q.sort((a, b) => a - b); return [k, [+(q.reduce((s, x) => s + x, 0) / q.length).toFixed(3), +q[0].toFixed(3), q.length]]; })); };
  cells.sort((a, b) => !!a.card - !!b.card || a.iou - b.iou); const pic = [cells.filter((c) => !c.card).slice(0, 64), cells.filter((c) => c.card).slice(0, 64)].map((l) => (l.length ? board(l) : null));
  const sum = { // [mean, worst, how many]
    bodyLevel: by(out.bodies, (e) => 'L' + e.l), bodyWhat: by(out.bodies, (e) => e.what), bodyFigure: by(out.bodies, (e) => e.n), nothing: out.bodies.filter((e) => e.drawn > 0.02 && e.cast < 0.02).length, off: Math.max(...out.bodies.map((e) => e.off)), levelChange: by(out.levels.filter((e) => e.l < 10), (e) => `L${e.l - 1}>L${e.l}`), coarseCascade: by(out.levels.filter((e) => e.l > 9), (e) => 'L' + (e.l - 10)),
    contact: +out.contact.toFixed(3), cardAct: by(out.cards, (e) => e.act), cards: by(out.cards, (e) => (e.walk ? 'walking' : 'staying')), againstBodyThatLeaves: by(out.cards, (e) => (e.walk ? 'walking' : 'staying'), (e) => e.leaves), sameSoft: by(out.cards, (e) => (e.walk ? 'walking' : 'staying'), (e) => e.soft), cardArea: +mean(out.cards, (e) => e.area).toFixed(3), cardOff: [+mean(out.cards, (e) => e.dx).toFixed(3), +mean(out.cards, (e) => e.dy).toFixed(3)], hand: by(out.double, (e) => e.d, (e) => (e.body > 0.05 ? 1 : 0) + (e.card > 0.05 ? 1 : 0)) };
  return { sum, pic, raw: opt.raw ? out : undefined };
}

// ---- pictures: a low camera, the sun from the side, everybody on plain concrete. views(stage, sunDir) -> { name: jpeg }
export async function views(stage, sunDir) {
  const real = window.fetch, abs = (p) => (typeof p === 'string' && p.startsWith('assets/') ? '../' + p : p); window.fetch = (p, o) => real(abs(p), o); THREE.DefaultLoadingManager.setURLModifier(abs);
  const { scene, renderer, camera, sun } = stage, kit = await loadKit(null, {}); await enhancePeople(kit, { sunDir, lite: false }); const X = 440, Y = -190, z = 0, len = 460, D = new Float32Array(len * 2 * 4), lines = [], sx = sunDir.x, sy = -sunDir.z, l = Math.hypot(sx, sy), side = [-sx / l, -sy / l], ahead = [-side[1], side[0]]; // people are seen along `ahead`, their shadows fall to one side
  const at = (a, s) => [X + ahead[0] * a + side[0] * s, Y + ahead[1] * a + side[1] * s]; for (let c = 0; c < 2; c++) { for (let i = 0; i < len; i++) { const p = at(i - 120, c ? 2.6 : -1.2); D.set([p[0], p[1], z, i > len - 4 || i < 3 ? -1 : 1.2], (c * len + i) * 4); } lines.push({ base: c * len, len, layer: 0, samples: D.subarray(c * len * 4, (c + 1) * len * 4), wide: 0.4, open: true }); }
  const masses = makeMasses({ kit, renderer, scene, routes: { data: D, count: len * 2, circuits: lines }, sunDir, max: 400, level: LEVELS.ultra }); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const group = (a, s, list) => list.forEach((n, i) => { const t = i / list.length * 6.283 + a, r = 0.75 + list.length * 0.06, p = at(a + Math.cos(t) * r, s + Math.sin(t) * r), c = at(a, s); masses.stand(p[0], p[1], z, Math.atan2(c[0] - p[0], -(c[1] - p[1])), n); });
  group(5, -4.4, ['talk', 'listen', 'drink', 'phone']); group(8.5, 5.4, ['wave', 'cheer', 'idle']); for (const a of [34, 40, 47, 55, 62, 74, 82, 90, 99, 108, 120, 134, 148]) for (const s of [-9, -5.5, 6, 10]) group(a + rnd() * 3, s + rnd(), ['talk', 'listen', 'drink', 'cheer', 'idle', 'phone', 'clap', 'wave'].slice(rnd() * 4 | 0).slice(0, 2 + (rnd() * 3 | 0)));
  for (let i = 0; i < 70; i++) masses.walk(lines[i & 1], 112 + i * 2.1, { speed: 1.25, who: [{ act: ['walk', 'walk', 'walkPockets', 'walkCarry'][i % 4], side: 0, back: 0 }] }); masses.build();
  for (const A of Object.values(kit.avatars)) for (const m of [A.near, A.far]) installMaterial(m, null); const crowd = makeCrowd(kit, [], scene, { lod: [11, 30, 55], cap: [16, 80], far: 800, farMax: 4000, masses }); for (const m of masses.group.children) installMaterial(m.material, null);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa9a59b, roughness: 0.95 })); ground.position.set(X, z, -Y); ground.receiveShadow = true; scene.add(ground); installMaterial(ground.material, null); scene.traverse((o) => { if (o.isMesh && o.geometry.type === 'BufferGeometry' && o.receiveShadow && !o.castShadow && o !== ground) o.visible = false; });
  const out = {}, shot = (name, eye, to, fov, S, t) => { const e = at(eye[0], eye[2]), g = at(to[0], to[2]); camera.fov = fov; camera.position.set(e[0], z + eye[1], -e[1]); camera.lookAt(g[0], z + to[1], -g[1]); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); kit.uT.value = t; crowd.update(0.001, new THREE.Vector3(e[0] + 40, 2, -e[1])); crowd.update(0.001, camera.position); for (let i = 0; i < 12; i++) crowd.update(0.03, camera.position); kit.uT.value = t; crowd.update(0, camera.position); const s = sun.shadow.camera, c = new THREE.Vector3(g[0], z, -g[1]); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, 200); sun.target.updateMatrixWorld(); Object.assign(s, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 3400 }); s.updateProjectionMatrix(); sun.shadow.radius = 1 / (2 * S); sun.shadow.bias = -(0.02 + 2 * S / 2048 * 1.1) / 3400; sun.shadow.normalBias = Math.min(0.5, 0.012 + S / 1024 * 0.9); renderer.render(scene, camera); out[name] = renderer.domElement.toDataURL('image/jpeg', 0.92); };
  sun.shadow.autoUpdate = true; shot('near', [1, 2.6, 2.4], [9.5, 0, 2.6], 48, 14, 5.0); for (let i = 0; i < 4; i++) shot('phase' + i, [6, 2.6, 6.5], [9.5 + i * 0.34, 0.2, -0.2], 38, 12, 5.0 + i * 0.27); shot('mid', [0, 9, 0], [44, 0, 1], 15, 32, 5.0); shot('change', [0, 14, 0], [72, 0, 1], 8, 32, 5.0); shot('far', [0, 22, 0], [112, 0, 1], 9, 60, 5.0); return out;
}

// the people of tools/stage.html?m=kit&row=1&gap=4 (bodies, garments, hair, hats and held things of people2) and the figure the visitor walks as
export async function others(stage, sunDir) {
  const { scene } = stage, F = makeFit(stage, sunDir), v = new THREE.Vector3(), out = {}, cells = [], made = await (await import('../src/extras/kit.js')).build(stage.extras.ctx); made.update(0, new THREE.Vector3(400, 5, 304)); scene.updateMatrixWorld(true);
  const list = []; scene.traverse((o) => { if (o.isMesh && o.visible && o.castShadow) list.push(o); }); const bare = []; scene.traverse((o) => { if (o.isMesh && o.visible && !o.castShadow && o.receiveShadow) bare.push(o.name || o.geometry.type); });
  for (let i = 0; i < 6; i++) { v.set(400 + (i - 2.5) * 4, TER.h(400, -300) + 0.95, 300); const e = F.pair(v, list, true), a = e.pic.a; out['person ' + i] = +e.iou.toFixed(3); cells.push({ a: Uint8Array.from(a, (q) => q & 1), b: Uint8Array.from(a, (q) => q >> 1), text: `${e.iou.toFixed(3)} person ${i}` }); }
  const real = window.fetch; window.fetch = (p, o) => real(typeof p === 'string' && p.startsWith('assets/') ? '../' + p : p, o); const kit = await loadKit(null, {}); if (kit.hero) { const H = kit.hero.scene; H.position.set(430, 3, 300); scene.add(H); const mix = new THREE.AnimationMixer(H); for (const [n, c] of Object.entries(kit.clips)) { mix.stopAllAction(); mix.clipAction(c).play(); mix.setTime(c.duration * 0.3); H.updateMatrixWorld(true); const l = []; H.traverse((o) => { if (o.isMesh && o.userData.part !== 'opacity') { o.castShadow = true; o.frustumCulled = false; l.push(o); } }); const e = F.pair(v.set(430, 3.95, 300), l); out['visitor ' + n] = +e.iou.toFixed(3); } }
  return { out, bare: [...new Set(bare)], pic: board(cells, 6) };
}
