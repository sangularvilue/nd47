// stadium: the inside of Notre Dame Stadium, rebuilt from the lidar. See src/extras.js for the interface.
// Outer wall and upper concourse: stadium/wall.js, stands: bowl.js, concourse under them: hall.js, the square before the Rockne Gate: plaza.js.
import * as THREE from 'three';
import { G, installMaterial, limestone, patch } from '../materials.js';
import { wallSkin, loadWalls } from './walls.js';
import { precast, brick as brickFinish, concrete, plain } from './stadium/skin.js';
import { obb } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { SURF } from '../surface.js';
import { claim } from './walks.js';
import { Mesh3, measure, buildStands, runs, steps, FIELD, TOP, HOOD, TUN } from './stadium/bowl.js';
import { fieldMaterial, YD } from './stadium/field.js';
import { buildHall, paintedBlock, HALL, EYE } from './stadium/hall.js';
import { outline, buildWall, NORTH, Skin, tube as wallTube } from './stadium/wall.js';
import { gateTents } from './stadium/gatetents.js';
import { buildPlaza } from './stadium/plaza.js';
import { makeTeams } from './stadium/team.js';
import { makeFittings } from './stadium/fittings.js';
import { buildPremium, inLoge, wideGlass } from './stadium/premium.js';
import { makeCrowd } from './stadium/crowd.js';
import { RULES } from '../instances.js';

const up = [0, 1, 0], TAU = Math.PI * 2;

// the ground inside the outer wall is ours: no survey walk is laid through the concourse (outline of the building, 25 cm in)
claim([[399.7,-635.6],[406.7,-636.7],[417.1,-636.9],[455.4,-636.4],[469.0,-635.3],[479.4,-633.0],[488.1,-630.8],[491.4,-629.0],[504.8,-622.0],[500.4,-614.8],[506.8,-610.1],[511.8,-605.4],[515.5,-600.9],[518.4,-596.8],[522.5,-589.7],[525.1,-583.5],[527.1,-577.6],[524.1,-576.9],[526.6,-566.4],[527.3,-557.4],[526.2,-455.0],[525.4,-446.5],[523.6,-436.9],[521.0,-429.2],[517.1,-421.9],[513.5,-416.0],[509.3,-410.9],[504.3,-405.9],[498.4,-400.8],[502.9,-393.6],[490.9,-386.9],[477.4,-382.8],[462.4,-380.6],[452.0,-379.9],[450.0,-379.9],[438.5,-379.8],[436.1,-379.8],[427.7,-380.1],[420.9,-380.3],[411.8,-380.7],[398.9,-382.8],[389.1,-385.4],[379.5,-388.9],[370.5,-394.4],[374.9,-401.7],[370.0,-405.3],[363.6,-411.8],[357.7,-418.7],[352.8,-426.4],[349.5,-434.7],[347.9,-438.2],[345.0,-447.6],[344.5,-456.2],[344.6,-556.0],[346.4,-567.9],[349.1,-579.1],[349.6,-581.5],[353.3,-589.8],[355.6,-593.7],[359.2,-599.7],[363.6,-605.1],[370.0,-611.6],[375.1,-615.5],[376.5,-616.3],[372.3,-623.8],[388.0,-631.9]]);
function screenTex(k) { // picture for the videoboard: the east sideline, a score line, no marks of any kind
  const c = document.createElement('canvas'); c.width = 1024 * k; c.height = 580 * k; const g = c.getContext('2d'); g.scale(k, k);
  g.fillStyle = '#27401f'; g.fillRect(0, 0, 1024, 500);
  g.fillStyle = '#0c1526'; g.fillRect(0, 500, 1024, 80); g.fillStyle = '#b99a4b'; g.fillRect(0, 498, 1024, 4); g.fillStyle = '#f3f1ea'; g.font = 'bold 46px "Liberation Sans", Arial, sans-serif'; g.textBaseline = 'middle';
  for (const [t, x] of [['HOME', 30], ['0', 185], ['GUEST', 260], ['0', 440], ['KICKOFF IN', 525]]) g.fillText(t, x, 542);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const ready = new THREE.TextureLoader().loadAsync(new URL('../../assets/stadium/screen.webp', import.meta.url).href).then((o) => { g.drawImage(o.image, 0, 0, 1024, 498); t.needsUpdate = true; }).catch(() => {}); // a view of the sideline rendered with this very model
  return { t, ready };
}
// half an hour before kick-off: one small text for every clock in the bowl, drawn again when the second changes
function countdown() { const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; let was = -1;
  const tick = (now) => { const s = 1800 - (Math.floor(now) % 1500); if (s === was) return; was = s; g.fillStyle = '#06080c'; g.fillRect(0, 0, 256, 80); g.fillStyle = '#ffb43c'; g.font = 'bold 74px "Liberation Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 128, 44); t.needsUpdate = true; };
  tick(0); return { t, tick }; }
function clockTex(text, w = 512, h = 104) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#05070b'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb43c'; g.font = `bold ${h * 0.7}px "Liberation Mono", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * 0.54); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export async function build(ctx) {
  const { scene, T, data, quality, lite, stage } = ctx;
  const b = data.buildings.find((q) => q.n === 'Notre Dame Stadium'); if (!b) return null;
  const J = await (await fetch(new URL('../../data/stadium.json', import.meta.url))).json(), base = baseOf(b), B = measure(J, base), { P, cx, cy } = B;
  Mesh3.slim = lite; // vertices in 24 bytes instead of 44, see bowl.js
  const grp = new THREE.Group(); grp.name = 'stadium-inside'; const mats = [], M = (m) => { mats.push(m); return m; };
  const wrapA = (t) => ((t % TAU) + TAU) % TAU;

  // ---- outer wall first: everything inside keeps to its line
  const O = outline(B), gate = [NORTH.x, NORTH.y], axis = () => TUN.x, yEnd = gate[1] - 5.2, OW = buildWall(B, O, { lite });
  // ---- terrain: sink it under the stands, level it at the field and grade the tunnel ramp. Walking uses these heights, too
  const TT = TER.t, y1 = yEnd, grade = HALL, ramp = (y) => { const k = Math.min(1, Math.max(0, (y + 440) / (y1 + 440))); return FIELD + (grade - FIELD) * k; };
  const inTun = (x, y, pad = 0) => y > -446 && y < y1 && Math.abs(x - axis(y)) < TUN.half + pad;
  if (TT?.d) {
    // field level inside the wall, an easy slope under the lowest rows (steeper ground would hold back whoever climbs the aisle above it), then the concourse
    const sunk = (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), t = Math.atan2(dy, dx); if (inTun(x, y, 2.2)) return ramp(y) - 0.03; if (r > O.outer(t) - 0.15) return null; const w = B.wall(t) + 1.7, a = Math.max(w + 1.2, B.r(t, 0.04)), c = Math.max(a + 7, B.r(t, 3.4)), k = (q) => Math.min(1, Math.max(0, q)); let h = HALL - 0.02, l = 0; if (r < c) { let u = 3.4; for (let i = 0; i < 9; i++) { const m = (l + u) / 2; if (B.r(t, m) < r) l = m; else u = m; } h = Math.max(0, l - 0.12); } /* never above the rows, or people float over the front walk */ return Math.min(FIELD - 0.03 + 1.12 * k((r - w) / 1.2) + (HALL - FIELD - 1.11) * k((r - a) / (c - a)), r < a ? 9 : h); };
    for (let j = 0; j < TT.H; j++) { const y = TT.y0 + (j + 0.5) * TT.cs; if (y < -646 || y > -376) continue; for (let i = 0; i < TT.W; i++) { const x = TT.x0 + (i + 0.5) * TT.cs; if (x < 330 || x > 545) continue; const h = sunk(x, y); if (h != null) TT.d[j * TT.W + i] = h; else if (Math.hypot(x - cx, y - cy) < O.outer(Math.atan2(y - cy, x - cx)) + 1.5) TT.d[j * TT.W + i] = Math.min(TT.d[j * TT.W + i], HALL - 0.05); } }
    // the drawn terrain comes in tiles whose levels of detail share one vertex buffer: keep it below every floor in here
    const done = new Set(), grid = (v, o) => Math.abs((v - o) / TT.cs - 0.5 - Math.round((v - o) / TT.cs - 0.5)) < 0.01; scene.traverse((o) => { const p = o.isMesh && !o.matrixAutoUpdate && o.parent?.userData.update && o.geometry.attributes.position; if (!p || done.has(p) || !grid(p.getX(0), TT.x0) || !grid(-p.getZ(0), TT.y0)) return; done.add(p); let hit = false; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = -p.getZ(i); if (x < 330 || x > 545 || y < -646 || y > -376) continue; const h = sunk(x, y); if (h != null) { const R = Math.hypot(x - cx, y - cy), deep = O.outer(Math.atan2(y - cy, x - cx)) - R; p.setY(i, h > HALL - 0.1 ? (deep < 3 ? Math.min(p.getY(i), HALL - 0.06) : HALL - 0.4) : -4); hit = true; } } if (hit) p.needsUpdate = true; });
  }

  // ---- materials
  const mk = (id, rep, t, extra = {}) => { const s = T.scan?.[id], m = new THREE.MeshStandardMaterial({ roughness: 0.92, vertexColors: true, side: THREE.DoubleSide, ...extra }); if (s) { Object.assign(m, T.scan.set(id, rep)); m.color.setRGB(t[0] / s.avg.r, t[1] / s.avg.g, t[2] / s.avg.b); } else m.color.setRGB(...t); return M(m); };
  const concM = mk('concrete_pavement', 1, [0.29, 0.272, 0.24]), brickM = mk('yellow_brick', 1.35, [0.40, 0.31, 0.19]);
  const benchM = M(new THREE.MeshStandardMaterial({ color: 0x9a9b98, roughness: 0.48, metalness: 0.25, vertexColors: true })), steel = M(new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.45, metalness: 0.6, vertexColors: true }));
  if (stage) await loadWalls(ctx.renderer, new URL('../../assets/', import.meta.url).href, lite, quality, ['buff', 'lime', 'brick', 'conc']); // the tiles the campus loads, so that the stage shows what the campus will
  // the phone has one program for all precast and one for all paving: same key, same joints, four ledges each
  const CAST = (o) => (lite ? { ...o, grade: o.grade ?? 1.6, tops: [...o.tops, 99, 99, 99].slice(0, 4), joint: 0.0075, mortar: [0.2, 0.01], key: 'L' } : o);
  const stoneM = lite ? M(precast(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), CAST({ color: [0.565, 0.488, 0.372], panel: [1.8, 0.6], tops: [99], amount: 0.5 }))) : M(limestone(new THREE.MeshStandardMaterial({ color: 0xcbbd9f, roughness: 0.85, vertexColors: true, side: THREE.DoubleSide })));
  const glow = (c, k) => M(new THREE.MeshStandardMaterial({ color: 0, emissive: c, emissiveIntensity: k, roughness: 0.4 }));
  // one program for all lamps, one for all surfaces that lamps nobody computes shine on (k + eye * uEye of the light w, i of what comes from the sky)
  const glowVc = (r, g, b, roughness) => M(patch(new THREE.MeshStandardMaterial({ color: 0, vertexColors: true, roughness }), 'glowVc', (sh) => { sh.uniforms.uGl = { value: new THREE.Vector3(r, g, b) }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n uniform vec3 uGl;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * uGl;'); }));
  const softLit = (roughness, w, k, eye, i) => M(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, side: THREE.DoubleSide }), 'softLit', (sh) => { sh.uniforms.uEye = EYE; sh.uniforms.uSl = { value: new THREE.Vector3(...w) }; sh.uniforms.uSk = { value: new THREE.Vector3(k, eye, i) }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n uniform float uEye; uniform vec3 uSl, uSk;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uSl * (uSk.x + uSk.y * uEye);').replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= uSk.z;'); }));
  const darkM = M(patch(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), 'stadLit', (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vSw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSw = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 { vec3 p = vSw * vec3(1., 1., 1.) + vSw.zxy * .37; float a = sn(p * 1.1) * .5 + sn(p * 4.7) * .3 + sn(p * 21.) * .2; diffuseColor.rgb *= mix(.84, 1.13, a) * mix(.86, 1., smoothstep(1.75, 2.15, vSw.y)); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(.5, .42, .3) * uEye;').replace('#include <common>', '#include <common>\n uniform float uEye; varying vec3 vSw; float sh3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); } float sn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(sh3(i), sh3(i + vec3(1,0,0)), f.x), mix(sh3(i + vec3(0,1,0)), sh3(i + vec3(1,1,0)), f.x), f.y), mix(mix(sh3(i + vec3(0,0,1)), sh3(i + vec3(1,0,1)), f.x), mix(sh3(i + vec3(0,1,1)), sh3(i + vec3(1,1,1)), f.x), f.y), f.z); }').replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= mix(.1, 1., uEye);'); sh.uniforms.uEye = EYE; }));

  // ---- stands
  const st = buildStands(B, { seg: lite ? 72 : 240, rails: lite ? 'none' : quality !== 'low', open: O.gaps }), addM = (m3, m, cast) => { const o = m3.mesh(m, cast); if (o) grp.add(o); return o; };
  st.conc.forEach((q) => addM(q, concM)); 
  // From outside, no higher than 20 m and 25 m or more from the wall, the wall and the stands' own concrete stand before every bench and rail: 720 views round the stadium, 25 to 800 m off,
  // showed three pixels of them at most. What the gates and the tunnel let one see (the concrete, the hall, the turf) stays.
  const outside = (x, y, z) => { const u = x - cx, v = -z - cy; return y < 20 && Math.hypot(u, v) > O.outer(Math.atan2(v, u)) + 25; }, within = (m) => { if (m) m.userData.sight = { hidden: outside }; };
  st.bench.forEach((q) => within(addM(q, benchM, false))); within(addM(st.metal, steel, false)); addM(st.dark, darkM, false);
  addM(st.pads, M(new THREE.MeshStandardMaterial({ color: 0x0b1730, roughness: 0.55, vertexColors: true, side: THREE.DoubleSide })));

  // ---- field
  const turfA = data.areas.find((a) => a.sp === 'american_football' && a.n && /Notre Dame/.test(a.n)) || { o: [[462.7, -454.1], [413.9, -454.6], [414.9, -563.9], [463.7, -563.4]] };
  const fo = obb(turfA.o), long = fo.hu > fo.hv ? fo.u : fo.v, un = long[1] > 0 ? long : [-long[0], -long[1]], fc = fo.c, uw = [-un[1], un[0]]; // un: north goal, uw: west sideline
  const FP = (n, w, h) => [fc[0] + (un[0] * n + uw[0] * w) * YD, FIELD + h, -(fc[1] + (un[1] * n + uw[1] * w) * YD)];
  {
    const g = new THREE.BufferGeometry(), p = [fc[0], FIELD, -fc[1]], uv = [fc[0] / 1.2, fc[1] / 1.2], ix = [], N = 120; for (let i = 0; i < N; i++) { const t = i / N * TAU, q = P(t, B.wall(t) + 0.05, FIELD); p.push(...q); uv.push(q[0] / 1.2, -q[2] / 1.2); ix.push(0, i + 1, (i + 1) % N + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, M(fieldMaterial({ c: fc, u: un }, lite ? 512 : 1024))); m.receiveShadow = true; grp.add(m);
  }
  // what stands beside the field (stadium/fittings.js): posts (18 ft 6 in wide, bar at 10 ft; the lidar has the uprights 12.2 m above the turf), pylons, benches, tables with drinks, racks of balls; the people come with the crowd
  const things = [...st.tarps], people = [], side = (s) => Math.atan2(-(-uw[0] * s), -(uw[1] * s)), put = (t, n, w, yaw = 0, h = 0) => things.push({ t, p: FP(n, w, h), yaw }); // side: yaw that looks at the field from side s
  for (const s of [1, -1]) {
    put('goal', 62.2 * s, 0, Math.atan2(-un[0] * s, un[1] * s)); const F = Math.atan2(-uw[0] * s, uw[1] * s), V = (k) => ((k * 0.618 + (s > 0 ? 0.2 : 0.65)) % 1) - 0.5;
    [-17, -6, 5, 16].forEach((n, i) => { for (const k of [-2.52, 2.52]) put('bench', n + k, 32.6 * s, F + 0.006 * V(i + k)); if (i % 3 !== 1) put('towels', n + 3.4 * Math.sign(V(i)), 32.58 * s, F + V(i + 5), 0.49); put('bottles', n - 4.6 + i * 0.7, 32.0 * s, F + 2 * V(i)); if (i & 1) put('bottles', n + 1.9, 32.6 * s, F + 0.5 * V(i), 0.49); });
    for (const n of [-24, 24]) put('drinks', n, 33 * s, F); for (const [n, w] of [[-28.6, 32.7], [28.8, 32.6]]) put('rack', n, w * s, F + 0.25 * V(n + 40));
    let q = 31 * (s + 2); const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 75; i++) { const n = (rnd() - 0.5) * 52, w = (29.3 + rnd() * rnd() * 5.6) * s; if (Math.abs(w) > 31.6 && Math.abs(w) < 33.6) continue; const p = FP(n, w, 0); people.push([p[0], FIELD, p[2], side(s) + (rnd() - 0.5) * 0.7, 0, 0, -1, 1.1, s > 0 ? (rnd() < 0.7 ? [0.012, 0.026, 0.07] : [0.4, 0.4, 0.39]) : (rnd() < 0.45 ? [0.55, 0.55, 0.53] : [0.05, 0.05, 0.055])]); }
    for (let i = 0; i < 26; i++) { const n = (rnd() < 0.5 ? -1 : 1) * (28 + rnd() * 28), w = (30.5 + rnd() * 2.5) * s, p = FP(n, w, 0); if (Math.abs(n) < 30.2 && Math.abs(w) > 31.4) { rnd(); continue; } people.push([p[0], FIELD, p[2], side(s) + (rnd() - 0.5) * 0.5, 0, 0, -1, 1.1, [0.03, 0.03, 0.032]]); }
    for (const e of [-60, 60]) { for (const x of [e, e - Math.sign(e) * 10]) put('pylon', x + (x === e ? Math.sign(e) * 0.06 : 0), 26.73 * s, F); put('pylon', e + Math.sign(e) * 1, 6.67 * s, F); } // corners, goal lines and the hash marks behind the end lines
  }

  // ---- tunnel: from the field to the north gate, ramping up to grade
  const wallM = new Mesh3(), lamp = new Mesh3(), yMouth = cy + B.r(Math.PI / 2, HOOD + 0.05), HT = 3.85, CP = (x, y, h) => [x, h, -y];
  {
    const ys = [cy + B.wall(Math.PI / 2)]; for (let y = yMouth; y < yEnd - 1.5; y += 3) ys.push(y); ys.push(yEnd); const lit = (y) => 0.55 + 0.45 * Math.exp(-Math.min(y - ys[0], yEnd - y) / 7);
    for (let i = 0; i + 1 < ys.length; i++) {
      const a = ys[i], c = ys[i + 1], fa = ramp(a), fc2 = ramp(c), open = i === 0, ca = open ? null : i === 1 ? HOOD : fa + HT, cc = fc2 + HT, k0 = lit(a), k1 = lit(c);
      for (const s of [-1, 1]) { const X = (y) => axis(y) + s * TUN.half, h = [-s, 0, 0], band = (l0, l1, col) => wallM.quad(CP(X(a), a, fa + l0), CP(X(c), c, fc2 + l0), CP(X(c), c, fc2 + l1), CP(X(a), a, fa + l1), h, [col.map((v) => v * k0), col.map((v) => v * k1), col.map((v) => v * k1), col.map((v) => v * k0)]);
        if (open) continue; band(0, 1.25, [0.045, 0.065, 0.13]); band(1.25, 1.33, [0.5, 0.36, 0.1]); wallM.quad(CP(X(a), a, fa + 1.33), CP(X(c), c, fc2 + 1.33), CP(X(c), c, cc), CP(X(a), a, ca), h, [[k0, k0, k0], [k1, k1, k1], [k1 * 0.8, k1 * 0.8, k1 * 0.8], [k0 * 0.8, k0 * 0.8, k0 * 0.8]].map((v) => v.map((q) => q * 0.62))); }
      wallM.quad(CP(axis(a) - TUN.half, a, fa + 0.015), CP(axis(a) + TUN.half, a, fa + 0.015), CP(axis(c) + TUN.half, c, fc2 + 0.015), CP(axis(c) - TUN.half, c, fc2 + 0.015), up, open ? 0.42 : [[k0, k0, k0], [k0, k0, k0], [k1, k1, k1], [k1, k1, k1]].map((v) => v.map((q) => q * 0.36)));
      if (!open) { wallM.quad(CP(axis(a) - TUN.half, a, ca), CP(axis(a) + TUN.half, a, ca), CP(axis(c) + TUN.half, c, cc), CP(axis(c) - TUN.half, c, cc), [0, -1, 0], 0.38); if (i % 2 && i > 1) for (const s of [-1, 1]) lamp.box(CP(axis(a) + s * 1.5, a + 1, fa + HT - 0.14), 0.16, 0.08, 1.5); for (const s of [-1, 1]) if (i > 1) for (const [o, q, w] of [[2.55, 0.42, 0.14], [2.3, 0.3, 0.07], [2.18, 0.3, 0.07]]) wallM.beam(CP(axis(a) + s * o, a, fa + HT - q), CP(axis(c) + s * o, c, cc - q), w, 0.3); }
    }
    // cheeks of the open cut through the lowest rows, the slab edge, and the portal onto the concourse
    const rs = B.rows.filter((R) => R.h < HOOD + 0.1 && !R.tier); const cheek = new Mesh3();
    for (const s of [-1, 1]) { const X = TUN.x + s * TUN.half, wy = cy + B.wall(Math.PI / 2), H = [-s, 0, 0], y0 = cy + B.r(Math.PI / 2, st.H0); let py = wy, ph = st.H0;
      const seg = (a, c, h, g = h) => { cheek.quad(CP(X, a, FIELD), CP(X, c, FIELD), CP(X, c, h + 0.75), CP(X, a, g + 0.75), H, [0.62, 0.62, 0.62]); cheek.quad(CP(X + s * 0.22, a, g), CP(X + s * 0.22, c, g), CP(X + s * 0.22, c, h + 0.75), CP(X + s * 0.22, a, g + 0.75), [s, 0, 0], 0.8); cheek.quad(CP(X, a, g + 0.75), CP(X, c, h + 0.75), CP(X + s * 0.22, c, h + 0.75), CP(X + s * 0.22, a, g + 0.75), up, 1); };
      seg(py, y0, ph); for (const R of rs) { const a = cy + B.r(Math.PI / 2, R.h), c = cy + B.r(Math.PI / 2, R.h1); seg(a, c, R.h1, R.h); } }
    const hT = rs[rs.length - 1].h1 + 0.95; cheek.quad(CP(TUN.x - 3.1, yMouth, HOOD), CP(TUN.x + 3.1, yMouth, HOOD), CP(TUN.x + 3.1, yMouth, hT), CP(TUN.x - 3.1, yMouth, hT), [0, 0, 1], 0.95); cheek.quad(CP(TUN.x - 3.1, yMouth, hT), CP(TUN.x + 3.1, yMouth, hT), CP(TUN.x + 3.1, yMouth + 0.2, hT), CP(TUN.x - 3.1, yMouth + 0.2, hT), up, 1);
    addM(cheek, concM);
    const gx = axis(yEnd), f = ramp(yEnd), top = 12.6, PQ = (x0, x1, h0, h1) => { wallM.quad(CP(x0, yEnd, h0), CP(x1, yEnd, h0), CP(x1, yEnd, h1), CP(x0, yEnd, h1), [0, 0, -1], 0.42); }; for (const s of [-1, 1]) PQ(gx + s * TUN.half, gx + s * (TUN.half + 0.12), f - 0.3, top); PQ(gx - TUN.half, gx + TUN.half, f + HT, top);
    addM(wallM, M(paintedBlock(lite))); addM(lamp, glow(0xfff0d8, 5), false);
  }

  // ---- concourse under the stands, the ways from it to the rows, and everything one can stand on
  const hall = buildHall(B, O, { gate, axis, ramp, yEnd, yMouth, lite, doors: OW.doors });
  const hallM = M(paintedBlock(true)), lampM = glowVc(5, 4.0, 2.6, 0.4), words = hall.signs(), signM = M(new THREE.MeshStandardMaterial({ map: words, emissive: 0xffffff, emissiveMap: words, emissiveIntensity: 0.35, roughness: 0.6, transparent: true, depthWrite: false }));
  addM(hall.m, hallM, false); addM(hall.lamp, lampM, false); addM(hall.stall, darkM, false); addM(hall.sign, signM, false);
  const fitted = hall.near.map((q, i) => { const g = new THREE.Group(), a = (i + 0.5) / hall.near.length * TAU; for (const [k, mt] of [['skin', hallM], ['plain', darkM], ['sign', signM], ['lamp', lampM]]) { const o = q[k].mesh(mt, false); if (o) g.add(o); } g.visible = false; grp.add(g); return { g, x: cx + Math.cos(a) * 95, y: cy + Math.sin(a) * 95 }; }); // stalls, pipes and signs, by the arc
  for (const h of [hall.stands, hall.under]) ctx.engine?.addGround({ x0: cx - 135, x1: cx + 135, y0: cy - 135, y1: cy + 135, h });
  // a few empty places beside the aisles near the north gate: E sits down
  const taken = new Set(); if (ctx.engine) for (const a of B.lowA) { if (!B.reaches(a, 12)) continue; for (const k of [8, 12, 16]) { const near = st.seats.filter((q) => q[5] === 0 && q[6] === k && Math.abs(wrapA(q[4] - a + Math.PI) - Math.PI) * Math.hypot(q[0] - cx, q[2] + cy) < 1.7).sort((p, q) => Math.abs(p[4] - a) - Math.abs(q[4] - a)).slice(0, 2); if (near.length < 2) continue; for (const q of near) taken.add(q); const [q] = near, R = B.r(a, B.rows[k].h) + 0.2; ctx.engine.addUse({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, r: 0.9, label: 'Take a seat', act: (player) => ctx.engine.sit(q[0], -q[2], Math.atan2(-Math.cos(q[4]), Math.sin(q[4])), player) }); } }

  if (ctx.engine) { for (const f of OW.floors) ctx.engine.addGround(f); for (const [x, y, h] of OW.locked) ctx.engine.addUse({ x, y, r: 1.4, label: 'Locked', when: () => ctx.engine.me.zs > h - 0.6, act() {} }); }

  // ---- premium levels over both sides, the videoboard on O'Neill Hall
  const led = [], PR = buildPremium({ lite, rim: (y, sg) => { const t = Math.atan2(y - cy, sg > 0 ? -88 : 88); return cx + Math.cos(t) * B.rim(t)[0]; } }), flatM = (c, x = {}) => M(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, vertexColors: true, side: THREE.DoubleSide, ...x }));
  const paleM = precast(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), CAST({ color: [0.62, 0.575, 0.485], grade: -20, panel: [9.3, 40], tops: [41.15, 35.5, 30.2, 25.4], amount: 0.3, key: 'pp1' })); addM(PR.pale, M(lite ? paleM : patch(paleM, 'ppShade', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
    { vec3 e = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.02)); float L = dot(e, vec3(0.30, 0.59, 0.11)); reflectedLight.indirectDiffuse = mix(e, L * vec3(1.10, 1.0, 0.86), 0.7) * diffuseColor.rgb * 1.55; }`); }))); addM(PR.soffit, flatM(0xb0a998), false); addM(PR.roof, flatM(0xc6c4bc, { roughness: 0.55 })); addM(PR.bench, benchM, false); addM(PR.metal, steel, false);
  addM(PR.glass, M(wideGlass()), false); addM(PR.teal, flatM(0x5f9c94, { transparent: true, opacity: 0.38, roughness: 0.12, depthWrite: false }), false);
  const plate = (w, h, x, y, hh, ry, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, hh, -y); o.rotation.y = ry; grp.add(o); led.push(o); return o; };
  const frame = new Mesh3(); frame.box([440.4, 26.2, 636.6], 39.4, 17.4, 1.7); frame.box([440.4, 26, 635.6], 30.3, 0.35, 0.5, 0, 0.5); addM(frame, M(new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.55, metalness: 0.3, vertexColors: true })));
  const clock = countdown(), clockM = M(new THREE.MeshStandardMaterial({ color: 0x020202, emissive: 0xffffff, emissiveMap: clock.t, emissiveIntensity: 1.8, roughness: 0.5, side: THREE.DoubleSide })), { t: scr, ready: scrReady } = screenTex(lite ? 0.5 : 1); plate(4.6, 1.44, 440.4 - 11.0, -635.66, 27.83, Math.PI, clockM); if (stage) await scrReady; plate(29.1, 16.5, 440.4, -635.7, 35, Math.PI, M(new THREE.MeshStandardMaterial({ color: 0x020202, emissive: 0xffffff, emissiveMap: scr, emissiveIntensity: 1.7, roughness: 0.5 }))); // facing north
  { const c = document.createElement('canvas'); const z = lite ? 0.5 : 1; c.width = 4096 * z; c.height = 40 * z; const g = c.getContext('2d'); g.scale(z, z); g.fillStyle = '#06080c'; g.fillRect(0, 0, 4096, 40); g.textBaseline = 'middle'; g.font = 'bold 35px "Liberation Sans", Arial, sans-serif'; // plain score line, twice along the slab
    for (const o of [0, 1024, 2048, 3072]) for (const [t, x, col] of [['WELCOME', 40, '#ffb43c'], ['HOME', 300, '#f2f0e8'], ['0', 420, '#ffb43c'], ['GUEST', 480, '#f2f0e8'], ['0', 610, '#ffb43c'], ['KICKOFF IN', 690, '#d8d5cc']]) { g.fillStyle = col; g.fillText(t, o + x, 21); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m3 = new Mesh3(); for (const { a, b, h, n } of PR.led) { const u = n > 0 ? [0, 1] : [1, 0], L = [a[0], a[1], a[2]], R = [b[0], b[1], b[2]]; m3.quad(L, R, [R[0], R[1] + h, R[2]], [L[0], L[1] + h, L[2]], [n, 0, 0], 1, [u[0], 0, u[1], 0, u[1], 1, u[0], 1]); for (let k = 0; k < 4; k++) { const f = (k + 0.955) / 4, q = n > 0 ? f : 1 - f; plate(3.3, 1.03, L[0] + (R[0] - L[0]) * q + n * 0.02, -(L[2] + (R[2] - L[2]) * q), L[1] + h / 2, n * Math.PI / 2, clockM); } }
    addM(m3, M(new THREE.MeshStandardMaterial({ color: 0x020202, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.8, roughness: 0.5, side: THREE.DoubleSide })), false); }
  { const box = new Mesh3(), on = new Mesh3(), off = new Mesh3(), S = lite ? 6 : 10; for (const { p, n, on: lit } of PR.lamps) { const D = [n * 0.86, -0.5, 0], e = [0, 0, 1], f = [0.5 * n, 0.86, 0], at = (r, a, d) => [0, 1, 2].map((i) => p[i] + D[i] * d + (e[i] * Math.cos(a) + f[i] * Math.sin(a)) * r); for (let i = 0; i < S; i++) { const a = i / S * TAU, b = (i + 1) / S * TAU, m = (a + b) / 2, h = [0, 1, 2].map((k) => e[k] * Math.cos(m) + f[k] * Math.sin(m)); box.quad(at(0.12, a, -0.3), at(0.12, b, -0.3), at(0.33, b, 0.16), at(0.33, a, 0.16), h, 1); (lit ? on : off).quad(at(0.001, a, 0.12), at(0.29, a, 0.12), at(0.29, b, 0.12), at(0.001, b, 0.12), D, 1); } }
    addM(box, flatM(0x2b2e33, { roughness: 0.5, metalness: 0.4 }), false); addM(on, glow(0xf4f6ff, 9), false); addM(off, flatM(0xaab0b4, { roughness: 0.25 }), false); }
  // slim board on the north rim: the lidar shows a 14.5 m wide panel, top at 30.5 m
  { const f = new Mesh3(), w = new Mesh3(), y = -392.4, z = -y; f.box([439.1, 27.4, z + 0.12], 14.6, 3.1, 0.26); w.box([439.1, 27.36, z - 0.13], 14.7, 3.2, 0.24); for (let i = 0; i <= 48; i++) w.box([431.9 + i * 0.3, 27.42, z - 0.268], 0.05, 3.08, 0.04, 0, 0.94); for (const h of [27.36, 30.5]) w.box([439.1, h, z - 0.27], 14.76, 0.07, 0.1); // white sheet with ribs towards the square
    for (const x of [434.6, 443.6]) { w.box([x, TOP - 0.4, z - 0.46], 0.34, 30.1 - TOP, 0.3); for (const h of [27.7, 28.9, 29.9]) w.box([x, h, z - 0.3], 0.42, 0.12, 0.2); w.box([x, 23.8, z - 0.46], 0.6, 0.06, 0.6); } for (const x of [436.5, 441.7]) { w.beam([x, 27.4, z - 0.2], [x, 27.0, z - 0.75], 0.05); w.box([x, 26.9, z - 0.85], 0.4, 0.14, 0.22); }
    addM(f, steel); addM(w, M(new THREE.MeshStandardMaterial({ color: 0xd9dcdc, roughness: 0.5, metalness: 0.15, vertexColors: true }))); plate(14, 2.6, 439.1, y - 0.27, 28.95, 0, M(new THREE.MeshStandardMaterial({ color: 0x020202, emissive: 0xffffff, emissiveMap: clockTex('HOME 0         0 GUEST', lite ? 512 : 1024, lite ? 95 : 190), emissiveIntensity: 1.3, roughness: 0.5 }))); plate(3.6, 1.12, 439.1, y - 0.25, 28.95, 0, clockM); }
  // floodlight banks on the four corners of the rim, tops at 28.4 m as measured
  const lampF = new Skin(), rig = new Mesh3(), pod = new Skin();
  for (const [a0, a1] of [[37, 52.5], [127.7, 143.4], [219, 234], [308, 323]]) { const A = a0 * TAU / 360, Z = a1 * TAU / 360, n = 26, at = (t, d, h) => P(t, B.rim(t)[0] + d, h), hb = [25.7, 26.7, 27.7]; for (let i = 0; i <= 6; i++) { const t = A + (Z - A) * i / 6; rig.beam(at(t, 0.25, 23.6), at(t, 0.25, 28.4), 0.22); rig.beam(at(t, 0.9, 23.7), at(t, 0.25, 27.6), 0.14); }
    for (const h of [...hb, 28.35]) for (let i = 0; i < 6; i++) rig.beam(at(A + (Z - A) * i / 6, 0.2, h), at(A + (Z - A) * (i + 1) / 6, 0.2, h), 0.12);
    for (const h of hb) for (let i = 0; i < n; i++) { const t = A + (Z - A) * (i + 0.5) / n, p = at(t, 0.1, h + 0.42), k = 0.3, D = (d, y = 0) => [p[0] - Math.cos(t) * d, p[1] - d * k + y, p[2] + Math.sin(t) * d]; // round housings with a finned back, tipped towards the field
      if (lite) { wallTube(pod, D(-0.26), D(0.33), 0.16, 0.33, 4, 0.9); wallTube(lampF, D(0.325), D(0.335), 0.28, 0.28, 4); continue; }
      wallTube(pod, D(-0.02), D(0.3), 0.15, 0.31, lite ? 6 : 9, 0.9); wallTube(pod, D(-0.26), D(-0.02), 0.1, 0.13, lite ? 5 : 7, 0.6); if (!lite) wallTube(pod, D(-0.16), D(-0.12), 0.18, 0.18, 8, 0.75); wallTube(pod, D(0.3), D(0.33), 0.33, 0.33, lite ? 6 : 9, 1); wallTube(lampF, D(0.325), D(0.335), 0.28, 0.28, lite ? 6 : 9); rig.box([p[0], h, p[2]], 0.05, 0.42, 0.05, 0); } }
  addM(rig, steel); addM(pod, M(new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.42, metalness: 0.6, vertexColors: true, side: THREE.DoubleSide }))); addM(lampF, glow(0xf4f6ff, 7), false);
  const sites = [], eyeP = new THREE.Vector3();
  // ---- the outer wall in its materials. Brick: tan, orange and buff with dark ones between, pale thin joints
  const MIX = { tint: [[0.500, 0.335, 0.190, 0.36], [0.470, 0.355, 0.218, 0.33], [0.330, 0.240, 0.150, 0.17], [0.180, 0.124, 0.082, 0.06], [0.620, 0.500, 0.340, 0.08]], mortar: [0.300, 0.284, 0.250], jitter: 0.065, hue: 0.04, header: 0 }; // orange, tan, taupe, a few nearly black and a few cream ones side by side, by eye from the ground
  {
    const wall = (o, x = {}) => M(wallSkin(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...x }), { grade: 1.6, ...o })), bk = 1.6, uv = (m) => { m.u = m.u.map((v) => v / bk); return m; };
    const std = () => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), one = () => (lite ? std() : new THREE.MeshStandardMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide })), PRE = [0.565, 0.488, 0.372], g0 = 1.6;
    addM(OW.pre, M(precast(one(), CAST({ color: PRE, grade: g0, panel: [99, 1.22], tops: [14.52, 16.8, 11.8, 2.6], amount: 0.42, key: 'sp' })))); addM(OW.cope, M(precast(one(), CAST({ color: PRE, grade: g0, panel: [3.52, 40], tops: [14.5, 16.8, 16.9, 18.2], amount: 1, key: 'sk' }))));
    addM(uv(OW.brick), M(brickFinish(std(), { mix: MIX, scale: [bk, bk], grade: g0, tops: [13.5, 16.3, 17.6, 9.65], key: 'sb' }))); addM(OW.conc, M(concrete(std(), { color: [0.46, 0.435, 0.38], grade: -20, tops: [23.8, 14.45, 21.2], amount: 0.4, key: 'sc' }))); addM(OW.infill, M(precast(std(), CAST({ color: [0.37, 0.35, 0.315], grade: g0, panel: [0.4064, 0.2032], joint: 0.0045, mortar: [0.66, 0.02], tops: [6.0], amount: 0.6, key: 'si' }))));
    addM(OW.cloth, softLit(0.85, [0.8, 0.68, 0.5], 0.25, 0.5, 0.3), false);
    addM(OW.pole, M(new THREE.MeshStandardMaterial({ color: 0x465260, roughness: 0.55, metalness: 0, vertexColors: true, side: THREE.DoubleSide })));
    addM(OW.flags, M(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), 'flags', (sh) => { sh.uniforms.uTime = G.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += vec3(0.0, 0.05, 0.13) * sin(uv.x * 8.0 - uTime * 5.0 + position.x + uv.y) * uv.x;'); })));
    addM(OW.iron, M(new THREE.MeshStandardMaterial({ color: 0x0e0f10, roughness: 0.6, metalness: 0.2, vertexColors: true, side: THREE.DoubleSide }))); addM(OW.galv, M(new THREE.MeshStandardMaterial({ color: 0x9ba0a2, roughness: 0.42, metalness: 0.75, vertexColors: true })));
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { g.fillRect(i * 16, 0, 2, 128); g.fillRect(0, i * 16, 128, 2); } const net = new THREE.CanvasTexture(c); net.wrapS = net.wrapT = THREE.RepeatWrapping; net.anisotropy = 8;
    addM(OW.mesh, M(new THREE.MeshStandardMaterial({ color: 0x9ba0a2, roughness: 0.45, metalness: 0.7, alphaMap: net, transparent: true, depthWrite: false, side: THREE.DoubleSide })), false);
    addM(OW.gold, M(new THREE.MeshStandardMaterial({ color: 0xe3b24d, metalness: 0.7, roughness: 0.34, envMapIntensity: 1.5, vertexColors: true, side: THREE.DoubleSide })));
    addM(OW.lit, softLit(0.9, [0.62, 0.47, 0.30], 1, 0, 0.4), false); addM(OW.room, M(paintedBlock(true)), false); const glowM = glowVc(5, 3.7, 2.1, 0.5); addM(OW.lamp, glowM, false);
    // near and far fittings of every gate. Far bars are a picture whose smaller sizes hold their average, so that they do not flicker
    const ironM = M(new THREE.MeshStandardMaterial({ color: 0x0e0f10, roughness: 0.6, metalness: 0.2, vertexColors: true, side: THREE.DoubleSide })), galvM = M(new THREE.MeshStandardMaterial({ color: 0x9ba0a2, roughness: 0.42, metalness: 0.75, vertexColors: true, side: THREE.DoubleSide })), darkL = M(new THREE.MeshStandardMaterial({ color: 0x2a2521, metalness: 0.75, roughness: 0.42, vertexColors: true, side: THREE.DoubleSide }));
    const b = document.createElement('canvas'); b.width = 64; b.height = 128; const h = b.getContext('2d'); h.fillStyle = '#000'; h.fillRect(0, 0, 64, 128); h.fillStyle = '#fff'; h.fillRect(27, 0, 10, 128); h.fillRect(0, 0, 64, 3); h.fillRect(0, 125, 64, 3); const bt = new THREE.CanvasTexture(b); bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.anisotropy = 16; const barsM = M(new THREE.MeshStandardMaterial({ color: 0x0e0f10, roughness: 0.6, metalness: 0.2, alphaMap: bt, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    addM(OW.dark, darkL); const mat = { iron: ironM, galv: galvM, lamp: glowM, bars: barsM };
    for (const S of OW.sites) { const G = {}; for (const lod of ['near', 'far']) { G[lod] = new THREE.Group(); for (const k in S[lod]) if (mat[k]) { const o = S[lod][k].mesh(mat[k], k !== 'lamp' && k !== 'bars'); if (o) G[lod].add(o); } grp.add(G[lod]); G[lod].visible = lod === 'far'; } if (!lite && !S.box.isEmpty()) sites.push({ ...G, box: S.box }); else { G.near.visible = false; G.far.visible = true; } }
  }
  const plaza = buildPlaza({ lite }); { const w = (o) => wallSkin(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), o), laid = (o) => concrete(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { ...o, color: o.color.map((v) => v * 1.24), grade: -20, tops: [99, 99, 99], amount: 0, key: 'sc' }), paver = (mix) => brickFinish(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { mix: { ...mix, tint: mix.tint.map(([a, b, c, w]) => [a * 1.24, b * 1.24, c * 1.24, w]) }, scale: [1.6, 1.6], grade: -20, tops: [99, 99, 99, 99], amount: 0, key: 'sb' }), mm = { brick: lite ? brickFinish(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { mix: MIX, scale: [1.6, 1.6], grade: 1.6, tops: [99, 99, 99, 99], key: 'sb' }) : w({ kind: 'brick', mix: MIX, scale: [1.6, 1.6], key: 'pb' }), cap: precast(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), CAST({ color: [0.45, 0.42, 0.36], panel: [1.9, 40], tops: [2.7, 2.3], amount: 0.9, key: 'pc' })), conc: lite ? laid({ color: [0.49, 0.445, 0.365] }) : plain(w({ kind: 'conc', color: [0.49, 0.445, 0.365], weather: false, key: 'pk' })), pave: (lite ? paver : (mix) => w({ kind: 'brick', mix, scale: [1.6, 1.6], weather: false, key: 'pp' }))({ tint: [[0.085, 0.066, 0.056, 0.6], [0.12, 0.09, 0.072, 0.4]], mortar: [0.2, 0.18, 0.155], jitter: 0.1, hue: 0.04, header: 0 }), field: (lite ? paver : (mix) => w({ kind: 'brick', mix, scale: [1.6, 1.6], weather: false, key: 'pf' }))({ tint: [[0.33, 0.2, 0.14, 0.4], [0.40, 0.27, 0.19, 0.35], [0.27, 0.17, 0.125, 0.25]], mortar: [0.34, 0.31, 0.26], jitter: 0.09, hue: 0.05, header: 0 }), pale: lite ? laid({ color: [0.47, 0.45, 0.40] }) : plain(w({ kind: 'conc', color: [0.47, 0.45, 0.40], weather: false, key: 'pl' })) }; for (const k in mm) M(mm[k]); grp.add(SURF.mesh(plaza.group(mm, M))); for (const c of plaza.colliders) ctx.colliders.push(c); }
  const tents = gateTents((x, y) => SURF.h(x, y), { lite }), tentsG = tents.group(M); grp.add(tentsG); ctx.colliders.push(...tents.colliders); // before the corner gates
  addM(st.brick, brickM); addM(st.stone, stoneM);
  // section numbers over the vomitories
  if (!lite) { const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#0c1c3c'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#e9e6da'; g.font = 'bold 74px "Liberation Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const m3 = new Mesh3(); let i = 0, lo = 0, hi = 0;
    for (const v of B.vom.slice().sort((a, q) => a.t - q.t)) { const n = v.l === 2 ? 101 + hi++ : 1 + lo++, u = i % 8, w = i >> 3; i++; g.fillText(String(n), u * 128 + 64, w * 100 + 54); const { p, yaw } = v.sign, x = [Math.cos(yaw), -Math.sin(yaw)], q = (s, y) => [p[0] + x[0] * s, p[1] + y, p[2] + x[1] * s]; m3.quad(q(-0.36, -0.28), q(0.36, -0.28), q(0.36, 0.28), q(-0.36, 0.28), [Math.sin(yaw), 0, Math.cos(yaw)], 1, [u / 8, 1 - (w * 100 + 100) / 1024, (u + 1) / 8, 1 - (w * 100 + 100) / 1024, (u + 1) / 8, 1 - w * 100 / 1024, u / 8, 1 - w * 100 / 1024]); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; addM(m3, M(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide })), false); }
  if (lite) grp.traverse((o) => { const m = o.isMesh && o.material; if (!m?.isMeshStandardMaterial) return; if (m.emissiveMap && !m.map) m.side = THREE.DoubleSide; if (m.userData.patches || m.map || m.emissiveMap || m.alphaMap || m.normalMap || !o.geometry.attributes.color) return; m.side = THREE.DoubleSide; m.vertexColors = true; }); // plain paints share one program
  scene.add(grp);

  // ---- crowd
  SURF.add((x, y) => (Math.hypot(x - cx, y - cy) < B.wall(wrapA(Math.atan2(y - cy, x - cx))) ? FIELD : null)); // the turf, as drawn
  const teams = await makeTeams(ctx, { FP, FIELD, un, uw, lite, quality }).catch((e) => { console.warn('stadium teams', e); return null; });
  if (teams) for (const { p, yaw } of teams.rigs) things.push({ t: 'camera', p, yaw: yaw + Math.PI });
  { const L = yEnd - 1.2 - yMouth - 0.6, n = Math.floor(L / 3); for (let i = 0; i < n; i++) { const y = yMouth + 0.6 + (i + 0.5) * L / n, l = L / n / 3; for (const s of [-1, 1]) things.push({ t: 'handrail', p: [axis(y) + s * TUN.half, ramp(y) + 0.015, -y], yaw: s < 0 ? 0 : Math.PI, pitch: Math.atan2(ramp(y + 1) - ramp(y), 1) * (s < 0 ? 1 : -1), sz: l }); } }
  const fit = await makeFittings([...things, ...PR.boxes], { lite, quality }).catch((e) => { console.warn('stadium fittings', e); return null; }); if (fit) { grp.add(fit.mesh); mats.push(fit.mesh.material); }
  const crowd = await makeCrowd(ctx, [...st.seats.filter((q) => !taken.has(q) && !(q[5] === 1 && inLoge(q[0], -q[2]))), ...PR.people.map((q) => { q[4] = wrapA(Math.atan2(-q[2] - cy, q[0] - cx)); q[5] = 2; return q; }), ...people, ...[...hall.people, ...OW.people].map((p, i) => [...p, 1.1, [[0.012, 0.026, 0.07], [0.4, 0.4, 0.39], [0.02, 0.07, 0.035], [0.3, 0.2, 0.06], [0.05, 0.05, 0.055]][i % 5]])], { lite, quality, vom: B.vom, keep: lite ? 0.62 : quality === 'low' ? 0.8 : 1 }).catch((e) => { console.warn('stadium crowd', e); return null; });

  ctx.gates = hall.route.gates; // open gates [name, x, y, outward x, y]: people queue there, see src/crowd/campus.js
  // ---- walking: keep the player between the tunnel walls and inside the field wall
  const segs = [...OW.segs];
  for (const s of [-1, 1]) { for (const [ya, yb] of [[yEnd, cy + 104], [yMouth, cy + B.wall(Math.PI / 2) - 0.1]]) for (let y = ya; y > yb; y -= 4) { const z = Math.max(yb, y - 4); // under the rows and the cross aisle the ground sheets do this, see hall.js
    segs.push([[axis(y) + s * TUN.half, y], [axis(z) + s * TUN.half, z]]); } }
  for (const [a, c] of runs([[Math.PI / 2, TUN.half / 65]])) { const s = steps(a, c, 90); for (let i = 0; i + 1 < s.length; i++) { const p = P(s[i], B.wall(s[i]), 0), q = P(s[i + 1], B.wall(s[i + 1]), 0); segs.push([[p[0], -p[2]], [q[0], -q[2]]]); } }
  segs.push(...hall.segs);
  ctx.colliders.push({ o: [[527.2, -581.2], [528.4, -580.4], [529.2, -581.6], [528.0, -582.4]] }); // foot of the pier south-east, outside the surveyed outline: somebody stood in it
  const boxC = (n, w, hn, hw) => { const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => { const p = FP(n + i * hn, w + j * hw, 0); return [p[0], -p[2]]; }); ctx.colliders.push({ o: c }); };
  for (const s of [1, -1]) { for (const n of [-17, -6, 5, 16]) boxC(n, 32.7 * s, 5.1, 0.3); for (const n of [-24, 24]) boxC(n, 33 * s, 1.4, 0.45); for (const n of [-28.6, 28.8]) boxC(n, 32.65 * s, 0.78, 0.4); boxC(62.2 * s, 0, 0.27, 0.27); }
  const shell = ctx.world?.colliders?.find((c) => c.n === 'Notre Dame Stadium'); if (shell) shell.segs = segs; else ctx.colliders.push({ segs });
  ctx.rooms.push({ inside: (x, y) => y < y1 - 1 && y > yMouth + 2 && Math.abs(x - axis(y)) < TUN.half + 0.3, floorY: (x, y) => TER.h(x, y), exposure: 0.62 });
  const me = ctx.engine?.me, indoors = (x, y) => me != null && hall.inHall(x, y) && (Math.abs(me.zs - HALL) < 0.9 || OW.floors.some((f) => f.h(x, y) != null)); ctx.rooms.push({ inside: indoors, floorY: () => HALL, exposure: 0.72 });
  ctx.areas.push({ name: 'Notre Dame Stadium · Tunnel', inside: (x, y) => inTun(x, y) && y > yMouth }, { name: 'Notre Dame Stadium · Concourse', inside: indoors }, { name: 'Notre Dame Stadium · Field', inside: (x, y) => Math.hypot(x - cx, y - cy) < B.wall(wrapA(Math.atan2(y - cy, x - cx))) });

  if (stage) for (const root of [grp, crowd?.group, teams?.group]) root?.traverse((q) => { if (q.isMesh && q.material.isMeshStandardMaterial) installMaterial(q.material, null); });
  return { update(dt, cam) { tentsG.userData.near.visible = Math.hypot(cam.x - cx, -cam.z - cy) < 260 && cam.y < 60; tentsG.userData.pick(cam); crowd?.update(dt, cam); if (crowd?.group.visible) clock.tick(G.time.value); teams?.update(cam); if (teams && RULES.sight && outside(cam.x, cam.y, cam.z) && Math.abs(cam.x - TUN.x) > 40) teams.group.visible = false; /* down the tunnel one sees the field */ fit?.update(cam); { const near = cam.y < 14; for (const f of fitted) f.g.visible = near && Math.hypot(cam.x - f.x, -cam.z - f.y) < (f.g.visible ? 50 : 46); } eyeP.set(cam.x, cam.y, cam.z); for (const S of sites) { const d = S.box.distanceToPoint(eyeP), n = d < (S.near.visible ? 9 : 7.5) * (lite ? 0.5 : 1); if (n !== S.near.visible) { S.near.visible = n; S.far.visible = !n; } } const x = cam.x - cx, y = -cam.z - cy, d = O.outer(Math.atan2(y, x)) - Math.hypot(x, y), near = Math.min(1, Math.max(0, 1 + (d + 4) / 36)), dim = 0.2 + 0.28 * near; EYE.value = cam.y > 13 ? 0.12 : dim + (1 - dim) * Math.min(1, Math.max(0, d / 7)); /* whoever stands before a gate sees into it */ }, stats: { people: crowd?.count, onField: teams?.count, gate, rows: B.rows.length, vomitories: B.vom.length, route: hall.route } };
}
