// The three student-centre blocks that stand against the stadium: Duncan (west), Corbett (east), O'Neill (south).
// Stepped tiers with precast copings, brick piers, corbelled bands, tall arched windows, grilles, stone bay windows: parts in crossroads/kit.js, placed by crossroads/table.js.
import { OPENINGS } from '../signature/openings.js';
import { behind } from './doors/cutout.js';
import * as THREE from 'three';
import { limestone, installMaterial, patch } from '../materials.js';
import { baseOf } from '../terrain.js';
import { wallSkin, rainStains } from './walls.js';
import { BRICK_GLSL, GLASS_GLSL, ROOM_GLSL, glassUniforms } from '../masonry.js';
import { roofMetals, roofPatch } from './roofs.js';
import { Parts, Front, lid } from './crossroads/kit.js';
import { TABLE, IDS, frame, parts as pieces, settle } from './crossroads/table.js';
import { letters } from './stadium/letters.js';
import { Skin } from './stadium/wall.js';

const NEAR = 85, TILE = 36;
const VARY = 'varying vec3 vXp; varying vec2 vXu;', VMAIN = '#include <fog_vertex>\n vXp = (modelMatrix * vec4(transformed, 1.0)).xyz; vXu = uv;';
const base = (sh, decl = '') => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VARY).replace('#include <fog_vertex>', VMAIN); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + VARY + decl); };

// glass with a room behind every storey and the metal frame of each light drawn on it
// the hall behind an entrance: a warm wall 8 m back with panelling to 1.15 m, a pale floor, rows of lamps in the ceiling. h: height over the foot of the pane
const LOBBY_GLSL = `
  vec3 lobbyLook(vec3 p, vec3 v, vec3 n, float h, float px) { vec3 T = normalize(vec3(n.z, 0.0, -n.x)); float x = dot(p, T), y = h, dz = max(-dot(v, n), 0.05), dx = dot(v, T), tz = 8.0 / dz, ty = v.y > 0.0 ? (3.3 - y) / max(v.y, 1e-3) : y / max(-v.y, 1e-3), t = min(tz, ty); vec2 q = vec2(x + dx * t, dz * t); float a = 0.5 + 0.5 * exp(-q.y * 0.12);
    if (tz < ty) { float k = y + v.y * t, m = abs(fract(q.x / 1.6) - 0.5) * 1.6; vec3 c = k < 1.15 ? vec3(0.17, 0.085, 0.04) : vec3(0.52, 0.42, 0.29); c *= 1.0 - 0.35 * smoothstep(0.72, 0.78, m); return c * (0.45 + 0.25 * k / 3.3); }
    if (v.y > 0.0) { vec2 g = abs(fract(vec2(q.x / 1.8, q.y / 2.0)) - 0.5); return vec3(0.40, 0.35, 0.27) * a + vec3(2.2, 1.75, 1.15) * (1.0 - smoothstep(0.10, 0.13, length(g))); }
    vec2 g = abs(fract(q / 0.8) - 0.5); return vec3(0.32, 0.27, 0.20) * a * (1.0 - 0.25 * smoothstep(0.47, 0.49, max(g.x, g.y))); }`;
function glassMaterial() {
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, envMapIntensity: 0.6 }), 'xrGlass', (sh) => {
    glassUniforms(sh); sh.uniforms.uCell = { value: new THREE.Vector3(4.3, 4.1, 7) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPane; varying vec4 vPane; varying vec3 vXn; varying float vLit;' + VARY).replace('#include <fog_vertex>', VMAIN + ' vPane = vec4(aPane.xy, abs(aPane.z), aPane.w); vLit = step(aPane.z, 0.0); vXn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPane; varying vec3 vXn; varying float vLit; uniform vec3 uCell;' + VARY + GLASS_GLSL + ROOM_GLSL + LOBBY_GLSL)
      .replace('#include <map_fragment>', `vec3 gV = normalize(vXp - cameraPosition), gW = normalize(vXn), roomCol; vec4 cover; float px = max(fwidth(vPane.x), fwidth(vPane.y)), fine = 1.0 - smoothstep(0.03, 0.12, px), far = smoothstep(0.04, 0.35, px), sd = floor(abs(gW.x) > 0.5 ? 31.0 + gW.x * 7.0 : 57.0 + gW.z * 7.0);
        roomLook(vXu, gV, gW, sd, vec4(0.0, 0.05, 1.0, 0.95), fine, roomCol, cover); vec2 pid = vXu * uCell.xy - vPane.xy; float p1 = mN(pid * vec2(3.1, 1.7) + sd), p2 = mN(pid * vec2(2.3, 2.9) + sd + 40.0), p3 = mN(pid * vec2(0.23, 0.31) + sd + 80.0);   // dice of this pane, and of its part of the house
        cover *= vec4(vec3(0.55), 0.75); roomCol *= 0.45 + 1.3 * p2; if (p1 > 0.70) { float drop = 0.12 + 2.0 * (p1 - 0.70), b = smoothstep(-0.02, 0.02, vPane.y / min(vPane.w, 9.0) - 1.0 + drop) * 0.92; vec3 cl = mix(vec3(0.215, 0.205, 0.180), vec3(0.150, 0.146, 0.138), p2); cover = mix(cover, vec4(cl, 1.0), b); }   // its own blind
        roomCol = mix(roomCol, vec3(0.045) * (0.4 + 1.4 * p2), far); cover = mix(cover, vec4(0.18, 0.175, 0.16, 0.3), far);
        if (vLit > 0.5) roomCol = lobbyLook(vXp, gV, gW, vPane.y + (vPane.w < 1.2 ? 2.45 : 0.0), px), cover = vec4(0.0);
        float arch = step(50.0, vPane.w); vec2 e2 = min(vPane.xy, vPane.zw - vPane.xy); float e = arch > 0.5 ? min(e2.x, vPane.y) : min(e2.x, e2.y), rail = vPane.w > 2.2 ? abs(mod(vPane.y - 0.95, 1.55)) : 9.0; if (vPane.w > 50.0) rail = 9.0;
        float t = min(e - 0.045, rail - 0.03), fr = clamp(0.5 - t / max(px, 1e-4), 0.0, 1.0) * min(1.0, 0.07 / max(px, 1e-4)); if (px < 0.05) fr = clamp(0.5 - t / max(px, 1e-4), 0.0, 1.0);
        diffuseColor.rgb = mix(cover.rgb * cover.a, vec3(0.045, 0.04, 0.036), fr);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.06, 0.5, fr);')
      .replace('#include <normal_fragment_maps>', 'vec2 pn = floor(vPane.zw * 7.0 + vXu * 0.5); vec3 paneN = paneNormal(vXp, gW, vec2(mH(pn), mH(pn + 5.3)) * 1.4 - 0.7 + (vec2(p1, p2) - 0.5) * mix(9.0, 2.5, far), 0.7); normal = normalize((viewMatrix * vec4(paneN, 0.0)).xyz);')
      // the coating greys the sky, no two panes alike
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n vec4 gl = glassLook(gV, paneN); gl.a = min(1.0, gl.a * 0.92 + 0.08); gl.rgb = mix(gl.rgb, vec3(dot(gl.rgb, vec3(0.30, 0.55, 0.15))) * vec3(1.02, 1.0, 0.93), 0.45) * mix(mix(0.55, 0.75, far), mix(1.15, 0.95, far), smoothstep(0.25, 0.75, p1 * 0.5 + p3 * 0.5)); totalEmissiveRadiance += (roomCol * (1.0 - cover.a) * (1.0 - gl.a) + gl.rgb * gl.a) * (1.0 - fr);');
  });
}
// Years of rain on the brick, to be read from 10 to 80 m: lots of brick laid course by course, soot below the coping, long streaks, storey-high patches of tone.
// vWlM.y holds the depth below the coping here (wallSkin takes its courses from world height)
const age = (mat) => patch(mat, 'xrAge', (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
    { vec3 e = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.02)); float L = dot(e, vec3(0.30, 0.59, 0.11)); reflectedLight.indirectDiffuse = mix(e, L * vec3(1.10, 1.0, 0.86), 0.7) * diffuseColor.rgb * 1.7; }`); // in the shade: light thrown back by pale paving, stands and roofs, so that buff brick stays buff
  sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    if (abs(vNbW.y) < 0.5) { float u = vWlM.x, d = max(vWlM.y, 0.0), y = vNbP.y, q = max(fwidth(u), 1e-4), qy = max(fwidth(y), 1e-4);
      float far = smoothstep(0.012, 0.05, q), r1 = floor(y / 0.2032), r2 = floor(y / 0.0677333), f1 = 1.0 - smoothstep(0.10, 0.30, max(q * 0.35, qy)), f2 = 1.0 - smoothstep(0.03, 0.10, max(q * 0.35, qy));
      float lot = 0.5 + (mH(mod(vec2(floor(u / 0.61 + 0.5 * mod(r1, 2.0) + 0.37 * mH(vec2(r1, 5.0))), r1), 997.0)) - 0.5) * 0.55 * f1 + (mH(mod(vec2(floor(u / 0.4267 + 0.5 * mod(r2, 2.0)), r2), 997.0)) - 0.5) * 0.65 * f2;   // runs of darker and paler brick, course by course: what is left of the blend once single bricks run together
      vec3 k = mix(vec3(0.80, 0.76, 0.70), vec3(1.17, 1.16, 1.14), clamp(lot, 0.0, 1.0)); diffuseColor.rgb *= mix(vec3(1.0), k, 0.25 + 0.65 * far);
      float st = mF(vec2(u * 1.9, d * 0.10), q * 1.9) * 0.5 + mF(vec2(u * 6.3, d * 0.22), q * 6.3) * 0.32 + mF(vec2(u * 19.0, d * 0.5), q * 19.0) * 0.18, b1 = mN(vec2(u * 0.16, y * 0.23)), b2 = mN(vec2(u * 0.55, y * 0.8) + 9.0), big = b1 * 0.6 + b2 * 0.4;
      float len = 1.2 + 8.0 * mN(vec2(u * 1.1, 4.0)), run = smoothstep(0.46, 0.72, st) * exp(-d / len);
      diffuseColor.rgb *= (1.0 - 0.34 * run) * (1.0 - 0.28 * exp(-d * 1.3) * (0.4 + 0.6 * st)) * (0.86 + 0.28 * smoothstep(0.15, 0.85, big));
      diffuseColor.rgb *= mix(vec3(1.03, 0.99, 0.94), vec3(0.98, 1.0, 1.03), smoothstep(0.3, 0.7, b2 * 0.6 + b1 * 0.4));                              // warmer here, greyer there
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.465, 0.40), 0.22 * smoothstep(0.60, 0.84, 1.0 - st) * smoothstep(0.50, 0.72, big)); }   // lime washed out of the joints
    else { float u = vWlM.x / 0.0677333, q = max(fwidth(u), 1e-4), n = floor(u), f = abs(fract(u) - 0.5), j = smoothstep(0.42 - q, 0.44 + q, f) * (1.0 - smoothstep(0.4, 1.0, q));   // under an arch or a lintel the courses of the wall, taken from height, would smear: bricks on edge, side by side
      vec3 k = mix(vec3(0.44, 0.29, 0.165), vec3(0.62, 0.445, 0.27), mix(mH(vec2(mod(n, 997.0), 3.0)), 0.5, smoothstep(0.3, 0.9, q))); diffuseColor.rgb = mix(k, vec3(0.50, 0.455, 0.38), j); }
  `);
});
// cast metal screens over the plant storeys: a lattice of rings and bars in front of the dark
const grilleMaterial = () => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.2 }), 'xrGrille', (sh) => {
  base(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `float px = max(fwidth(vXu.x), fwidth(vXu.y)), x = abs(vXu.x > 5.0 ? vXu.x - 10.85 : vXu.x - 0.575), w = px * 0.7 + 1e-4;   // a web of leaves: a stem, ribs either side of it, bars that climb from the stem and break outwards (by eye, tour.nd.edu, Duncan Student Center)
      float k = 0.62 * min(x, 0.33) - 0.35 * max(x - 0.33, 0.0), v = abs(fract((vXu.y + k) / 0.34) - 0.5) * 0.34, r = min(abs(x - 0.015), min(abs(x - 0.20), abs(x - 0.42)));
      float d = min(r - 0.017, 0.17 - v - 0.156); d = min(d, max(abs(x - 0.31) - 0.012, abs(fract((vXu.y + k) / 0.34) - 0.25) * 0.34 - 0.06)); float m = mix(1.0 - smoothstep(-w, w, d), 0.36, smoothstep(0.05, 0.14, px)); diffuseColor.rgb = mix(vec3(0.006), vec3(0.055, 0.044, 0.034), m);`);
});
// the dark slots between the corbels, seen from far; same rhythm as the bricks of kit.corbel()
const slotMaterial = () => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), 'xrSlots', (sh) => {
  base(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `float s = abs(fract(vXu.x) - 0.5), px = fwidth(vXu.x); float m = mix(1.0 - smoothstep(0.25 - px, 0.25 + px, s), 0.5, smoothstep(0.5, 1.2, px)); diffuseColor.rgb = mix(vec3(0.10, 0.075, 0.05), vec3(0.37, 0.27, 0.17), m) * (0.55 + 0.45 * smoothstep(1.0, 0.2, vXu.y));`);
});
// planted roof: sedum in drifts of green, rust and straw
const greenMaterial = () => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 'xrGreen', (sh) => {
  base(sh, BRICK_GLSL.slice(0, BRICK_GLSL.indexOf('#endif') + 6)); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `vec2 w = vXp.xz; float a = mN(w * 0.35), b = mN(w * 1.3 + 7.0), c = mN(w * 6.0 + 3.0), px = fwidth(w.x) + fwidth(w.y), f = mix(mN(w * 31.0), 0.5, smoothstep(0.02, 0.06, px));
      vec3 k = mix(vec3(0.075, 0.10, 0.032), vec3(0.15, 0.155, 0.05), b); k = mix(k, vec3(0.17, 0.095, 0.05), smoothstep(0.55, 0.8, a * 0.6 + c * 0.4) * 0.7); k = mix(k, vec3(0.24, 0.20, 0.11), smoothstep(0.62, 0.85, b * 0.5 + c * 0.5) * 0.5); diffuseColor.rgb = k * (0.55 + 0.9 * f);`);
});

function assemble(b, y0, ground, lite) {
  const T = TABLE[b.id], parts = new Parts(), tiles = new Map(); void ground;
  for (const { at, lids, fronts } of pieces(T, frame(b))) {
  for (const r of lids) lid(parts, at, [...r.slice(0, 4), y0 + r[4]], y0 + r[5], { kind: r[6], sides: r[7] });
  for (const [side, plane, a, e, z0, z1, o, bays] of fronts) {
    const h0 = y0 + z0, h1 = y0 + z1, f = new Front(parts, at, side, plane, a, e, h0, h1), n0 = parts.brick.count, P = f.P((f.t0 + f.t1) / 2, 0, 0), k = Math.floor(P[0] / TILE) + ',' + Math.floor(P[2] / TILE);
    if (!tiles.has(k)) tiles.set(k, { stone: new parts.near.constructor(true), brick: new parts.near.constructor() }); parts.near = tiles.get(k).stone; parts.nearBrick = tiles.get(k).brick; const n1 = parts.nearBrick.count;
    for (const [x, d] of bays) {
      const t = x * f.sg, up = (r) => r.map(([p, q, m = {}]) => [y0 + p, y0 + q, lift(m, y0)]);
      if (d.k === 'g') f.group(t, { ...d, rows: up(d.rows) }); else if (d.k === 'win') f.window(t, d.w, y0 + d.a, y0 + d.b, lift(d.o, y0)); else if (d.k === 'slot') f.slot(t, d.w, y0 + d.a, y0 + d.b);
      else if (d.k === 'bay') f.bayWindow(t, d.w, y0 + d.a, y0 + d.b, d.st.map((v) => v.map((q) => q + y0))); else if (d.k === 'ent') f.entrance(t, d.w, d.h, { ...d.o, ground: y0 + 0.16 }); else if (d.k === 'steel') f.steelDoor(t, d.w, y0 + 0.02, d.h, d.leaves); else if (d.k === 'orn') f.ornament(t, y0 + d.a, y0 + d.b); else if (d.k === 'lamp') f.lamp(t, y0 + d.h);
    }
    f.wall(parts.brick);
    if (o.corbel) f.corbel(f.t0, f.t1, h1 - 1.42);
    for (const h of o.belts || []) f.belt(f.t0, f.t1, y0 + h);
    if (o.plinth) { let t = f.t0; const top = y0 + 1.0; const gaps = (T.doors || []).filter(([x, y, nx, ny]) => ({ W: nx < -0.5, E: nx > 0.5, N: ny > 0.5, S: ny < -0.5 })[side] && Math.abs((nx ? x : y) - plane) < 0.2).map(([x, y, nx]) => (nx ? y : x) * f.sg).filter((t) => t > f.t0 && t < f.t1).map((t) => ({ a: t - 1.4, b: t + 1.4, h0 })); // the carved portals of extras/doors.js stand here
      for (const h of [...f.holes, ...gaps].filter((q) => q.h0 < top - 0.02).sort((p, q) => p.a - q.a)) { f.box(parts.stone, t, h.a - 0.55, h0, top, 0, 0.08, undefined, { bot: false, drop: 0.06 }); t = h.b + 0.55; } f.box(parts.stone, t, f.t1, h0, top, 0, 0.08, undefined, { bot: false, drop: 0.06 }); }
    for (const x of o.piers || []) f.pier(x * f.sg, o.pier.w, h0, h1, { out: o.pier.out, steps: (o.pier.steps || []).map((q) => y0 + q) });
    below(parts.brick, n0, h1); below(parts.nearBrick, n1, h1);
  }
  }
  void lite; return { parts, tiles };
}
// depth below the coping in place of the height, for age()
const below = (gb, from, top) => { for (let i = from; i < gb.count; i++) gb.uv.a[i * 2 + 1] = top - gb.pos.a[i * 3 + 1]; return gb.count; };
const lift = (m, y0) => ({ ...m, span: (m.span || []).map((v) => v.map((q) => q + y0)), trans: (m.trans || []).map((q) => q + y0) });
export { assemble };

let mats = null;
async function materials(ctx) {
  if (mats) return mats; await roofMetals(ctx); const M = (o = {}) => new THREE.MeshStandardMaterial({ color: 0xffffff, ...o });
  mats = { brick: age(wallSkin(M({ color: new THREE.Color(0.90, 0.78, 0.68) }), { kind: 'brick', mix: 'south', scale: [1, 1], key: 'xroads' })), stone: limestone(M({ vertexColors: true, roughness: 0.82 }), true), glass: glassMaterial(), grille: grilleMaterial(), slots: slotMaterial(), roof0: roofPatch(M(), 'flat', { tone: [1, 0.55, 0.008, 0.37] }), roof1: roofPatch(M(), 'flat', { tone: [2, 0.45, 0.008, 0.61] }), roof2: greenMaterial(), bronze: M({ color: 0x2a2521, metalness: 0.75, roughness: 0.42, vertexColors: true, side: THREE.DoubleSide }) };
  for (const m of Object.values(mats)) { m.shadowSide = THREE.DoubleSide; if (ctx.stage) installMaterial(m, null); } return mats; // on campus finalize() installs them with the shadow cascades; without it every cascade's sun would add up
}

export async function build(ctx) {
  const { scene, data, lite, stage, TER, quality } = ctx, m = await materials(ctx), near = [], rain = [], stats = { tris: 0, near: 0 }, group = new THREE.Group(); group.name = 'crossroads'; scene.add(group); settle(data);
  const put = (gb, mat, { cast = true, extra = null, uv = true } = {}) => { if (!gb.count) return null; const g = gb.build(); if (extra) extra(g); g.deleteAttribute(mat === m.stone ? 'uv' : 'color'); if (!uv) g.deleteAttribute('uv'); const o = new THREE.Mesh(g, mat); o.castShadow = cast; o.receiveShadow = true; group.add(o); return o; };
  for (const b of data.buildings) {
    if (!IDS.has(b.id)) continue; const { parts: p, tiles } = assemble(b, baseOf(b), TER, lite);
    put(p.brick, m.brick); put(p.stone, m.stone); put(p.glass, m.glass, { cast: false, extra: (g) => g.setAttribute('aPane', new THREE.Float32BufferAttribute(p.pane, 4)) }); put(p.grille, m.grille, { cast: false }); put(p.slots, m.slots, { cast: false, extra: (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i += 6) { const a = Math.min(u.getX(i), u.getX(i + 1)), L = Math.abs(u.getX(i + 1) - u.getX(i)), n = Math.round(L / 0.30), y = u.getY(i); for (let k = i; k < i + 6; k++) u.setXY(k, (u.getX(k) - a) / L * n, (u.getY(k) - y) / 0.62); } } });
    if (TABLE[b.id].words) { const y0 = baseOf(b), W = new Skin(); for (const [w, x, H, L = null, side = 'S', plane = -661.8, out = 0.2, foot = 4.51 + (0.86 - H) / 2] of TABLE[b.id].words) { const f = new Front(p, frame(b), side, plane, x - 5, x + 5, y0, y0 + 18); letters(W, w, (u, v, z) => f.P(x * f.sg + u, out + z, y0 + foot + v), { H, W: L, depth: 0.03, bevel: 0.006 }); } // bronze letters on the lintels
      stats.tris += W.i.length / 3; group.add(W.mesh(m.bronze, true)); }
    if (ctx.hangLate) for (const q of OPENINGS) if (q.late && q.id === b.id && q.parts) { // the leaves that open: a back to each, then to the module that hangs them
      const y = q.base + q.up, w = q.half; q.parts.forEach((l, i) => { behind(q, l, i ? 0 : -w, i ? w : 0, y, y + q.high); const g = l.glass, G = g.build.bind(g), f = new Float32Array(l.pane); g.build = () => { const k = G(); k.setAttribute('aPane', new THREE.Float32BufferAttribute(f, 4)); k.deleteAttribute('color'); return k; }; const s = l.trim, S = s.build.bind(s); s.build = () => { const k = S(); k.deleteAttribute('uv'); return k; }; }); ctx.hangLate(q, { trim: m.stone, glass: m.glass }); }
    p.roof.forEach((g, i) => put(g, m['roof' + i], { cast: true }));
    rain.push(...p.rain);
    for (const k of ['brick', 'stone', 'glass', 'grille', 'slots']) stats.tris += p[k].count / 3;
    if (!lite) for (const t of tiles.values()) for (const [g, mat] of [[t.stone, m.stone], [t.brick, m.brick]]) { const o = put(g, mat, { cast: false }); if (o) { o.visible = false; o.geometry.computeBoundingBox(); near.push(o); stats.near += g.count / 3; } }
  }
  if (!lite && quality !== 'low') { const me = rainStains(new Float32Array(rain), { near: 70, far: 150 }); group.add(me); stats.sills = rain.length / 6; }
  const D = quality === 'ultra' ? NEAR : quality === 'high' ? 60 : 40, last = new THREE.Vector3(1e9, 0, 0);
  void stage;
  return { stats, group, update(dt, cam) { if (last.distanceToSquared(cam) < 4) return; last.copy(cam); for (const o of near) o.visible = o.geometry.boundingBox.distanceToPoint(cam) < D; } };
}
