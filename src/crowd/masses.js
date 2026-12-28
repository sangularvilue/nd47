// Tens of thousands of people for the price of a few draw calls. Everybody is 40 bytes on the graphics card, written once:
//   iP  standing: x, height, z, heading        walking: circuit start, circuit length, metres along it at time 0, speed
//   iQ  standing: -, phase, -, scale           walking: metres right of the middle line, strides per second, phase, scale
//   iK  body on the card sheet, pose, avatar * 2 + 1 if walking, width      iR  outfit row (11 bits) + 2048 * face (looks.js), hat + 32 * what is carried, skin tone
// Beyond uCut.z metres a person is one card (two triangles) whose shader finds the place, the stride and the picture by itself: no work per
// frame, however many there are. Inside, the card steps aside for a skinned body of src/crowd.js; both dither over the same band by the
// same rule, so nobody is ever missing or double. Only those near bodies cost processor time: they make room for each other and the player.
import * as THREE from 'three';
import { gaze } from './gaze.js';
import { SURF } from '../surface.js';
import { patch } from '../materials.js';
import { bakeSheet, bakeShade, cardPose, WALK, bareLegs, faceOf, hairOf, HAIR, bareArms, CELL, SHADE, SPAN, MID, HIGH } from './sheet.js';
import { where, WHERE, random } from './routes.js';
import { specsOf, SPECS, eyeTable, EYES_VERT, EYES_FRAG } from './glasses.js';
import { faceOn, idOf, lookTable } from './looks.js';
import { TWEED } from '../people2/hats/cloth.js'; import { hatFor, closeCast, NAMES, poseFor, PROP, SEAT, SYNC, clipFor, isWalk, isSit } from './acts.js';
import { ACC, PAT, ROWS } from '../extras/clothing/outfits.js';

const ONE = new Set([10, 15]); // carried in one hand
const CARRY = [0, 10, 11, 14, 15, 13]; // large things in the hands are drawn on the cards too: cooler, box, blanket, tote, plate (held.js)
const CELLN = 16, NARROW = [0.35, 0.5, 0.7, 0.95, 1.25, 1.6, 2.1, 2.8, 4];
export const LEVELS = { ultra: { reach: 70, most: 540, bodies: 12, cell: 40, fine: true, shadow: true }, high: { reach: 50, most: 330, bodies: 10, cell: 36, fine: true, shadow: true }, low: { reach: 30, most: 220, bodies: 7, cell: 32, shadow: false }, lite: { reach: 24, most: 90, bodies: 5, cell: 32, shadow: false, small: true } };

// mean colour of the clothes an avatar was photographed in: [top, trousers]; behind them in uPhoto: its skin against that of its body on the sheet
function photographed(A) {
  const c = document.createElement('canvas'), n = c.width = c.height = 64, g = c.getContext('2d', { willReadFrequently: true }), get = (t) => { g.drawImage(t.image, 0, 0, n, n); return g.getImageData(0, 0, n, n).data; }, P = get(A.u.tBody.value), M = get(A.u.tBodyN.value), lin = (v) => ((v / 255) ** 2.2), S = [[0, 0, 0, 0], [0, 0, 0, 0]];
  for (let i = 0; i < P.length; i += 4) { const m = M[i + 2], s = m > 200 ? S[0] : m < 60 && P[i] + P[i + 1] + P[i + 2] > 12 ? S[1] : null; if (s) { for (let k = 0; k < 3; k++) s[k] += lin(P[i + k]); s[3]++; } }
  return S.map((s, i) => new THREE.Vector3(s[0], s[1], s[2]).multiplyScalar(1 / Math.max(1, s[3]) / (i ? A.u.uGain.value.z : A.u.uGain.value.x))); // the photographs are levelled to one grey: back to what was worn
}

export function makeMasses({ kit, renderer, scene, routes, sunDir, max = 60000, level = LEVELS.ultra, seed = 5 }) {
  const rnd = random(seed), sheet = bakeSheet(renderer, kit, level), W = kit.wardrobe, all = Object.values(kit.avatars).sort((a, b) => (a.name < b.name ? -1 : 1)), adults = all.filter((a) => !a.child && !/Security/.test(a.name)), kids = all.filter((a) => a.child), guards = all.filter((a) => /Security/.test(a.name));
  const iP = new Float32Array(max * 4), iQ = new Float32Array(max * 4), iK = new Uint8Array(max * 4), iR = new Uint8Array(max * 4), av = new Uint8Array(max), act = new Uint8Array(max), lead = new Int32Array(max), behind = new Float32Array(max), told = new Uint32Array(max), slowly = new Float32Array(max), aside = new Float32Array(max), clipOf = new Uint8Array(max), lift = new Float32Array(max), strapped = new Uint8Array(max), own = new Map(); let n = 0, widest = 2;
  const cut = kit.uCut.value; cut.set(0, 0, level.reach, Math.max(4, level.reach * 0.12));
  // ---- wardrobe: rows are shared, always by people of the same build
  const rows = new Map(all.map((a) => [a, [[], []]])), LK = W.data; // [any, without a bag]
  { const list = [...adults, ...adults, ...kids], k = Math.max(0, Math.min(1500, ROWS - 500)); for (let i = 0; i < k; i++) { const a = list[i % list.length], r = W.outfit(a.name, { act: '', child: a.child }), q = rows.get(a); q[0].push(r); if (!(LK[(r * 8 + 7) * 4 + 3] & (ACC.backpack | ACC.clear))) q[1].push(r); } W.tex.needsUpdate = true; }
  const any = (l) => l[(rnd() * l.length) | 0], BALD = /Male_Adult_1[34]$/, seldom = (A, pool) => (A.name === 'Male_Adult_04' && rnd() < 0.65 ? any(pool) : A); // so much hair is one in thirty, not one in twelve
  const names = new Map(), clipsOf = (A) => { let l = names.get(A.anim); if (!l) names.set(A.anim, l = Object.keys(A.anim.clips)); return l; };
  // small ones and big ones, most in the middle; those who hold hands stay closer to what the clip was made for
  const tall = (u, name) => (/Hand|Kid/.test(name) ? 0.955 + u * 0.1 : 1.002 + Math.sign(u - 0.5) * Math.abs(u * 2 - 1) ** 1.6 * 0.082);
  const upClose = closeCast();
  function dress(i, name, role, sex, speed = 0, close = false) {
    const pool = role === 'child' && kids.length ? kids : role === 'guard' && guards.length ? guards : sex ? adults.filter((a) => a.sex === sex) : adults, A0 = seldom(any(pool), pool), A = close ? upClose(A0, pool, i) : A0, bald = BALD.test(A.name), r = rnd() * (bald ? 0.6 : 1), q = rows.get(A), l = (isSit(name) || /Box|Blanket/.test(name)) && q[1].length ? q[1] : q[0], look = l.length ? any(l) : ROWS - 1; strapped[i] = LK[(look * 8 + 7) * 4 + 3] & ACC.backpack ? 1 : 0;
    av[i] = all.indexOf(A); act[i] = Math.max(0, NAMES.indexOf(name)); const sc = A.child ? (rnd() < 0.5 ? 0.78 + rnd() * 0.08 : 1.0 + rnd() * 0.12) : tall(rnd(), name); clipOf[i] = clipsOf(A).indexOf(clipFor(A.anim.clips, name, speed, sc, rnd(), strapped[i]));
    iR.set([look & 255, look >> 8 | (role === 'guard' ? 0 : faceOn(kit, A, i + seed * 0.37)) << 3, (role === 'guard' ? 30 : hatFor(A, r)) + 32 * Math.max(0, CARRY.indexOf(PROP[name])), rnd() * 255], i * 4);
    iQ[i * 4 + 3] = sc; iK.set([sheet.bodyOf.get(A), poseFor(name, clipsOf(A)[clipOf[i]]), av[i] * 2 + (isWalk(name) ? 1 : 0), 64 + rnd() ** 1.7 * 191], i * 4); iQ[i * 4 + 1] = rnd();
    const x = A.sex === 'm' ? 0 : 1; if (ONE.has(PROP[name]) && !A.child && sheet.load[x] >= 0 && bareLegs(A) < 0.5) { iK[i * 4] = sheet.load[x]; iK[i * 4 + 1] = WALK + 1 + x; } return A; // pictures of their own: the arm with the load does not swing
  }
  const loaded = (i) => iK[i * 4 + 1] > WALK && (iK[i * 4 + 2] & 1);
  // how far the stride of a clip is ahead of that in the pictures, 0..1: the shift at which the bones agree best
  const shifts = new Map(), stepOf = (A, C) => { let m = shifts.get(A.anim); if (!m) shifts.set(A.anim, m = new Map()); if (m.has(C)) return m.get(C); const { C: T } = cardPose(A.anim.clips, WALK, 0), one = new Float32Array(12), two = new Float32Array(12), k = C.frames / (C.strides || 1), n = T.frames, B = 42, f = 8, row = (c, x, len) => c.row + Math.floor((x - Math.floor(x)) * len + 1e-6) % c.frames; let best = 0, low = 1e9;
    for (let s = 0; s < 40; s++) { let e = 0; for (let j = 0; j < f; j++) for (let b = 0; b < B; b++) { if (b > 5 && b < 20 || b > 23 && b < 38) continue; /* arms say little */ const p = A.anim.pose(row(C, j / f, k), b, one), q = A.anim.pose(row(T, j / f + s / 40, n), b, two); for (const r of [1, 2, 5, 6, 9, 10]) e += (p[r] - q[r]) ** 2; } if (e < low) { low = e; best = s / 40; } } m.set(C, best); return best; };
  const clip = (i) => { const A = all[av[i]]; return A.anim.clips[clipsOf(A)[clipOf[i]]]; };
  const drawn = new Map(); // what on the ground somebody looks at (gaze.js)
  // somebody who stays: h heading, z height above sea level, act, role 'child' | 'guard', sex, seat: height of the seat, phase 0..1 for acts that keep time. P: a record of the caller's that is used when near
  function stand(x, y, z, h, name = 'idle', { role = '', sex = null, up = 0, seat = 0, phase = null, P = null, at = null, close = false } = {}) { if (n >= max) return -1; const i = n++; dress(i, name, role, sex, 0, close); lead[i] = i; if (isSit(name)) up += Math.max(0, (seat || SEAT) - SEAT * iQ[i * 4 + 3]); if (phase != null) { iQ[i * 4 + 1] = phase; iQ[i * 4 + 3] = 1; } iP.set([x, z + up, -y, h], i * 4); lift[i] = up; if (P) own.set(i, P); if (at) drawn.set(i, at); return i; }
  // a party (party.js) that walks line c from s metres on: one pace for all, each with their own stride and never in step
  function walk(c, s, p) {
    const first = n, w = Math.max(...p.who.map((q) => q.side)), lane = c.open ? 0.15 + rnd() * Math.max(0, c.wide - w - 0.15) : 0.35 + rnd() * 0.9;
    // where the walk narrows people draw together and drop back (where() in routes.js): each gets a place behind the others that keeps them apart at every width
    const spot = (q, w) => { const off = lane + q.side, x = off / (1 + (off / w) ** 4) ** 0.25; return [x, q.back + Math.min(5, (off - x) * 1.1)]; }, hold = (q) => /Hand|Kid/.test(q.act);
    for (let k = 1; k < p.who.length; k++) { const q = p.who[k]; if (hold(q) && hold(p.who[k - 1])) continue; for (let t = 0; t < 24; t++) { let hit = false; for (let j = 0; j < k && !hit; j++) for (const w of NARROW) { const a = spot(q, w), b = spot(p.who[j], w); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.56) { hit = true; break; } } if (!hit) break; q.back += 0.15; } }
    for (const q of p.who) { if (n >= max) break; const i = n++; dress(i, q.act, q.child ? 'child' : '', q.sex, p.speed); for (let k = 0; k < 6 && i > first && clip(i) === clip(i - 1); k++) clipOf[i] = clipsOf(all[av[i]]).indexOf(clipFor(all[av[i]].anim.clips, q.act, p.speed, iQ[i * 4 + 3], rnd(), strapped[i])); const C = clip(i), sc = iQ[i * 4 + 3]; lead[i] = first; behind[i] = q.back; widest = Math.max(widest, Math.min(9, lane + q.side));
      iP.set([c.base, c.len, s - q.back, p.speed], i * 4); iQ[i * 4] = lane + q.side; iQ[i * 4 + 1] = C.fps * p.speed / ((C.speed || 1.2) * sc) / C.frames * (C.strides || 1) * (0.975 + rnd() * 0.05) /* nobody's step is quite the clip's, so two who fall in step fall out again */; iQ[i * 4 + 2] = i === first ? rnd() : (iQ[i * 4 - 2] + 0.2 + rnd() * 0.6) % 1; } return first;
  }

  // ---- the cards
  const rt = new THREE.DataTexture(routes.data.length ? pad(routes.data) : new Float32Array(2048 * 4), 2048, Math.max(1, Math.ceil(routes.count / 2048)), THREE.RGBAFormat, THREE.FloatType); rt.needsUpdate = true;
  function pad(d) { const o = new Float32Array(Math.ceil(d.length / 8192) * 8192); o.set(d); return o; }
  // what is left between the face of a body and that of its card, in the sun and in the shade, by `node tools/shadowfit.cjs <out> heads`: beards, brows and the edge of a hat, blurred at that size
  const FACE = level.bodies > 11 ? { Female_Adult_01: 0.97, Female_Adult_04: 1.09, Female_Adult_05: 0.96, Female_Adult_07: 1.14, Female_Adult_09: 0.86, Female_Adult_12: 1.08, Female_Adult_13: 0.94, Female_Adult_14: 1.14, Female_Adult_17: 1.07, Female_Child_01: 1.12, Male_Adult_01: 0.95, Male_Adult_02: 0.89, Male_Adult_03: 1.06, Male_Adult_06: 1.13, Male_Adult_08: 1.09, Male_Adult_12: 1.05, Male_Adult_13: 0.86, Male_Adult_14: 0.78, Male_Adult_17: 0.89, Male_Adult_20: 0.86, Male_Child_01: 1.1, Security_Male_01: 0.95 }
    : { Female_Adult_01: 0.97, Female_Adult_04: 1.09, Female_Adult_05: 1.03, Female_Adult_07: 1.13, Female_Adult_09: 0.86, Female_Adult_12: 1.11, Female_Adult_13: 0.93, Female_Adult_14: 1.16, Female_Adult_17: 1.04, Female_Child_01: 1.1, Male_Adult_01: 0.94, Male_Adult_02: 0.91, Male_Adult_03: 0.97, Male_Adult_04: 0.91, Male_Adult_06: 1.06, Male_Adult_10: 0.96, Male_Adult_12: 0.94, Male_Adult_13: 0.77, Male_Adult_14: 0.85, Male_Adult_17: 0.82, Male_Adult_20: 0.76, Male_Child_01: 1.04, Security_Male_01: 0.87 }; // other people stand in where there are fewer bodies
  const GEN = { Female_Adult_01: 0.92, Female_Adult_04: 1.16, Female_Adult_07: 1.17, Female_Adult_09: 0.88, Female_Adult_12: 1.14, Female_Adult_13: 0.84, Female_Adult_14: 1.07, Female_Child_01: 1.1, Male_Adult_01: 0.96, Male_Adult_02: 0.87, Male_Adult_03: 1.06, Male_Adult_04: 0.92, Male_Adult_06: 1.12, Male_Adult_08: 1.19, Male_Adult_10: 0.89, Male_Adult_12: 1.06, Male_Adult_13: 0.87, Male_Adult_14: 0.9, Male_Adult_17: 1.08, Male_Adult_20: 0.81, Male_Child_01: 1.06 }; // the same for those with a face of their own (heads faces)
  const toneOf = (a, B) => { const H = hairOf(a).toArray(), s = faceOf(renderer, a, 3), t = faceOf(renderer, B, 1), r = (k) => (FACE[a.name] || 1) * Math.max(0.3, Math.min(3, (s[k] + (s[3] - t[3]) * H[k] / HAIR) / Math.max(0.02, t[k]))); return new THREE.Vector3(r(0) + (bareArms(a) - bareArms(B) > 0.5 ? 100 : 0), r(1) + (bareArms(B) - bareArms(a) > 0.15 ? 100 : 0), r(2)); }; // + 100: a vest shown with sleeves, or sleeves shown bare
  const looks = all.flatMap((a) => { const B = sheet.bodies[sheet.bodyOf.get(a)]; return [...photographed(a), toneOf(a, B), hairOf(a).clone().multiplyScalar(1 / HAIR), toneOf(a, sheet.bodies[sheet.load[a.sex === 'm' ? 0 : 1]] || B)]; });
  // the plate of those who eat sitting down: on the same place in the left hand as standing
  const plate = (() => { const m = all.find((a) => a.anim.clips.eat && a.anim.clips.sit_eat)?.anim; if (!m) return '0.02, 1.0, 0.36'; const at = (c) => new THREE.Matrix4().set(...m.pose(c.row + Math.floor(c.frames * 0.3), 9), 0, 0, 0, 1); return new THREE.Vector3(0.02, 1.115, 0.36).applyMatrix4(at(m.clips.eat).invert()).applyMatrix4(at(m.clips.sit_eat)).toArray().map((v) => v.toFixed(3)).join(', '); })();
  // hair greys and skin varies from one person to the next as on the bodies (fHairCol, fMelA and fSeed in src/extras/faces.js); x: how likely grey is, y: how far this skin can darken
  const age = all.map((a) => { const f = a.face, g = f ? Math.max(0, Math.min(1, (f.uSkin.value.y - 0.05) / 0.19)) : 0; return new THREE.Vector2(a.child ? -2 : f ? f.uOld.value : -1, g * g * (3 - 2 * g)); });
  const was = age.map((v) => v.x), crown = sheet.bodies.map((a) => { let m = 0; for (let i = 0; i < a.attrs.position.count; i++) if (a.attrs.aK.getX(i) === 1) m = Math.max(m, a.attrs.position.getZ(i)); return m / a.u.uFit.value.x; }).reduce((s, x, i, l) => s + x / l.length, 0); // the top of a head
  const U = { tEyes: { value: eyeTable(sheet.bodies, (A) => Array.from({ length: WALK + 3 }, (_, k) => { const { C, frame } = cardPose(A.anim.clips, k, 0.25, sheet.lay.half); return [C, frame]; })) }, tFaces: { value: lookTable(kit, all, (a) => 1.05 * (GEN[a.name] || 1) / (FACE[a.name] || 1)) }, uAge: { value: Array.from({ length: 32 }, (_, i) => age[i] || new THREE.Vector2(-1, 0)) }, tRoute: { value: rt }, tA: { value: sheet.a }, tB: { value: sheet.b }, tC: { value: sheet.c }, uPhoto: { value: Array.from({ length: 5 * 32 }, (_, i) => looks[i] || new THREE.Vector3(0.05, 0.05, 0.06)) }, uT: kit.uT, uCut: kit.uCut, tLook: { value: W.tex }, uGrid: { value: new THREE.Vector4(sheet.cols, sheet.rows, sheet.used, 1) }, uSunTo: { value: sunDir.clone().normalize() }, uHead: { value: Array.from({ length: 16 }, (_, i) => { const u = sheet.bodies[i]?.u; return u ? u.uFit.value.x : 1; }) } };
  const PLACE = `
    #define cwRow (iR.x + mod(iR.y, 8.0) * 256.0)
    attribute vec4 iP, iQ, iK, iR; uniform float uT; uniform vec4 uCut; varying vec2 vL, vC;
    ${WHERE}${CELL(sheet.lay)}
    float cwNear(float d) { return clamp((uCut.z - fract(iR.w * 0.618034) * (uCut.w - 1.0) - d - 0.5) * 1.6 + 0.5, 0.0, 1.0); }
    flat varying vec4 vItem; // what is carried, a box seen in the plane of the card: centre, half width (below 0: on the far side), half height + 10 * what
    void cwItem(vec3 X, vec3 Y, vec3 Z, float flip, float head, float w) { float what = floor(iR.z / 32.0 + 0.01); vItem = vec4(0.0); if (what < 0.5) return;
      vec3 c = what < 1.5 ? vec3(-0.345, 0.53, 0.05) : what < 2.5 ? vec3(0.0, 1.03, 0.40) : what < 3.5 ? vec3(0.0, 0.97, 0.33) : what < 4.5 ? vec3(-0.345, 0.46, 0.05) : iK.y < 8.5 ? vec3(0.02, 1.115, 0.36) : vec3(${plate}), h = what < 1.5 ? vec3(0.13, 0.15, 0.185) : what < 2.5 ? vec3(0.21, 0.10, 0.15) : what < 3.5 ? vec3(0.215, 0.11, 0.11) : what < 4.5 ? vec3(0.045, 0.15, 0.165) : vec3(0.115, 0.022, 0.115);
      vec3 mx = vec3(cos(head), 0.0, -sin(head)), mz = vec3(sin(head), 0.0, cos(head)), ax = vec3(dot(X, mx), X.y, dot(X, mz)), ay = vec3(dot(Y, mx), Y.y, dot(Y, mz)); c.y -= ${MID.toFixed(3)}; float x = dot(ax, c) / w;
      vItem = vec4(flip > 0.5 ? -x : x, dot(ay, c), dot(abs(ax), h) / w * (dot(Z, mx * c.x + mz * c.z) > 0.0 ? 1.0 : -1.0), dot(abs(ay), h) + 10.0 * what); }
    vec3 cwBase; float cwHead, cwPose, cwStride;
    void cwPlace() { cwGone = false;
      if (mod(iK.z, 2.0) > 0.5) { vec4 p = cwWhere(iP.x, iP.y, iP.z + iP.w * uT, iQ.x); cwBase = p.xyz; cwHead = p.w; cwPose = iK.y; cwStride = uT * iQ.y + iQ.z; }
      else { cwBase = iP.xyz; cwHead = iP.w; cwPose = iK.y; cwStride = 0.0; if (distance(iP.xz, uCut.xy) < uCut.z + 9.0) return; /* those who may be bodies next wait */ if (iK.y < 1.5 && sin(uT * 0.23 + iQ.y * 40.0) > 0.8) cwPose = 1.0 - iK.y; else if (iK.y > 3.5 && iK.y < 5.5 && sin(uT * 0.5 + iQ.y * 40.0) > 0.2) cwPose = 9.0 - iK.y; } // now and then somebody else has the word
    }`, CARD = `
      vec3 cwDh = normalize(vec3(cwD.x, 0.0, cwD.z) + vec3(1e-5, 0.0, 0.0)), cwX = vec3(cwDh.z, 0.0, -cwDh.x), cwZ = cwD.y > 0.37 ? normalize(cwDh + vec3(0.0, ${Math.tan(HIGH).toFixed(4)}, 0.0)) : cwDh, cwY = cross(cwZ, cwX); float cwS = iQ.w;
      vec3 cwC = cwCell(cwD, cwHead, iK.x, cwPose, cwStride); vL = position.xy + 0.5; vC = cwC.xy; if (cwC.z > 0.5) vL.x = 1.0 - vL.x;`;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.88, side: THREE.DoubleSide }); mat.name = 'crowd-card';
  patch(mat, 'crowdCard' + sheet.lay.per, (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + PLACE + `
      uniform sampler2D tLook; uniform vec3 uSunTo; uniform float uHead[16]; ${TWEED} uniform vec3 uPhoto[160]; uniform vec2 uAge[32]; uniform sampler2D tFaces; ${EYES_VERT(MID)} flat varying vec4 vF, vTwo4, vScarf4, vShoe4, vUnder4, vTone4, vHat4; varying vec3 vX, vY, vZ; flat varying vec3 vTop, vBot, vThing; varying vec4 vK; vec3 cwLk(int i) { vec4 c = texelFetch(tLook, ivec2(i, int(cwRow + 0.5)), 0); return c.rgb * c.rgb; } float cwLa(int i) { return floor(texelFetch(tLook, ivec2(i, int(cwRow + 0.5)), 0).a * 255.0 + 0.5); }`)
      .replace('#include <beginnormal_vertex>', 'cwPlace(); vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
        vec3 cwMid = cwBase + vec3(0.0, ${MID.toFixed(3)} * iQ.w, 0.0), cwD = cameraPosition - cwMid; float cwFar = length(cwD); cwD /= cwFar; ${CARD}
        vX = cwX * (cwC.z > 0.5 ? -1.0 : 1.0); vY = cwY; vZ = cwZ; float w = iK.w / 1500.0 + 0.9; cwItem(cwX, cwY, cwZ, cwC.z, cwHead, w); cwEyes(cwX, cwY, cwZ, cwC.z, cwHead, iK.x, cwPose, w, uAge[int(floor(iK.z / 2.0 + 0.01))].x < -1.5 ? 0.0 : ${SPECS('cwRow', 'iR.w')}); vThing = floor(iR.z / 32.0) < 1.5 ? (fract((cwRow) * 0.137) < 0.35 ? vec3(0.30, 0.025, 0.022) : fract((cwRow) * 0.137) < 0.7 ? vec3(0.02, 0.05, 0.16) : vec3(0.05, 0.09, 0.07)) : iR.z < 96.0 ? vec3(0.30, 0.20, 0.115) : iR.z < 128.0 ? (fract((cwRow) * 0.377) < 0.35 ? vec3(0.02, 0.035, 0.085) : fract((cwRow) * 0.377) < 0.6 ? vec3(0.035, 0.075, 0.05) : fract((cwRow) * 0.377) < 0.8 ? vec3(0.16, 0.16, 0.155) : vec3(0.12, 0.022, 0.025)) : iR.z >= 160.0 ? vec3(0.55) : (fract((cwRow) * 0.211) < 0.5 ? vec3(0.42, 0.39, 0.31) : fract((cwRow) * 0.211) < 0.75 ? vec3(0.02, 0.03, 0.07) : vec3(0.10, 0.11, 0.10)); // as cwHeld() has them
        vec3 transformed = cwMid + (cwX * (position.x * ${(SPAN / 2).toFixed(4)} * w) + cwY * (position.y * ${SPAN.toFixed(4)})) * cwS;
        float d = distance(cwBase.xz, uCut.xy); vK = vec4(cwNear(d), iR.w / 255.0 * 0.24 + 0.84, iR.z, position.y + 0.5); if (vK.x >= 1.0 || cwGone) transformed = cwMid; // a skinned body stands here
        // the outfit, as src/extras/clothing/fabric.js reads it
        float cwHatK = mod(iR.z, 32.0), pat = floor(cwLa(6) / 16.0), dye = cwLa(0), cut = cwLa(4), acc = cwLa(7), who = floor(iK.z / 2.0 + 0.01); bool own = dye < 128.0; int ph = int(who) * 5; vec3 vTone = uPhoto[ph + (cwPose > ${WALK}.5 ? 4 : 2)], hair = uPhoto[ph + 3], vTwo, vScarf, vShoe, vUnder, vHat;
        vTop = own ? uPhoto[ph] : cwLk(0); vTwo = own ? vTop : cwLk(1); vBot = cwLa(2) < 16.0 ? uPhoto[ph + 1] : cwLk(2); vHat = cwLk(3); if (cwHatK == 21.0) vHat = tweedOf(vHat); if (cwHatK == 30.0) vHat = vec3(0.012); vScarf = cwLk(6); { vec2 h = fract(vec2(cwRow, 7.0) * vec2(0.1031, 0.1130)); h += dot(h, h.yx + 33.33); if (fract((h.x + h.y) * h.x) >= 0.40) vScarf.r = -vScarf.r - 1e-4; } /* below zero: no bars on it, the same draw as in clothing/fabric.js */ vShoe = own ? vec3(-1.0) : cwLk(5); vUnder = mod(floor(cut / 2.0), 2.0) > 0.5 && !own ? cwLk(4) : vec3(-1.0);
        if (iR.y > 7.5) { ivec2 at = ivec2(int(iR.y / 8.0), int(who) * 2); vec3 flags = step(vec3(50.0), vTone) * 100.0; vTone = (vTone - flags) * texelFetch(tFaces, at, 0).rgb + flags; hair = texelFetch(tFaces, at + ivec2(0, 1), 0).rgb / ${HAIR}; } // a face of their own: its skin and its hair
        else { float s = fract(fract(vK.y * 977.31 + 0.37)), m = (fract(s * 13.7) - 0.5) * 0.30; vec2 old = uAge[int(who)]; if (old.x >= 0.0) { vec3 h = hair * ${HAIR}; float L = dot(h, vec3(0.2126, 0.7152, 0.0722)), grey = old.x > 0.95 ? 0.9 : smoothstep(1.0 - old.x, 1.15 - old.x * 0.5, fract(s * 29.3)) * 0.9; m *= m > 0.0 ? old.y : 1.0;
          h = mix(h, vec3(0.7, 0.62, 0.55) * L * 0.42, clamp(m * 1.6, 0.0, 1.0)); hair = mix(h * mix(0.75, 1.15, fract(s * 53.1)), vec3(1.0, 0.93, 0.83) * pow(L, 0.7) * 0.6, grey) / ${HAIR}; vec3 flags = step(vec3(50.0), vTone) * 100.0; vTone = (vTone - flags) * exp(-(m < 0.0 ? m * 0.55 : m) * vec3(0.84, 1.10, 1.30)) + flags; } }
        bool vest = vTone.r > 50.0, sleeved = vTone.g > 50.0; vTone.rg = mod(vTone.rg, 100.0); if (sleeved) vUnder = vTop;
        if (pat == 6.0) vUnder = vUnder.x < 0.0 ? vUnder : vTwo; vF = vec4(own ? 0.0 : pat, (mod(cut, 2.0) > 0.5 && !own ? 1.0 : 0.0) + (mod(acc, 2.0) > 0.5 ? 2.0 : 0.0) + (cwHatK > 0.5 ? 4.0 : 0.0) + (cwHatK == 2.0 || cwHatK == 20.0 || cwHatK == 23.0 ? 8.0 : 0.0) + (vest && vUnder.x >= 0.0 ? 16.0 : 0.0) + (cwHatK == 1.0 && cwLa(3) > 153.0 || (cwHatK == 2.0 || cwHatK == 20.0) && cwLa(3) > 191.0 ? 32.0 : 0.0) + ((cwHatK == 2.0 || cwHatK == 20.0) && cwLa(3) > 89.0 ? 64.0 : 0.0), cwHead, uHead[int(iK.x + 0.5)]);
        // a backpack is in the scarf's channel, below the shoulders, in the pictures from behind and from the side; w: hair, the pack, whether this is one of those pictures
        bool seated = cwPose == 3.0 || cwPose == 9.0 || cwPose == 6.0, back = cwD.y < 0.37 && !seated && dot(cwDh.xz, vec2(sin(cwHead), cos(cwHead))) < ${Math.cos((sheet.lay.low.az / 4 - 0.5) / sheet.lay.low.az * 2 * Math.PI).toFixed(4)}; vec3 bag = cwLk(7); float carries = mod(floor(acc / 2.0), 2.0) > 0.5 ? 1.0 : 0.0;
        vTwo4 = vec4(vTwo, hair.r); vScarf4 = vec4(vScarf, hair.g); vShoe4 = vec4(vShoe, hair.b); vUnder4 = vec4(vUnder, bag.r); vTone4 = vec4(vTone, bag.g); vHat4 = vec4(vHat, back ? bag.b + 1.0 + carries * 2.0 : bag.b);`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined(USE_SHADOWMAP) || defined(USE_ENVMAP) || defined(USE_CSM)\n worldPosition.xyz += uSunTo * 0.35;\n#endif'); // clear of its own shadow card
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n uniform sampler2D tA, tB, tC, tLook; uniform vec4 uGrid; varying vec2 vL, vC; varying vec3 vX, vY, vZ; flat varying vec3 vTop, vBot, vThing; flat varying vec4 vItem, vF, vTwo4, vScarf4, vShoe4, vUnder4, vTone4, vHat4; varying vec4 vK; vec4 cwB; vec3 cwNw; float cwSk;' + EYES_FRAG)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0 // skin as in src/avatars.js
      reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.55, 0.95, 0.78), cwSk * (1.0 - smoothstep(0.0, 0.42, dot(normal, directionalLights[0].direction)))); reflectedLight.indirectDiffuse *= 1.0 + cwSk * vec3(0.10, 0.02, 0.0);
      #endif`)
      .replace('#include <map_fragment>', `
        { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (n < vK.x) discard; }
        vec3 vTwo = vTwo4.rgb, vScarf = vScarf4.rgb, vShoe = vShoe4.rgb, vUnder = vUnder4.rgb, vTone = vTone4.rgb, vHat = vHat4.rgb; bool bars = vScarf.r >= 0.0; vScarf.r = abs(vScarf.r); float kind = floor(vHat4.a), sack = 0.0;
        vec2 k = vec2(uGrid.z, 1.0) / uGrid.xy, gx = dFdx(vL) * k, gy = dFdy(vL) * k, S = vec2(textureSize(tA, 0)), at = (vC + clamp(vL, vec2(0.03, 0.008), vec2(0.97, 0.992))) * k; /* the soles are at 0.022 */ float lod = max(0.0, 0.5 * log2(max(dot(gx * S, gx * S), dot(gy * S, gy * S)))), lk = exp2(min(0.0, 3.0 - lod)); // stop the mip chain before cells run into each other
        vec4 A = textureGrad(tA, at, gx * lk, gy * lk), C = textureGrad(tC, at, gx * lk, gy * lk); cwB = textureGrad(tB, at, gx * lk, gy * lk); float hat = max(0.0, C.a - C.b), brim = 0.0; cwB.a = max(0.0, cwB.a - hat); { float peak = C.b; float low = kind > 0.5 ? 1.0 - smoothstep(1.38, 1.42, (vK.w * 2.24 - 0.05) / vF.w) : 0.0; C.b = max(0.0, C.b - C.a); sack = kind > 2.5 ? C.b * low : 0.0; C.b *= (1.0 - low) * step(2.0, mod(vF.y, 4.0)); C.a = max(0.0, C.a - peak * step(8.0, mod(vF.y, 16.0))) * step(4.0, mod(vF.y, 16.0)); brim = min(peak, C.a); } /* the peak of a cap is in both; knitted hats and caps worn backwards show none */ vec2 iq = vec2((vL.x - 0.5) * 1.12, (vL.y - 0.5) * 2.24) - vItem.xy, ih = vec2(abs(vItem.z), mod(vItem.w, 10.0)); bool held = vItem.w > 1.0 && abs(iq.x) < ih.x && abs(iq.y) < ih.y && (vItem.z > 0.0 || max(A.a, sack) < 0.5); float cover = held ? 1.0 : max(max(A.a, sack), max(C.a, C.b)); if (cover * (1.0 + 0.25 * min(lod, 3.0)) < 0.5) discard;
        cwSk = 0.0; float ia = 1.0 / max(A.a, 0.05), up = vK.w * 2.24; cwB *= ia; C.rg *= ia; vec3 skin = A.rgb * ia, dn = vec3(cwB.xy * (max(A.a, 0.05) / max(max(A.a, hat), 0.05)) * 2.0 - 1.0, 0.0); if (max(A.a, hat) < 0.3) dn.xy = vec2(0.0); dn.z = sqrt(max(0.05, 1.0 - dot(dn.xy, dn.xy))); cwNw = normalize(vX * dn.x + vY * dn.y + vZ * dn.z); cwNw = normalize(mix(cwNw, vec3(0.0, 0.9, 0.0) + vZ * 0.45, clamp(brim / max(0.05, max(A.a, C.a)), 0.0, 1.0)));
        float z = (up - 0.05) / vF.w, front = cwNw.x * sin(vF.z) + cwNw.z * cos(vF.z), px = fwidth(up), fine = 1.0 - smoothstep(0.014, 0.05, px), hair = up < 1.0 ? 0.0 : C.r * (1.0 - smoothstep(0.05, 0.20, cwB.b)), torso = 1.0 - C.r, w; vec3 top = vTop;
        #define BAND(q, lo, hi) (smoothstep(lo - px, lo + px, q) * (1.0 - smoothstep(hi - px, hi + px, q)))
        if (vF.x == 1.0) { vec2 s = fract(vec2(vL.x * 1.12, z) / 0.105); vec2 q = mix(vec2(0.42), step(s, vec2(0.43)), fine); top = mix(vTop, vTwo, (q.x + q.y) * 0.46) * mix(0.95, 1.0 - 0.3 * step(0.17, s.y) * step(s.y, 0.26), fine) + 0.02 * fine * step(0.67, s.x) * step(s.x, 0.73); }
        else if (vF.x == 5.0) top = mix(vTop, vTwo, mix(0.43, step(fract(z / 0.13), 0.43), 1.0 - smoothstep(0.02, 0.06, px)));
        else if (vF.x == 4.0) top = mix(vTop, vTwo, BAND(z, 1.235, 1.325));
        else if (vF.x == 2.0) top = mix(vTop, vTwo, 0.42 * torso * BAND(z, 1.16, 1.34) * smoothstep(0.72, 0.86, abs(front)));
        else if (vF.x == 3.0) top = mix(vTop, vTwo, 0.35 * torso * BAND(z, 1.262, 1.318) * smoothstep(0.6, 0.75, front));
        else if (vF.x == 6.0 || vF.x == 8.0) top = mix(vTop, vTwo, C.r); else if (vF.x == 9.0) top = mix(vTop, vTwo, torso * smoothstep(1.45, 1.47, z));
        if (vF.x == 7.0 || vF.x == 8.0) top *= 1.0 - mix(0.09, 0.3 * smoothstep(0.7, 1.0, abs(fract(z / 0.062 + 0.13) * 2.0 - 1.0)), fine) * (vF.x == 8.0 ? torso : 1.0);
        if (mod(vF.y, 2.0) > 0.5) top = mix(top, vUnder.x < 0.0 ? vTwo : vUnder * 0.8, torso * BAND(z, 0.96, 1.47) * smoothstep(-0.02, 0.02, front - mix(0.98, 0.935, clamp((1.47 - z) / 0.55, 0.0, 1.0)))); if (mod(vF.y, 32.0) > 15.5) top = mix(top, vUnder * 0.95, C.r); // worn open
        if (up > 0.14 && up < 0.9) skin *= 1.0 - smoothstep(0.02, 0.12, cwB.a); // cloth the photograph's mask only half covers
        if (up < 0.45) { if (vShoe.x >= 0.0) { float l = dot(skin, vec3(0.3, 0.6, 0.1)); skin = mix(skin, vShoe * (0.5 + 0.35 * l / (l + 0.1)) + skin * 0.15, C.g${level.small ? ' * smoothstep(0.004, 0.03, l)' : '' /* the coarser picture of the shoes reaches up the trousers, where there is no skin */}); } } else { skin *= mix(vec3(1.0), vTone, smoothstep(0.02, 0.07, skin.r)) * mix(1.0, vK.y, 0.8); cwSk = smoothstep(0.03, 0.16, skin.r); skin += vec3(vTwo4.a, vScarf4.a, vShoe4.a) * hair; if (vUnder.x >= 0.0) skin = mix(skin, vUnder * 0.95, C.g); }
        diffuseColor.rgb = skin + (top * cwB.b + vBot * cwB.a) * 1.9; float ic = 1.0 / max(cover, 0.05); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(vUnder4.a, vTone4.a, fract(vHat4.a)) * 0.8, min(1.0, sack * ic)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vScarf, vTwo, bars ? mix(0.5, step(0.5, fract(z > 1.40 ? vL.x * 1.12 / 0.19 : z / 0.19)), 1.0 - smoothstep(0.05, 0.11, px)) : 0.15) * 0.9, min(1.0, C.b * ic)); /* its two colours in turn */ { float two = mod(vF.y, 64.0) > 31.5 ? 1.0 : 0.0, q = z - ${crown.toFixed(4)}; // the second colour of a hat: the peak of a cap, the edge of a knitted one, or a stripe above that
          two = mod(vF.y, 16.0) > 7.5 ? max(two * (1.0 - smoothstep(-px, px, q + 0.022)), vF.y > 63.5 ? BAND(q, -0.012, 0.004) : 0.0) : two * clamp(brim / max(0.05, C.a), 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vHat, vScarf, two), min(1.0, C.a * ic)); } cwSk *= 1.0 - min(1.0, (C.a + C.b + sack) * ic);
        { float g = cwShades(vec2((vL.x - 0.5) * 1.12, (vL.y - 0.5) * 2.24), px); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), g); cwSk *= 1.0 - g; }
        if (held) { cwSk = 0.0; diffuseColor.rgb = vItem.w < 20.0 && iq.y > ih.y * 0.55 ? vec3(0.62, 0.62, 0.60) : vItem.w > 50.0 && iq.y > ih.y * 0.1 && abs(iq.x) < ih.x * 0.6 ? vec3(0.27, 0.13, 0.045) : vThing; cwNw = vec3(0.0, 1.0, 0.0);
          if (vItem.w < 50.0) { // the two sides of a box one sees, and the edge between them
            vec2 hb = vItem.w < 20.0 ? vec2(0.13, 0.185) : vItem.w < 30.0 ? vec2(0.21, 0.15) : vItem.w < 40.0 ? vec2(0.215, 0.11) : vec2(0.045, 0.165); vec3 mx = vec3(cos(vF.z), 0.0, -sin(vF.z)), mz = vec3(sin(vF.z), 0.0, cos(vF.z)); if (dot(vZ, mx) < 0.0) mx = -mx; if (dot(vZ, mz) < 0.0) mz = -mz;
            float a = dot(vX, mx) * hb.x, b = dot(vX, mz) * hb.y; cwNw = normalize(((iq.x - a - b) * b < 0.0 ? mx : mz) + vec3(0.0, 0.05, 0.0)); } }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(cwNw, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `if (any(isnan(outgoingLight)) || any(isinf(outgoingLight)) || !(dot(outgoingLight, vec3(1.0)) < 1e4)) outgoingLight = vec3(0.02); outgoingLight = clamp(outgoingLight, 0.0, 60.0); // one bad pixel would spread over the whole picture in the glow\n#include <opaque_fragment>`);
  });
  // a card turned to the sun is all a distant shadow needs: its own outline from there, with the hat this person wears
  const sun = U.uSunTo.value, shade = level.shadow ? bakeShade(renderer, kit, sheet.bodies, sun, level.cell > 36 ? 64 : 48, sheet.lay.half, sheet.load) : null, sunX = new THREE.Vector3(sun.z, 0, -sun.x).normalize(), sunY = new THREE.Vector3().crossVectors(sun, sunX); Object.assign(U, { tShade: { value: shade?.tex }, uShade: { value: shade?.grid || new THREE.Vector4(1, 1, 1, 1) }, uSunX: { value: sunX }, uSunY: { value: sunY } });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); depth.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunTo, uSunX, uSunY; flat varying vec4 vOne; flat varying float vHat;' + PLACE + SHADE(sheet.lay.half, sheet.bodies.length)).replace('#include <begin_vertex>', `cwPlace(); vec3 cwMid = cwBase + vec3(0.0, ${MID.toFixed(3)} * iQ.w, 0.0); vec4 cwC = cwOutline(uSunTo, cwHead, iK.x, cwPose, cwStride); vL = position.xy + 0.5; vC = cwC.xy; if (cwC.z > 0.5) vL.x = 1.0 - vL.x; cwItem(uSunX, uSunY, uSunTo, cwC.z, cwHead, iK.w / 1500.0 + 0.9);
      vOne = 1.0 - min(vec4(1.0), abs(vec4(0.0, 1.0, 2.0, 3.0) - cwC.w)); vHat = mod(iR.z, 32.0) > 0.5 ? 0.38 : 0.53;
      vec3 transformed = cwMid - uSunTo * 0.12 + (uSunX * (position.x * ${(SPAN / 2).toFixed(4)} * (iK.w / 1500.0 + 0.9)) + uSunY * (position.y * ${SPAN.toFixed(4)})) * iQ.w; float d = distance(cwBase.xz, uCut.xy); if (cwNear(d) > 0.5 || cwGone) transformed = cwMid;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tShade; uniform vec4 uShade; varying vec2 vL, vC; flat varying vec4 vOne, vItem; flat varying float vHat;').replace('#include <map_fragment>', 'vec2 iq = abs(vec2((vL.x - 0.5) * 1.12, (vL.y - 0.5) * 2.24) - vItem.xy); if (!(vItem.w > 1.0 && iq.x < abs(vItem.z) && iq.y < mod(vItem.w, 10.0)) && dot(texture2D(tShade, (vC + clamp(vL, 0.015, 0.985)) * vec2(uShade.z, 1.0) / uShade.xy), vOne) < vHat) discard;'); }; depth.customProgramCacheKey = () => 'crowdCardDepth3' + sheet.lay.per;

  // ---- one draw for all who walk, one per 256 m square for those who stay
  const group = new THREE.Group(), quad = new THREE.PlaneGeometry(1, 1), meshes = [], walkers = [], grid = new Map(), gk = (x, y) => Math.floor(x / CELLN) * 65536 + Math.floor(y / CELLN), slot = new Int32Array(max); let wmesh = null; group.name = 'crowd-cards'; group.userData.sight = { mirror: false }; scene.add(group);
  function batch(list, walking) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad.attributes.position); g.setAttribute('normal', quad.attributes.normal); g.setAttribute('uv', quad.attributes.uv); g.setIndex(quad.index); g.instanceCount = list.length; const L = list.length;
    for (const [k, A] of [['iP', iP], ['iQ', iQ], ['iK', iK], ['iR', iR]]) { const a = new A.constructor(L * 4); list.forEach((i, j) => { for (let c = 0; c < 4; c++) a[j * 4 + c] = A[i * 4 + c]; slot[i] = j; }); const b = new THREE.InstancedBufferAttribute(a, 4); if (walking && A === iP || walking && A === iQ) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
    const m = new THREE.Mesh(g, mat); m.customDepthMaterial = depth; m.castShadow = level.shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.thing = 0.5; m.name = walking ? 'crowd-walking' : 'crowd-standing';
    if (walking) { m.frustumCulled = false; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); let lo = 1e9, hi = -1e9; for (let i = 2; i < routes.data.length; i += 4) { lo = Math.min(lo, routes.data[i]); hi = Math.max(hi, routes.data[i]); } g.boundingBox = new THREE.Box3(new THREE.Vector3(-5e3, lo, -5e3), new THREE.Vector3(5e3, hi + 2.2, 5e3)); } else { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const i of list) b.expandByPoint(v.set(iP[i * 4], iP[i * 4 + 1] + 1, iP[i * 4 + 2])); g.boundingBox = b.expandByScalar(1.6); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); }
    group.add(m); meshes.push(m); return m;
  }
  function build() {
    const cells = new Map(); for (let i = 0; i < n; i++) { if (iK[i * 4 + 2] & 1) { walkers.push(i); continue; } const x = iP[i * 4], y = -iP[i * 4 + 2], k = gk(x, y), c = Math.floor(x / 256) + ',' + Math.floor(y / 256); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(i); }
    for (const l of cells.values()) batch(l, false); if (walkers.length) wmesh = batch(walkers, true); return api;
  }

  // ---- who is near: records for src/crowd.js, made when somebody comes close and dropped when they leave
  const live = new Map(), out = [], o4 = [0, 0, 0, 0, false], hist = new Uint32Array(256); let clock = 0, reach = level.reach, lx = 1e9, ly = 0;
  // whom this one looks at: the others of the party on the way, those within reach when standing
  const eyeOf = (i) => iQ[i * 4 + 3] * (all[av[i]].child ? 1.1 : 1.62);
  function look1(i, P) {
    const a = i * 4, l = [], u = (iR[a + 3] * 0.618 + i * 0.137) % 1;
    if (P.w) { const at = (j) => { const b = j * 4; where(routes, iP[b], iP[b + 1], iP[b + 2] + iP[b + 3] * kit.uT.value, iQ[b], o4); return { x: o4[0], y: o4[1], h: o4[3], eye: eyeOf(j) }; }; for (let j = Math.max(0, i - 8); j < Math.min(n, i + 9); j++) if (j !== i && lead[j] === lead[i]) l.push(at(j)); return gaze(Object.assign(at(i), { act: P.act }), l, u); }
    for (let x = P.x - CELLN; x < P.x + CELLN * 1.5; x += CELLN) for (let y = P.y - CELLN; y < P.y + CELLN * 1.5; y += CELLN) for (const j of grid.get(gk(x, y)) || []) if (j !== i && Math.abs(iP[j * 4] - P.x) < 2.6 && Math.abs(iP[j * 4 + 2] + P.y) < 2.6) l.push({ x: iP[j * 4], y: -iP[j * 4 + 2], eye: eyeOf(j) }); return gaze({ x: P.x, y: P.y, h: P.h, act: P.act, eye: eyeOf(i), at: drawn.get(i) }, l, u);
  }
  function record(i) {
    let P = live.get(i); if (P) return P; const A = all[av[i]], C = clip(i), a = i * 4, walking = !!(iK[a + 2] & 1), held = own.get(i);
    P = held || {}; Object.assign(P, { i, av: A, act: NAMES[act[i]], s: iQ[a + 3], wide: 0.95 + ((iK[a + 3] - 90) / 140) * 0.17, clip: C, row: C.row, frames: C.frames, hat: (iR[a + 2] & 31) % 30 /* 30: the cap of a guard, part of the body */, prop: PROP[NAMES[act[i]]] || 0, look: iR[a] | (iR[a + 1] & 7) << 8, tone: 0.84 + iR[a + 3] / 255 * 0.24, face: idOf(kit, A, iR[a + 1] >> 3), specs: specsOf(A, iR[a] | (iR[a + 1] & 7) << 8, iR[a + 3]), lod: -1, old: -1, fade: 1 });
    if (walking) { P.w = P.w || {}; P.speed = P.w.speed = iP[a + 3]; const k = C.frames / (C.strides || 1); P.rate = iQ[a + 1] * k; P.phase = (iQ[a + 2] - (loaded(i) ? 0 : stepOf(A, C))) * k + (i % (C.strides || 1)) * k; P.phase -= Math.floor(P.phase / C.frames) * C.frames; P.lane = iQ[a]; P.rate0 = P.rate; P.home = P.lane; P.slow = 1; P.wait = 0; } else { P.x = iP[a]; P.y = -iP[a + 2]; P.h = iP[a + 3]; P.z = iP[a + 1] - lift[i]; P.up = lift[i]; if (SYNC.has(P.act)) { P.rate = C.fps; P.phase = iQ[a + 1] * C.frames; } else { P.rate = C.fps * (0.92 + iQ[a + 1] * 0.16); P.phase = iQ[a + 1] * 997 % C.frames; } }
    P.gaze = look1(i, P); live.set(i, P); return P;
  }
  const put = (P) => { const a = P.i * 4; where(routes, iP[a], iP[a + 1], iP[a + 2] + iP[a + 3] * kit.uT.value, P.lane, o4); P.x = o4[0]; P.y = o4[1]; P.h = o4[3]; P.gone = o4[4];
    // feet on what lies under this very lane, not under the middle of the walk; asked again every 12 cm, and a kerb or a step is taken within a stride
    if (P.lod > 2 || !(P.lod >= 0)) { P.z = P.tz = o4[2]; P.zx = 1e9; return; } if ((P.x - P.zx) ** 2 + (P.y - P.zy) ** 2 > 0.0144) { const far = P.zx > 1e8 || (P.x - P.zx) ** 2 + (P.y - P.zy) ** 2 > 4; P.zx = P.x; P.zy = P.y; P.tz = SURF.feet(P.x + Math.sin(P.h) * 0.06, P.y - Math.cos(P.h) * 0.06, P.h); if (far) P.z = P.tz; }
    const dz = P.tz - P.z, m = Math.max(0.008, Math.abs(dz) * 0.2); P.z += dz > m ? m : dz < -m ? -m : dz; };
  // walkers who may be near: a slice of everybody each frame, so that no frame looks at all of them (except after a jump)
  const around = new Set(), xy = [0, 0]; let turn = 0;
  const spot = (i, t) => { const a = i * 4; let s = (iP[a + 2] + iP[a + 3] * t) % iP[a + 1]; if (s < 0) s += iP[a + 1]; const q = (iP[a] + (s | 0)) * 4; xy[0] = routes.data[q]; xy[1] = routes.data[q + 1]; };
  function look(cx, cy, from, to) { const R = level.reach + 11 + widest, t = kit.uT.value; for (let j = from; j < to; j++) { const i = walkers[j]; spot(i, t); if (Math.abs(xy[0] - cx) < R && Math.abs(xy[1] - cy) < R) around.add(i); else around.delete(i); } }
  function near(cx, cy, up = 0) { // everybody within reach; when that is more than `most`, the reach shrinks and the cards begin nearer
    clock++; out.length = 0; hist.fill(0); const top = Math.sqrt(Math.max(0, level.reach ** 2 - up * up)), R = top + 2, R2 = R * R, t = kit.uT.value, want = Math.min(R, reach + 5), w2 = want * want;
    const see = (i, x, y) => { const d2 = (x - cx) ** 2 + (y - cy) ** 2; if (d2 > R2) return; hist[Math.min(255, d2 / R2 * 255) | 0]++; if (d2 < w2) { const P = record(i); P.seen = clock; if (P.w) put(P); if (!P.gone) out.push(P); } };
    for (let x = cx - R; x < cx + R + CELLN; x += CELLN) for (let y = cy - R; y < cy + R + CELLN; y += CELLN) { const l = grid.get(gk(x, y)); if (l) for (const i of l) see(i, iP[i * 4], -iP[i * 4 + 2]); }
    if (Math.hypot(cx - lx, cy - ly) > 12) look(cx, cy, 0, walkers.length); for (const i of around) { const a = i * 4; where(routes, iP[a], iP[a + 1], iP[a + 2] + iP[a + 3] * t, iQ[a], o4); see(i, o4[0], o4[1]); }
    let c = 0, k = 0; while (k < 256 && c + hist[k] <= level.most) c += hist[k++]; const aim = Math.min(top, Math.sqrt(k / 255) * R); /* from high up nobody is near */ reach = aim < reach ? Math.max(aim, reach * 0.8) : Math.min(aim, reach + 1.5); if (Math.hypot(cx - lx, cy - ly) > 12) reach = aim; lx = cx; ly = cy;
    cut.z = reach; cut.w = Math.max(3, reach * 0.12); if (top < 1) cut.z = -9; drop(); return out;
  }
  // what a body has done differently goes back into its card: pauses, the lane, the foot it is on. Done as soon as it is out of the way of others, well before the card shows
  function tell(P) { const j = slot[P.i], i = P.i * 4, G = wmesh.geometry.attributes, k = P.frames / (P.clip.strides || 1), t = kit.uT.value, z = (t * P.rate + P.phase) / k + (loaded(P.i) ? 0 : stepOf(P.av, P.clip)) - t * iQ[i + 1]; iQ[i + 2] = z - Math.floor(z); iQ[i] = P.lane; G.iP.array[j * 4 + 2] = iP[i + 2]; G.iQ.array[j * 4] = P.lane; G.iQ.array[j * 4 + 2] = iQ[i + 2]; G.iP.addUpdateRange(j * 4, 4); G.iQ.addUpdateRange(j * 4, 4); G.iP.needsUpdate = G.iQ.needsUpdate = true; P.moved = false; }
  // the clip and frame of the card, on this person's own bones, as iA: src/crowd.js hands it on, src/avatars.js goes over to it on the last metres
  function join(P, out, o) { const { C, frame } = cardPose(P.av.anim.clips, iK[P.i * 4 + 1], 0, 4, true), k = P.frames / (P.clip.strides || 1); out[o] = C.row; out[o + 1] = C.frames; out[o + 1] += 1000 * sheet.lay.half * 2; if (P.w) { const c = C.frames / k, f = P.phase * c + (loaded(P.i) ? 0 : stepOf(P.av, P.clip)) * C.frames; out[o + 2] = P.rate * c; out[o + 3] = f - Math.floor(f / C.frames) * C.frames; } else { out[o + 2] = 0; out[o + 3] = frame; } }
  function drop() { for (const [i, P] of live) { const gone = P.seen !== clock; if (P.w && P.moved && wmesh && (gone || (!P.busy && P.slow === 1))) tell(P); if (gone) live.delete(i); } }
  // The few within 18 m step aside, or let the other pass when there is no room; a party does so as one. A stop is taken with both feet down, and the
  // stride slows with the walk, so feet stay where they are put. A pause is taken off the walk itself: nobody has to catch up, but for the few
  // centimetres by which companions stopped apart.
  const close = []; let tick = 0;
  function pace(P, v) { const t = kit.uT.value, r = P.rate0 * v, f = P.phase + t * (P.rate - r); P.phase = f - Math.floor(f / P.frames) * P.frames; P.rate = r; P.slow = v; P.retimed = P.moved = true; }
  function step(dt, cx, cy, me) {
    cut.x = cx; cut.y = -cy; close.length = 0; tick++; { const k = Math.ceil(walkers.length / 16); look(cx, cy, Math.min(walkers.length, turn * k), Math.min(walkers.length, (turn + 1) * k)); turn = (turn + 1) % 16; }
    for (const P of out) { if (P.eng) continue; if (P.w) { if (P.slow < 1) iP[P.i * 4 + 2] -= P.speed * dt * (1 - P.slow); put(P); } if ((P.x - cx) ** 2 + (P.y - cy) ** 2 < 324) close.push(P); else if (P.busy) { if (P.slow < 1) pace(P, Math.min(1, P.slow + dt * 2)); else P.busy = false; } }
    for (const P of close) {
      if (!P.w) continue; P.busy = true; const s = Math.sin(P.h), c = Math.cos(P.h), L = lead[P.i]; let push = 0, slow = 1; if (told[L] !== tick) { told[L] = tick; slowly[L] = 1; aside[L] = 0; }
      const meet = (x, y, r, theirs) => { const dx = x - P.x, dy = y - P.y, ahead = dx * s - dy * c, side = dx * c + dy * s; if (ahead < -0.3 || ahead > 2.6 || Math.abs(side) > r) return; const k = (1 - Math.abs(side) / r) * (1 - Math.max(0, ahead) / 2.6); push += (side > 0 || (side === 0 && theirs) ? -1 : 1) * k * 2.2; if (theirs && ahead > 0 && ahead < 0.85 && Math.abs(side) < 0.4) slow = 0; }; // of two in each other's way one waits
      if (me && me.level == null) meet(me.x, me.y, 0.95, true); for (const O of close) if (O !== P && lead[O.i] !== L) meet(O.x, O.y, 0.75, O.i > P.i);
      slowly[L] = Math.min(slowly[L], slow); if (Math.abs(push) > Math.abs(aside[L])) aside[L] = push;
    }
    for (const P of close) {
      if (!P.w) continue; const L = lead[P.i], a = P.i * 4; let stop = slowly[L] < 0.5; if (P.slow === 0) P.wait += dt; else if (P.wait > 0 && !stop) P.wait = 0; if (P.wait > 2.5) { stop = false; if ((P.wait += dt) > 4.5) P.wait = 0; } // long enough: walk round
      const push = Math.max(-1, Math.min(1, (P.home - P.lane) * 0.5 + aside[L])) * P.slow, l = Math.max(-0.4, Math.min(Math.max(2.4, P.home + 0.8), P.lane + push * dt)); if (Math.abs(l - P.lane) > 1e-5) { P.lane = l; P.moved = true; }
      if (stop && P.slow > 0) { const k = P.frames / (P.clip.strides || 1) / 2, f = (kit.uT.value * P.rate + P.phase) / k, e = Math.abs(f - Math.round(f)); pace(P, P.slow <= 0.4 && e < 0.06 ? 0 : Math.max(0.35, P.slow - dt * 2.5)); } else if (!stop && P.slow < 1) pace(P, Math.min(1, P.slow + dt * 2));
      if (P.slow === 1 && L !== P.i && live.get(L)?.slow === 1) { const d = iP[L * 4 + 2] - behind[P.i] - iP[a + 2]; if (Math.abs(d) > 0.004 && Math.abs(d) < 3) { iP[a + 2] += Math.max(-0.08 * dt, Math.min(0.08 * dt, d)); P.moved = true; } }
    }
  }
  // for tests: where the people with this act are now
  function find(name) { const l = [], k = NAMES.indexOf(name); for (let i = 0; i < n; i++) if (act[i] === k) { const a = i * 4; if (iK[a + 2] & 1) { where(routes, iP[a], iP[a + 1], iP[a + 2] + iP[a + 3] * kit.uT.value, iQ[a], o4); if (!o4[4]) l.push([...o4.slice(0, 2), o4[3], i]); } else l.push([iP[a], -iP[a + 2], iP[a + 3], i]); } return l; }
  // is anybody on line `base` between a and b metres (for src/traffic.js)
  const online = new Map(); function anyone(base, len, a, b) { if (!online.size) for (const i of walkers) { const k = iP[i * 4]; if (!online.has(k)) online.set(k, []); online.get(k).push(i); } const t = kit.uT.value, w = b - a; for (const i of online.get(base) || []) { const s = (iP[i * 4 + 2] + iP[i * 4 + 3] * t - a) % len; if ((s < 0 ? s + len : s) < w) return true; } return false; }
  // for tests: where everybody's soles are; near: as the bodies around the camera stand, otherwise as the cards do
  function* soles(near = true) { for (let i = 0; i < n; i++) { const a = i * 4; if (iK[a + 2] & 1) { where(routes, iP[a], iP[a + 1], iP[a + 2] + iP[a + 3] * kit.uT.value, iQ[a], o4); if (!o4[4]) yield { x: o4[0], y: o4[1], z: near ? SURF.feet(o4[0] + Math.sin(o4[3]) * 0.06, o4[1] - Math.cos(o4[3]) * 0.06, o4[3]) : o4[2], h: o4[3], w: 1, up: 0 }; } else yield { x: iP[a], y: -iP[a + 2], z: iP[a + 1] - lift[i], h: iP[a + 3], w: 0, sit: isSit(NAMES[act[i]]), up: lift[i] }; } }
  // for tests: the picture somebody's card shows now, as cwPlace() finds it: pose, stride, the figure it was taken of
  const picture = (i) => { const a = i * 4, t = kit.uT.value, w = iK[a + 2] & 1, k = iK[a + 1], q = iQ[a + 1]; let pose = k; if (!w && Math.hypot(iP[a] - cut.x, iP[a + 2] - cut.y) >= cut.z + 9) { if (k < 1.5 && Math.sin(t * 0.23 + q * 40) > 0.8) pose = 1 - k; else if (k > 3.5 && k < 5.5 && Math.sin(t * 0.5 + q * 40) > 0.2) pose = 9 - k; } return { pose, half: sheet.lay.half, stride: w ? t * q + iQ[a + 2] : 0, body: sheet.bodies[iK[a]], wide: iK[a + 3] / 1500 + 0.9 }; };
  const dye = (name, c) => { const i = all.findIndex((a) => a.name === name), v = U.uPhoto.value[i * 5 + 3]; if (c) v.set(c[0] / HAIR, c[1] / HAIR, c[2] / HAIR); else v.copy(hairOf(all[i])).multiplyScalar(1 / HAIR); U.uAge.value[i].x = c ? -1 : was[i]; }; // another hair colour for one of the kit (tools/shadowfit.js)
  const api = { dye, join, picture, soles, out, find, anyone, stand, walk, build, near, step, group, sheet, live, uniforms: U, get count() { return n; }, get walking() { return walkers.length; }, get reach() { return reach; }, level, bytes: () => ({ people: n * 40, routes: rt.image.width * rt.image.height * 16, sheet: sheet.bytes, shade: shade?.bytes || 0 }) };
  if (level.small) kit.letGo?.(renderer, 'campus');
  return api;
}
