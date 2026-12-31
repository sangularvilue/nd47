// The Saturday crowd. Every seat is one person of the campus cast with their own clothes, hat, pose and rhythm.
//   near    the skinned bodies of src/avatars.js, moving, for those in view (up to 18 m); their feet are on the tread, their seat on the bench
//   beyond  one card each, photographed at load from the same bodies (fansheet.js), lit by the real sun through its normals; from afar the cards settle to calm mean colours
// Both read the same outfit table and the same border: everybody has their own place in a band and is either a body or a card there, never both and never half of one.
// Who gets up, sits down or changes what the arms do is moved joint by joint (rise.js); a card simply shows its next picture.
import { TURF_BOUNCE } from './field.js';
import * as THREE from 'three';
import { patch, G } from '../../materials.js';
import { makeWardrobe, ROWS, PAT, FAB, ACC } from '../clothing/outfits.js';
import { hatFor, SEAT } from '../../crowd/acts.js';
import { skinOf, HAIR } from '../../crowd/sheet.js'; import { specsOf, SPECS, eyeTable, EYES_VERT, EYES_FRAG } from '../../crowd/glasses.js'; import { faceOn, idOf, lookTable } from '../../crowd/looks.js';
import { makeRise, BONES, SLOTS } from './rise.js';
import { LENS } from '../../instances.js';
import { bakeFans, bakeFanShade, FAN_SHADE, fanCells, POSES, SPAN, MID, clipOf, stillOf } from './fansheet.js';

const LEVEL = { // bodies photographed, cell width in pixels, reach of the skinned bodies, how many of them by detail
  ultra: { bodies: 10, cell: 48, shade: 64, reach: 18, most: [4, 56, 400], lod: [2.6, 8] }, high: { bodies: 10, cell: 40, shade: 64, reach: 12, most: [0, 40, 210], lod: [0, 6] }, low: { bodies: 8, cell: 40, reach: 0 }, lite: { bodies: 4, cell: 32, reach: 0, small: true } };
const CAST = ['Female_Adult_01', 'Male_Adult_13', 'Female_Adult_12', 'Male_Adult_08', 'Male_Adult_06', 'Female_Adult_09', 'Male_Adult_03', 'Female_Adult_14', 'Male_Adult_20', 'Female_Adult_17', 'Male_Adult_10', 'Female_Adult_05', 'Male_Adult_12', 'Female_Adult_04']; // Male_Adult_04 stays away: seen from the row behind, which is how one sees the stands, the crossed hair cards on that head look like torn clay at any level of detail;
// what people wear to an October game, as on photographs from afar: mostly navy, dark, grey and denim, some green, a little gold and white
const TOPS = [[['#16223a', '#1a2740', '#131d31', '#1d2c4a'], 25], [['#1c1d20', '#26272b', '#2c2d30'], 8], [['#3c3e42', '#4a4c50', '#5e6164'], 9], [['#8a8c8d', '#a3a49e'], 8], [['#34455c', '#46586e', '#2a3850'], 10], [['#1f5c38', '#2b7a48', '#2a4c3a'], 12], [['#a8853a', '#b9954a', '#8c7446'], 5], [['#d2cfc6', '#dcd9d0'], 11], [['#5a4a38', '#6a5a44', '#54503c', '#4d5a44'], 7], [['#5a2733', '#5b3a2c'], 2], [['#5f7488', '#6d7f8e'], 3]];
const HATS = ['#16223a', '#1a2740', '#1d2c4a', '#16223a', '#1a2740', '#1c1d20', '#26272b', '#4a4c50', '#7c7e80', '#b9b6ad', '#21523a', '#21523a', '#8c7446', '#6a5a44'];
const SHADE_NOW = 8; // ?standshade= 8, 0 to 7 or -1
const TOT = TOPS.reduce((s, c) => s + c[1], 0), CX = 438, CZ = 509;

// The stands live. Every 23 seconds something happens in front of one part of the bowl: there some get up, one after another, a few throw up their arms, and clap as they
// sit down again; elsewhere small patches clap along and single people stand for a while. The same sum in the shader (cards) and in poseAt() (bodies).
// Poses: 0 sitting, 1 leaning forward, 2 with a phone, 3 with a drink, 4 clapping in the seat, 5 standing, 6 standing and clapping, 7 arms up
const LIVE = `
  float fanPose(vec3 b, float pose, float ph, float t) {
    float h = fract(ph * 7.31 + b.x * .37), q = fract(ph * 17.7 + b.z * .21), th = atan(b.z - ${CZ}., b.x - ${CX}.), n = floor(t / 23.), c = .5 - .5 * cos(th - n * 2.4);
    float s = (.22 + .4 * fract(n * .618)) * (1. - smoothstep(0., .3 + .5 * fract(n * .37), c)), w = t - n * 23. - 5. * c - 2.6 * h, r = fract(ph * 29.3 + n * .618), stay = 3. + 4. * q; bool up = pose > 4.5;
    if (r < s && w > 0. && w < stay) return r < .4 * s ? 7. : up ? 6. : 5.; if (r < s * 1.5 && w > stay * .8 && w < stay + 3. + 2. * h) return up ? 6. : 4.;
    float k = floor(t / 7. + h); if (q < .4 && sin(th * 11. + k * 2.3) * sin(b.y * .45 + k * 1.7) > .9) return up ? 6. : 4.;
    float g = fract(floor(t / 15. + ph * 9.) * .618 + ph * 13.7); if (up) return pose < 5.5 ? (g < .035 ? 7. : g < .11 ? 6. : pose) : pose; return g < .025 ? 5. : pose; }`;
const fr = (v) => v - Math.floor(v), ss = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
export function poseAt(p, t) {
  const h = fr(p.ph * 7.31 + p.x * 0.37), q = fr(p.ph * 17.7 + p.z * 0.21), th = Math.atan2(p.z - CZ, p.x - CX), n = Math.floor(t / 23), c = 0.5 - 0.5 * Math.cos(th - n * 2.4), s = (0.22 + 0.4 * fr(n * 0.618)) * (1 - ss(0, 0.3 + 0.5 * fr(n * 0.37), c)), w = t - n * 23 - 5 * c - 2.6 * h, r = fr(p.ph * 29.3 + n * 0.618), stay = 3 + 4 * q, up = p.pose > 4.5;
  if (r < s && w > 0 && w < stay) return r < 0.4 * s ? 7 : up ? 6 : 5; if (r < s * 1.5 && w > stay * 0.8 && w < stay + 3 + 2 * h) return up ? 6 : 4;
  const k = Math.floor(t / 7 + h); if (q < 0.4 && Math.sin(th * 11 + k * 2.3) * Math.sin(p.y * 0.45 + k * 1.7) > 0.9) return up ? 6 : 4;
  const g = fr(Math.floor(t / 15 + p.ph * 9) * 0.618 + p.ph * 13.7); if (up) return p.pose < 5.5 ? (g < 0.035 ? 7 : g < 0.11 ? 6 : p.pose) : p.pose; return g < 0.025 ? 5 : p.pose;
}
// where somebody is right now, for the cards and for their shadows
const STANDS_AT = `float pose = fanPose(iA.xyz, iB.y, iB.z, uTime), S = abs(iB.w); vec3 base = iA.xyz; if (iB.w > 0.) { if (pose > 4.5) base += vec3(sin(iA.w), 0., cos(iA.w)) * 0.23; else base.y += max(0., ${SEAT} * (1. - S)); }
        vec3 mid = base + vec3(0., ${MID.toFixed(3)} * S, 0.); float ph = iB.z * 6.2832, high = max(0., position.y + .3), beat = sin(uTime * (.9 + iB.z) + ph) * .014 + (pose == 4. || pose > 5.5 ? sin(uTime * (5. + 2. * iB.z) + ph) * .014 : 0.), hop = pose > 6.5 ? abs(sin(uTime * 3.1 + ph)) * .05 : 0.;
        float near = clamp(uNear.z - fract(iC.w * .618034) * (uNear.w - 1.) - distance(iA.xz, uNear.xy), 0., 1.);`;
const AHEAD = 0.23, BACK = 0.04; // who gets up from a bench stands before it

// outfits of the stands: a table of their own, so that the one of the campus keeps its rows
function wardrobe(cast) {
  const W = makeWardrobe(1887), D = W.data, col = new THREE.Color(), rows = new Map(); let s = 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const put = (row, t, hex, vary) => { col.set(hex); const v = 1 + (rnd() - 0.5) * vary; [col.r, col.g, col.b].forEach((c, i) => { D[(row * 8 + t) * 4 + i] = Math.min(255, Math.sqrt(c * v + 0.003) * 255); }); };
  for (const A of cast) rows.set(A, TOPS.map(([shades], c) => Array.from({ length: 5 }, () => {
    const row = W.outfit(A.name, { act: 'sit' }), a = (t) => (row * 8 + t) * 4 + 3; put(row, 0, shades[(rnd() * shades.length) | 0], 0.3);
    const pat = D[a(6)] >> 4; if (pat === PAT.hoops || pat === PAT.half && rnd() < 0.5) D[a(6)] = 8; if (pat === PAT.vest || pat === PAT.sleeves) { if (rnd() < 0.6) put(row, 1, ['#3c3e42', '#46586e', '#26272b', '#6a5a44'][(rnd() * 4) | 0], 0.2); }
    if (pat === PAT.quilt && rnd() < 0.6) D[a(6)] = 8; for (const t of [1, 4]) { const o = (row * 8 + t) * 4, l = 0.3 * D[o] + 0.6 * D[o + 1] + 0.1 * D[o + 2]; for (let i = 0; i < 3; i++) D[o + i] = (D[o + i] * 0.62 + l * 0.38) * 0.94; } // trims, checks and shirts below: washed, not new
    { const o = (row * 8 + 6) * 4, l = Math.min(105, 0.3 * D[o] + 0.6 * D[o + 1] + 0.1 * D[o + 2]), top = Math.max(D[o], D[o + 1], D[o + 2], 1), k = Math.min(1, 150 / top); for (let i = 0; i < 3; i++) D[o + i] = D[o + i] * k * 0.55 + l * k * 0.45; } // scarves, stripes and the peaks of two-coloured caps
    { const h = rnd() * HATS.length | 0; put(row, 3, HATS[h], 0.25); }
    if (D[a(2)] < 16) D[a(2)] = FAB.denim * 16; D[a(7)] &= ~ACC.backpack; if (c === 7 && rnd() < 0.5) D[a(4)] &= ~1; return row; })));
  W.tex.needsUpdate = true; return { W, rows };
}

// on its own (tools/stage.html) the module brings the cast along
async function stageKit(ctx) {
  const [{ loadKit }, { enhancePeople }] = await Promise.all([import('../../avatars.js'), import('../faces.js')]), real = window.fetch, abs = (p) => (typeof p === 'string' && p.startsWith('assets/') ? '../' + p : p);
  window.fetch = (p, o) => real(abs(p), o); THREE.DefaultLoadingManager.setURLModifier(abs); const kit = await loadKit(null, { lite: ctx.lite }); await (await enhancePeople(kit, { sunDir: ctx.sunDir, lite: ctx.lite })).detail; window.fetch = real; return kit;
}
export async function makeCrowd(ctx, seats, { lite, quality, keep = 1, vom = [] }) {
  const { scene, renderer, sunDir } = ctx, L = lite ? LEVEL.lite : LEVEL[quality] || LEVEL.high; let kit = ctx.kit, mine = false;
  if (!kit && ctx.stage) { kit = await stageKit(ctx); mine = true; } if (!kit) return null;
  const every = Object.values(kit.avatars).filter((a) => !a.child && !/Security/.test(a.name)), cast = CAST.map((n) => kit.avatars[n]).filter(Boolean); for (const a of every) if (cast.length < L.bodies && !cast.includes(a)) cast.push(a); cast.length = Math.min(cast.length, L.bodies);
  const { W, rows } = wardrobe(cast), dirs = L.reach ? 8 : 5, sheet = bakeFans(renderer, cast, W, { cell: L.cell, dirs, small: L.small, soft: L.soft }), LIT = L.reach ? [1.5, 0.7] : [1, 1]; // near cards in the light the bodies stand in
  let s = 4711; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // ---- people: friends sit together and dress alike, some seats of a party stay empty; blocks differ in how full they are, the last rows and the corners fill last
  const H = (a, b, n) => { const v = Math.sin(a * 127.1 + b * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); }, pick = (r) => { let k = r * TOT, c = 0; while ((k -= TOPS[c][1]) > 0) c++; return Math.min(c, TOPS.length - 1); };
  const over = (q) => { const R = Math.hypot(q[0] - CX, q[2] - CZ); return vom.some((v) => R > v.out && R < v.out + 1 && Math.abs(Math.atan2(Math.sin(q[4] - v.t), Math.cos(q[4] - v.t))) * R < v.w * 1.12 + 0.3); }; // no room for legs behind the parapet of a tunnel
  const beside = (q) => { const R = Math.hypot(q[0] - CX, q[2] - CZ); for (const v of vom) { if (R < v.in - 0.5 || R > v.out + 1) continue; const o = Math.atan2(Math.sin(q[4] - v.t), Math.cos(q[4] - v.t)) * R, gap = Math.abs(o) - v.w * 1.12; if (gap > 0 && gap < 0.6) return Math.sign(o); } return 0; }; // next to the wall of a tunnel people sit straight and a little away from it
  const front = Math.min(...seats.map((q) => (q[6] >= 0 && q[5] === 1 ? q[6] : 1e9))); // first row of the upper tier: feet stay behind the parapet
  const P = []; for (const q of seats) { if (q[6] >= 0 && over(q)) continue; const wall = q[6] >= 0 ? beside(q) : 0;
    const [t, tier] = [q[4], q[5]], a = Math.floor(t * 62), b = Math.floor(q[1] / 0.42), A2 = Math.floor(t * 7 + 0.3), B2 = Math.floor(q[1] / 5), student = q[6] >= 0 && tier === 0 && t > 1.72 && t < 2.5;
    let full = q[7] || 0.945; if (!q[7] && !q[8]) { full = student ? 0.99 : 0.985 - 0.13 * H(A2, B2, 2) ** 2 - (tier === 1 ? 0.05 + 0.16 * ss(17, 22, q[1]) * H(A2, 1, 6) : 0); if (!student && H(a, b, 1) < 0.035 + (tier === 1 ? 0.05 : 0)) full = 0.12; } if (rnd() > full * keep) continue;
    const g = rnd(), c0 = g < 0.26 ? pick(H(a, b, 3)) : g < 0.44 ? pick(H(A2, B2, 4)) : pick(rnd()), r = rnd(), c = c0 < 2 && q[1] < (q[6] < 0 ? 1.1 : 7) && H(q[0], q[2], 5) < 0.6 ? [3, 7, 10, 2, 7][(H(q[0], q[2], 7) * 5) | 0] : c0, body = (rnd() * cast.length) | 0, A = cast[body];
    const pose = q[6] < 0 ? (r < 0.93 ? 5 : r < 0.98 ? 6 : 7) : student ? (r < 0.74 ? 5 : r < 0.92 ? 6 : 7) : r < 0.45 ? 0 : r < 0.71 ? 1 : r < 0.78 ? 2 : r < 0.84 ? 3 : r < 0.87 ? 4 : 5, l = rows.get(A)[c];
    const back = q[6] >= 0 ? (q[6] === front ? 0.19 : BACK) : 0; P.push({ x: q[0] - Math.sin(t) * wall * 0.12 + Math.sin(q[3]) * back + (rnd() - 0.5) * 0.09, y: q[1], z: q[2] - Math.cos(t) * wall * 0.12 + Math.cos(q[3]) * back + (rnd() - 0.5) * 0.06, h: q[3] + Math.PI + (rnd() - 0.5) * (wall ? 0 : 0.5), body, A, pose, ph: rnd(), sc: 0.95 + rnd() * 0.1, look: l[(rnd() * l.length) | 0], k: faceOn(kit, A, P.length * 1.7), hat: hatFor(A, rnd()), tone: (rnd() * 255) | 0, bench: q[6] >= 0, t }); }
  // ---- cards, eight sectors
  const looks = cast.map((A) => A.u.uFit.value.x), sun = (sunDir || new THREE.Vector3(0, 1, 0)).clone().normalize(), cut = new THREE.Vector4(1e6, 1e6, -9, 3);
  const U = { tA: { value: sheet.a }, tB: { value: sheet.b }, tC: { value: sheet.c }, tLook: { value: W.tex }, tFaces: { value: lookTable(kit, cast) }, tEyes: { value: eyeTable(cast, (A) => POSES.map((_, k) => stillOf(A, cast.indexOf(A), k))) }, uGrid: { value: sheet.grid }, uTime: G.time, uHalf: sheet.size || { value: 1 }, uNear: { value: cut }, uSunTo: { value: sun }, uHead: { value: Array.from({ length: 10 }, (_, i) => looks[i] || 1) } };
  const imp = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }); imp.name = 'fan-card';
  patch(imp, 'fanCard', (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 iA, iB, iC; uniform vec4 uNear; uniform float uTime, uHead[10]; uniform vec3 uSunTo, uSunFlat; uniform float uCast; flat varying float vReal, vOpen; uniform sampler2D tLook, tFaces; flat varying vec4 vSkin; flat varying vec3 vHair; varying vec2 vL, vC; varying vec3 vX, vY, vZ; varying vec4 vK; flat varying vec4 vF; flat varying vec3 vTop, vTwo, vBot, vHat, vShoe, vUnder;
      vec4 fl4(int i) { return texelFetch(tLook, ivec2(i, int(iC.x + mod(iC.y, 8.0) * 256.0 + 0.5)), 0); } vec3 flk(int i) { vec3 c = fl4(i).rgb; return c * c; } ${LIVE}${fanCells(dirs)}${EYES_VERT(MID)}`)
      .replace('#include <beginnormal_vertex>', `vOpen = iA.y < -.95 ? 1. : iA.y < 1.1 ? .75 : 0.; /* on the field; behind its wall */ vReal = uCast > 7.5 || floor(fract(atan(${CZ}. - iA.z, iA.x - ${CX}.) / 6.283185) * 8.) == uCast ? 1. : 0.; vec3 objectNormal = mix(vec3(0., 1., 0.), uSunFlat, vReal); /* the shadow filter leans with it: upright, as the cards that cast */`)
      .replace('#include <begin_vertex>', `
        ${STANDS_AT} vec3 d = cameraPosition - mid; if (isOrthographic) d = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); float far = length(d); d /= far;
        vec4 cell = fanCell(d, iA.w, iB.x, pose); vec3 dh = normalize(vec3(d.x, 0., d.z) + vec3(1e-5, 0., 0.)), X = vec3(dh.z, 0., -dh.x), Z = normalize(dh * cos(cell.w) + vec3(0., sin(cell.w), 0.)), Y = cross(Z, X);
        vL = position.xy + .5; if (cell.z > .5) vL.x = 1. - vL.x; vC = cell.xy; vX = X * (cell.z > .5 ? -1. : 1.); vY = Y; vZ = Z;
        float toEye = min(.32, far * .1); vec3 transformed = mid + (X * (position.x * ${(SPAN / 2).toFixed(4)} + beat * high) + Y * (position.y * ${SPAN.toFixed(4)} + hop)) * S + d * toEye;
        cwEyes(X, Y, Z, cell.z, iA.w, iB.x, pose, 1., ${SPECS('(iC.x + mod(iC.y, 8.) * 256.)', 'iC.w')}); vK = vec4(near, iC.w / 255. * .24 + .84, iC.z, position.y * ${SPAN.toFixed(4)} + ${MID.toFixed(4)}); if (near >= .5) transformed = mid; // a body sits here
        vec4 two = fl4(1), base4 = fl4(4), pat = fl4(6); float P = floor(pat.a * 15.94), cutf = floor(base4.a * 255. + .5); vTop = flk(0); vTwo = two.rgb * two.rgb; vBot = flk(2); vHat = iC.z == 21. ? vec3(.085, .075, .062) : flk(3); vShoe = flk(5); vUnder = mod(floor(cutf / 2.), 2.) > .5 ? base4.rgb * base4.rgb : vec3(-1.); if (P == 6.) vUnder = vUnder.x < 0. ? vUnder : vTwo;
        { ivec2 at = ivec2(int(iC.y / 8.), int(iB.x + .5) * 2); float c = dot(vec2(sin(iA.w), cos(iA.w)), uSunFlat.xz); vSkin = vec4(texelFetch(tFaces, at, 0).rgb, 1.22 - .18 * c - .1 * c * c); /* a: sky next to the bodies, more where the rows have the sun behind them */ vHair = texelFetch(tFaces, at + ivec2(0, 1), 0).rgb / ${HAIR}; } // a face of their own: its skin and its hair
        float th = atan(iA.z - ${CZ}., iA.x - ${CX}.); vF = vec4(P, iC.z > .5 ? (iC.z == 1. || iC.z == 21. || iC.z == 22. ? 2. : 1.) : 0., uHead[int(iB.x + .5)] * S, 1. + .1 * sin(th * 7.3 + iA.y * .21) * sin(iA.y * .37 + th * 2.9 + 1.) + .05 * sin(th * 23. + 2.));`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined(USE_SHADOWMAP) || defined(USE_ENVMAP) || defined(USE_CSM)\n worldPosition.xyz += mix(uSunTo * .35, uSunFlat * (.15 - dot(transformed - mid - d * toEye, uSunFlat)) - d * toEye, vReal); // taken on the upright plane through the person, just before their own outline: the side away from the sun is dark by its normals\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_pars_begin>', '#include <lights_pars_begin>\n' + TURF_BOUNCE).replace('#include <common>', '#include <common>\n uniform sampler2D tA, tB, tC; uniform float uHalf; uniform vec4 uGrid; flat varying vec4 vSkin; flat varying vec3 vHair; uniform float uRealTo; uniform vec3 uLit; flat varying float vReal, vOpen; varying vec2 vL, vC; varying vec3 vX, vY, vZ; varying vec4 vK; flat varying vec4 vF; flat varying vec3 vTop, vTwo, vBot, vHat, vShoe, vUnder; vec3 fanN; float fanFar, fanShade;' + EYES_FRAG)
      .replace('#include <map_fragment>', `
        vec2 k = vec2(uGrid.z, 1.) / uGrid.xy, gx = dFdx(vL) * k, gy = dFdy(vL) * k, S = vec2(textureSize(tA, 0)) * uHalf, at = (vC + clamp(vL, .03, .97)) * k; float lod = max(0., .5 * log2(max(dot(gx * S, gx * S), dot(gy * S, gy * S)))), lk = exp2(min(0., 3. - lod)); // stop the mip chain before cells run into each other
        vec4 A = textureGrad(tA, at, gx * lk, gy * lk), B = textureGrad(tB, at, gx * lk, gy * lk), C = textureGrad(tC, at, gx * lk, gy * lk); float hat = C.a; B.a = max(0., B.a - hat); C.a = max(0., C.a - C.b * step(vF.y, 1.5)) * step(.5, vF.y);
        float cover = max(A.a, C.a); if (cover * (1. + .25 * min(lod, 3.)) < .5) discard; fanFar = smoothstep(.7, 2.9, lod);
        float ia = 1. / max(A.a, .05), up = vK.w, z = up / vF.z; vec2 nn = (B.xy / max(max(A.a, hat), .05)) * 2. - 1.; if (max(A.a, hat) < .3) nn = vec2(0.); nn *= 1. - .55 * fanFar; fanN = normalize(vX * nn.x + vY * nn.y + vZ * sqrt(max(.05, 1. - dot(nn, nn)))); B *= ia; C.rg *= ia; vec3 skin = A.rgb * ia, top = vTop;
        if (vF.x == 1.) top = mix(vTop, vTwo, .4); else if (vF.x == 6. || vF.x == 8.) top = mix(vTop, vTwo, C.r); else if (vF.x == 7.) top *= .9;
        if (up < .35) { float l = dot(skin, vec3(.3, .6, .1)); skin = mix(skin, vShoe * (.5 + .35 * l / (l + .1)) + skin * .15, C.g); } else { skin *= mix(vec3(1.), vSkin.rgb, smoothstep(.02, .07, skin.r)) * mix(1., vK.y, .8); if (up > .8) skin += vHair * C.r * (1. - smoothstep(.05, .2, B.b)); if (vUnder.x >= 0.) skin = mix(skin, vUnder * .95, C.g); }
        vec3 col = skin + (top * B.b + vBot * B.a) * 1.9; col = mix(col, vHat, min(1., C.a / max(cover, .05))); col = mix(col, vec3(.012), cwShades((vL - .5) * vec2(1.12, 2.24), fwidth(vL.y) * 2.24));
        vec3 mean = vTop * .56 + vBot * .26 + vec3(.030, .025, .021); float ml = dot(mean, vec3(.3, .6, .1)); mean = mix(vec3(ml), mean, 1.12); mean *= 1.12 * (ml + .05) / (ml + .035) / (1. + .9 * ml); /* a few pixels hold clothes, skin, hair and the shade between: from afar their mean is left, and the brightest shrink most */
        col = mix(col, mean, .5 * fanFar); col = mix(col, vec3(.052, .047, .042), .16 * fanFar) * mix(1., vF.w, fanFar); diffuseColor.rgb = col;
        fanShade = mix(smoothstep(.02, .85, up), .8, .6 * fanFar);`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(fanN, 0.)).xyz);')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n { vec3 e = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.004)); reflectedLight.indirectDiffuse = mix(e, dot(e, vec3(.30, .59, .11)) * vec3(1.40, 1.30, 1.16), .85 * fanFar) * diffuseColor.rgb; } /* the shaded side looks at a sunlit field and sunlit rows, not at the sky alone: neutral, as on photographs */ { float rows = mix(mix(.3, .55, vReal), 1., fanShade) * mix(mix(${LIT[0].toFixed(2)}, uLit.z * vSkin.a, vReal), 1.85, fanFar), free = mix(1.25, 1.85, fanFar); reflectedLight.indirectDiffuse *= mix(rows, max(rows, free * vSkin.a), vOpen); reflectedLight.indirectDiffuse += vOpen * diffuseColor.rgb * turfBounce(fanN.y); reflectedLight.indirectDiffuse *= 1. + vOpen * .016 / max(dot(diffuseColor.rgb, vec3(.333)), .006); /* no cloth is blacker than three or four parts in a hundred */ } /* on the field no row of people and seats stands before anybody's legs, and the sunlit turf shines up */ { float painted = (.35 + .65 * smoothstep(.1, .75, fanShade)) * mix(${LIT[1].toFixed(2)}, 1., fanFar) - .22 * fanFar; reflectedLight.directDiffuse *= mix(painted, mix(uLit.x, uLit.y, fanFar), vReal * (1. - smoothstep(uRealTo * .8, uRealTo, vViewPosition.z))); }`) // the painted shade gives way where the shadow map has the real one; legs and seats stand in the shade of the row in front and of the neighbours; from afar heads, shoulders and laps take the whole sky, and low sun reaches less of them
      .replace('#include <opaque_fragment>', `if (!(dot(outgoingLight, vec3(1.)) < 1e4)) outgoingLight = vec3(.02); outgoingLight = clamp(outgoingLight, 0., 60.);\n#include <opaque_fragment>`);
  });
  // ---- shadows: an upright card facing the sun, with the outline this person has from there. The switch: shade(8) all, 0 to 7 one sector, -1 none and the painted shade instead
  const flat = new THREE.Vector3(sun.x, 0, sun.z).normalize(), out = L.shade ? bakeFanShade(renderer, cast, sun, L.shade) : null, every8 = [];
  Object.assign(U, { uCast: { value: -1 }, uSunFlat: { value: flat }, uRealTo: { value: 230 }, uLit: { value: new THREE.Vector3(L.reach ? 0.85 : 1, 0.9, 1) }, // how much sun the cards take next to the bodies and from afar, and how much sky next to the bodies: measured, tools/shadowfit.cjs rows
     tShade: { value: out?.tex }, uShade: { value: out?.grid }, uSunX: { value: new THREE.Vector3(sun.z, 0, -sun.x).normalize() }, uFr: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 1)) } });
  const depth = out && new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); if (depth) { depth.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iA, iB, iC; uniform vec4 uNear, uFr[6]; uniform float uTime; uniform vec3 uSunTo, uSunFlat, uSunX; varying vec2 vL; flat varying vec2 vC; flat varying vec4 vOne; flat varying float vHat; ${LIVE}${FAN_SHADE}`).replace('#include <begin_vertex>', `${STANDS_AT}
      vec3 cell = fanOutline(uSunTo, iA.w, iB.x, pose); vL = position.xy + .5; vC = cell.xy; vOne = 1. - min(vec4(1.), abs(vec4(0., 1., 2., 3.) - cell.z)); vHat = iC.z > .5 ? .38 : .53;
      vec3 transformed = mid - uSunTo * .14 + (uSunX * (position.x * ${(SPAN / 2).toFixed(4)} + beat * high) + vec3(0., position.y * ${(SPAN / Math.cos(Math.asin(sun.y))).toFixed(4)} + hop, 0.)) * S;
      if (near >= .5) { bool seen = distance(iA.xz, uNear.xy) < 3.5; if (!seen) { seen = true; for (int i = 0; i < 6; i++) if (dot(uFr[i].xyz, iA.xyz + vec3(0., .9, 0.)) + uFr[i].w < -1.7) seen = false; } if (seen) transformed = mid; } // a body sits here; behind the eye there is none, only the shadow`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tShade; uniform vec4 uShade; varying vec2 vL; flat varying vec2 vC; flat varying vec4 vOne; flat varying float vHat;').replace('#include <map_fragment>', 'if (dot(texture2D(tShade, (vC + clamp(vL, .015, .985)) * vec2(uShade.z, 1.) / uShade.xy), vOne) < vHat) discard;'); }; depth.customProgramCacheKey = () => 'fanShade' + sheet.w + dirs; }
  const group = new THREE.Group(); group.name = 'stadium-crowd';
  const shade = (k) => { if (!out) return; U.uCast.value = k; for (const [j, m] of every8) m.castShadow = k === 8 || k === j; near?.shade(k >= 0); };
  const quad = new THREE.PlaneGeometry(1, 1);
  for (let k = 0; k < 8; k++) { const l = P.filter((p) => Math.floor(((p.t / (Math.PI * 2)) % 1 + 1) % 1 * 8) === k); if (!l.length) continue;
    const g = new THREE.InstancedBufferGeometry(); for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, quad.attributes[n]); g.setIndex(quad.index); g.instanceCount = l.length;
    const a = new Float32Array(l.length * 4), b = new Float32Array(l.length * 4), c = new Uint8Array(l.length * 4), bb = new THREE.Box3(), v = new THREE.Vector3();
    l.forEach((p, i) => { a.set([p.x, p.y, p.z, p.h], i * 4); b.set([p.body, p.pose, p.ph, p.bench ? p.sc : -p.sc], i * 4); c.set([p.look & 255, p.look >> 8 | p.k << 3, p.hat, p.tone], i * 4); bb.expandByPoint(v.set(p.x, p.y + 1, p.z)); });
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 4)); g.boundingBox = bb.expandByScalar(1.5); g.boundingSphere = bb.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, imp); m.receiveShadow = true; m.castShadow = false; if (depth) { m.customDepthMaterial = depth; m.userData.thing = 0.5; every8.push([k, m]); } group.add(m); }
  const near = L.reach ? bodies({ ctx, kit, cast, W, P, L, cut, group, frustum: U.uFr.value }) : null;
  scene.add(group); group.userData.near = near; group.userData.sheet = sheet; group.userData.shade = shade; group.userData.lit = U.uLit.value; { const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('standshade'); shade(q === null ? SHADE_NOW : +q); }
  const count = P.length, wide = Math.sqrt(P.reduce((m, p) => Math.max(m, (p.x - CX) ** 2 + (p.z - CZ) ** 2), 0)); if (!near) P.length = 0; // everybody is in the buffers now
  if (lite) kit.letGo?.(renderer, 'stands');
  // The cards in full from where their finest level begins to show, and 130 m before that; gone again 90 m further out. A lens that draws near counts as well
  if (sheet.want) sheet.onchange = () => { U.tA.value = sheet.a; U.tB.value = sheet.b; U.tC.value = sheet.c; };
  const focus = (cam, d) => { const off = Math.hypot(Math.max(0, d - wide), Math.max(0, cam.y - 35)), from = 2.6 * LENS.k * SPAN / 2 / L.cell + 130; if (off < from) sheet.want(true); else if (off > from + 90) sheet.want(false); sheet.step(); };
  return { group, count, sheet, near, update(dt, cam) { if (mine) kit.uT.value += dt; const dx = cam.x - CX, dz = cam.z - CZ, d = dx * dx + dz * dz; group.visible = d < (lite ? 700 * 700 : 1600 * 1600); if (sheet.want) focus(cam, Math.sqrt(d)); if (near && d < 200 * 200) near.update(dt, cam); } };
}

// ---- the skinned bodies around the camera: the materials of the campus crowd with our own outfits and border, one draw per body and level of detail
function bodies({ ctx, kit, cast, W, P, L, cut, group, frustum }) {
  const uReal = { value: 0 };
  const own = { uCut: { value: new THREE.Vector4(0, 0, 1e9, 1) }, tLook: { value: W.tex }, tMove: { value: null } }, V4 = (T, n) => new THREE.InstancedBufferAttribute(new T(n * 4), 4).setUsage(THREE.DynamicDrawUsage), sets = [];
  const rise = makeRise(), free = Array.from({ length: SLOTS }, (_, i) => i), moves = own.tMove.value = new THREE.DataTexture(rise.data, BONES * 3, SLOTS, THREE.RGBAFormat, THREE.FloatType); moves.needsUpdate = true;
  const moved = (sh) => { const a = 'mat4 cwBone(float b, float r) {'; if (!sh.vertexShader.includes(a)) console.warn('stands: bones hook not found'); sh.vertexShader = sh.vertexShader.replace(a, `uniform highp sampler2D tMove; ${a} if (r < -0.5) { ivec2 q = ivec2(int(b) * 3, int(-0.5 - r)); vec4 x = texelFetch(tMove, q, 0), y = texelFetch(tMove, q + ivec2(1, 0), 0), z = texelFetch(tMove, q + ivec2(2, 0), 0); return mat4(x.x, y.x, z.x, 0.0, x.y, y.y, z.y, 0.0, x.z, y.z, z.z, 0.0, x.w, y.w, z.w, 1.0); }`); }; // a row below zero: somebody between two clips
  const dress = (from) => { const m = from.clone(); m.userData = { patches: [...(from.userData.patches || [])], key: from.userData.key }; return patch(m, 'stands', (sh) => { Object.assign(sh.uniforms, own, { uReal }); moved(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp; flat varying float vOpen;').replace('#include <project_vertex>', 'vUp = transformed.y; vOpen = instanceMatrix[3].y < -.95 ? 1. : instanceMatrix[3].y < 1.1 ? .75 : 0.;\n#include <project_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; flat varying float vOpen; uniform float uReal;').replace('#include <lights_pars_begin>', '#include <lights_pars_begin>\n' + TURF_BOUNCE).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float a = max(vOpen, smoothstep(.0, .85, vUp)); reflectedLight.indirectDiffuse += vOpen * diffuseColor.rgb * turfBounce(inverseTransformDirection(normal, viewMatrix).y); reflectedLight.indirectDiffuse *= 1. + vOpen * .016 / max(dot(diffuseColor.rgb, vec3(.333)), .006); reflectedLight.indirectDiffuse *= mix(mix(.3, .55, uReal), 1., a); /* with real shadows in the rows, what the sunlit treads and people throw back counts */ reflectedLight.indirectSpecular *= .3 + .7 * a; reflectedLight.directDiffuse *= mix(.45 + .55 * smoothstep(.05, .7, a), 1., uReal); }'); }); }; // shade between the rows
  const cast_ = (from) => { const m = from.clone(); m.onBeforeCompile = (sh, r) => { from.onBeforeCompile(sh, r); Object.assign(sh.uniforms, own); moved(sh); }; m.customProgramCacheKey = () => from.customProgramCacheKey() + 'stands'; return m; };
  // hats, bags and tools share the buffers of a body; here everybody only pays for what can be worn or held in the stands, and the bare-headed for no hat
  const trim = (A, l, hat) => { const K = A.attrs.aK.array, src = A.lods[l], out = []; for (let i = 0; i < src.length; i += 3) { const a = src[i] * 4, k = K[a + 1]; if (K[a] < 2.5 || k === 3 || k === 4 || k === 5 || k === 8 || (hat && (k < 2.5 || k > 19.5))) out.push(src[i], src[i + 1], src[i + 2]); } return new THREE.BufferAttribute(new src.constructor(out), 1); };
  for (const A of cast) { const near = dress(A.near), far = dress(A.far), depth = cast_(A.depth); sets.push([0, 1, 2, 3, 4, 5].map((j) => { const l = j % 3, hat = j > 2;
    const n = Math.ceil(L.most[l] / cast.length * (l === 0 ? 4 : l === 1 ? 2.6 : 1.9)); if (!L.most[l]) return null; const g = new THREE.InstancedBufferGeometry(); for (const k in A.attrs) g.setAttribute(k, A.attrs[k]); g.setIndex(trim(A, l, hat));
    const b = { size: n, n: 0, iA: V4(Float32Array, n), iB: V4(Float32Array, n), iC: V4(Float32Array, n), iLook: V4(Uint8Array, n) }; for (const k of ['iA', 'iB', 'iC', 'iLook']) g.setAttribute(k, b[k]);
    const m = b.m = new THREE.InstancedMesh(g, l > 1 ? far : near, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = depth; m.castShadow = l < 2; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; m.userData.instances = { shadowIndex: trim(A, 3, hat) }; group.add(m); return b; })); }
  const all = sets.flat().filter(Boolean), cell = 6, grid = new Map(), key = (x, z) => Math.floor(x / cell) * 4096 + Math.floor(z / cell); for (const p of P) { const k = key(p.x, p.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  const last = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(), was = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), T = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), fr6 = new THREE.Frustum(), ball = new THREE.Sphere(new THREE.Vector3(), 1.5), list = []; let then = -9, reach = L.reach, clock = 0, turning = false;
  const PUT = 0.3, own_ = (p, C, pose) => (pose > 7 ? [0, stillOf(p.A, p.body, pose & 7)[1]] : [C.fps * (0.9 + 0.2 * p.ph), fr(p.ph * 3.3) * C.frames]), high = (p, pose) => (p.bench && (pose & 7) < 5 ? Math.max(0, SEAT * (1 - p.sc)) : 0), ahead = (p, pose) => (p.bench && (pose & 7) > 4 ? AHEAD : 0), clipFor = (p, pose) => pose > 7 ? stillOf(p.A, p.body, pose & 7)[0] : clipOf(p.A, pose, fr(p.ph * 5.7));
  // Near the border a body takes on what its card shows, so that the change is not seen: the card's clip and moment (poses 8 to 15 are 0 to 7 as on the card), and it
  // turns, by 22 degrees at most, to the nearest of the eight directions the cards were photographed from.
  const EDGE = 1.8, STEP = Math.PI / 4, TURN = 0.8, aim = (p, cam) => { const a = Math.atan2(cam.x - p.x, cam.z - p.z) - p.h; return a - Math.round(a / STEP) * STEP; };
  const stop = (p) => { if (p.slot >= 0) { free.push(p.slot); live.delete(p); } p.slot = -1; }, live = new Set();
  function put(p, l) {
    const b = sets[p.body][l + (p.hat ? 3 : 0)]; if (!b || b.n >= b.size) return false; const i = b.n++, o = i * 4, going = p.slot >= 0, pose = p.was, a = going ? 0 : ahead(p, pose), hand = POSES[(going && p.s < PUT ? p.old : pose) & 7].hand || 0; M.compose(T.set(p.x + Math.sin(p.h) * a, p.y + (going ? 0 : high(p, pose)), p.z + Math.cos(p.h) * a), Q.setFromAxisAngle(Y, p.h + (p.yaw || 0)), S.setScalar(p.sc)).toArray(b.m.instanceMatrix.array, i * 16);
    if (going) b.iA.array.set([-1 - p.slot, 1, 0, 0], o); else { const C = clipFor(p, pose); b.iA.array.set([C.row, C.frames, ...own_(p, C, pose)], o); }
    b.iB.array.set([p.hat, going && p.s >= PUT && p.s < 1 - PUT ? 0 : hand, 1, p.tone / 255 * 0.24 + 0.84], o); b.iLook.array.set([p.look & 255, p.look >> 8, p.face & 255, p.face >> 8 & 3 | specsOf(p.A, p.look, p.tone) << 2], o); return true;
  }
  function move(p) { const A = clipFor(p, p.old), B = clipFor(p, p.was), [fa, pa] = own_(p, A, p.old), [fb, pb] = own_(p, B, p.was), t = kit.uT.value, up = ((p.was & 7) > 4) - ((p.old & 7) > 4); // one step of somebody between two clips; an audience stands on level ground, so only the bench makes up and down
    rise.write(p.slot, p.A.anim, p.A.sex, A, t * fa + pa, [0, high(p, p.old) / p.sc, ahead(p, p.old) / p.sc], B, t * fb + pb, [0, high(p, p.was) / p.sc, ahead(p, p.was) / p.sc], p.s, up, fr(p.ph * 23.1)); }
  function update(dt, cam) {
    clock += dt; const now = G.time.value, eye = ctx.camera && ctx.camera.position.distanceToSquared(cam) < 1 ? ctx.camera : null; if (eye) eye.getWorldDirection(dir); if (!live.size && !turning && last.distanceToSquared(cam) < 0.6 && clock - then < 0.2 && dir.dot(was) > 0.9994) return; const gap = Math.min(0.2, Math.max(0, clock - then)), jump = last.distanceToSquared(cam) > 25; last.copy(cam); was.copy(dir); then = clock; list.length = 0;
    if (eye) { eye.updateMatrixWorld(); fr6.setFromProjectionMatrix(M.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)); } frustum.forEach((v, i) => { const p = fr6.planes[i]; if (eye) v.set(p.normal.x, p.normal.y, p.normal.z, p.constant); else v.set(0, 0, 0, 1); });
    const R = L.reach; let low = 1e9; for (let x = cam.x - R; x < cam.x + R + cell; x += cell) for (let z = cam.z - R; z < cam.z + R + cell; z += cell) for (const p of grid.get(key(x, z)) || []) { p.d = Math.hypot(p.x - cam.x, p.z - cam.z); if (p.d < R) { low = Math.min(low, Math.max(0, cam.y - p.y - 2)); if (!eye || p.d < 3.5 || fr6.intersectsSphere(ball.set(T.set(p.x, p.y + 0.9, p.z), 1.7))) list.push(p); } }
    for (const p of live) if (p.d >= R || !list.includes(p)) stop(p); // out of sight: done
    list.sort((a, b) => a.d - b.d); for (const b of all) b.n = 0; const top = Math.sqrt(Math.max(0, R * R - Math.min(1e6, low) ** 2)), many = [0, 0, 0]; let end = top, k = 0;
    for (const p of list) { // who does not fit any more stays a card, and so do all beyond
      if (p.d > end) break; const d = Math.hypot(p.d, cam.y - p.y - 1), held = p.lod === undefined || jump ? 0 : 0.25; let l = d < L.lod[0] + (p.lod === 0 ? held : -held) && many[0] < L.most[0] ? 0 : d < L.lod[1] + (p.lod < 2 ? held : -held) && many[1] < L.most[1] ? 1 : 2;
      for (; l < 3; l++) { const b = sets[p.body][l + (p.hat ? 3 : 0)]; if (many[l] < L.most[l] && b && b.n < b.size) { b.n++; many[l]++; break; } } if (l > 2) { end = p.d; break; } p.lod = l; k++; }
    reach = jump || end < reach ? end : Math.min(end, reach + 6 * gap + 0.05); cut.set(cam.x, cam.z, reach < 2 ? -9 : reach, Math.max(2, reach * 0.14)); for (const b of all) b.n = 0; let busy = false; turning = false;
    for (let i = 0; i < list.length; i++) { const p = list[i]; const left = cut.z - fr(p.tone * 0.618034) * (cut.w - 1) - p.d - 0.5; if (i >= k || left < 0) { stop(p); p.seen = -9; continue; } // the same sum as on the cards
      p.face ??= idOf(kit, p.A, p.k); const fresh = p.was === undefined || jump || clock - (p.seen ?? -9) > 0.5, edge = left < (!fresh && p.was > 7 ? EDGE + 0.6 : EDGE), pose = poseAt(p, now) + (edge ? 8 : 0), to = edge ? aim(p, cam) : 0;
      { const d = to - (p.yaw || 0), m = fresh ? 9 : TURN * gap; p.yaw = (p.yaw || 0) + Math.max(-m, Math.min(m, d)); if (Math.abs(d) > m) turning = true; }
      if (fresh) { stop(p); p.was = pose; } else if (p.slot >= 0) { p.s += gap / p.long; if (p.s >= 1) stop(p); }
      if (p.was === pose) p.due = 0; else if (!p.due) p.due = clock + ((pose ^ p.was) & 7 ? 0.6 * fr(p.ph * 41.7) : 0); // neighbours do not move as one
      if (p.was !== pose && clock >= p.due && !(p.slot >= 0) && free.length) { p.due = 0; p.old = p.was; p.was = pose; p.slot = free.pop(); p.s = 0; p.long = (p.old & 7) > 4 !== (pose & 7) > 4 && p.bench ? 0.85 + 0.35 * fr(p.ph * 11.3) : 0.55 + 0.25 * fr(p.ph * 11.3); live.add(p); } // nobody free to be moved: it waits
      p.seen = clock; if (p.slot >= 0) { move(p); busy = true; } put(p, p.lod); }
    if (busy) moves.needsUpdate = true;
    for (const b of all) { b.m.count = b.n; b.m.visible = b.n > 0; if (b.n) for (const a of [b.m.instanceMatrix, b.iA, b.iB, b.iLook]) { a.clearUpdateRanges(); a.addUpdateRange(0, b.n * a.itemSize); a.needsUpdate = true; } }
  }
  return { update, shade(on) { uReal.value = on ? 1 : 0; for (const s of sets) s.forEach((b, j) => { if (b) b.m.castShadow = on || j % 3 < 2; }); }, people: P, live, level: L, get reach() { return reach; }, counts: () => [0, 1, 2].map((l) => sets.reduce((n, s) => n + (s[l]?.n || 0) + (s[l + 3]?.n || 0), 0)) };
}
