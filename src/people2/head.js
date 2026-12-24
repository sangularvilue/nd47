// The campus people's own heads (assets/people, assets/faces: Microsoft Rocketbox, MIT) on the new bodies. A head keeps its mesh, textures and
// face shader (gaze, blinking, pores); only the bones that carry it are ours. One instanced draw per head, nothing extra to download.
import * as THREE from 'three';
import { patch } from '../materials.js';
import { peopleShader, depthMaterial } from '../avatars.js';
import { crowdPatch, faceDepth } from '../extras/faces.js';

// A: an avatar of loadKit() after enhancePeople(); P: a body of loadPerson(); hat: tuck the hair under it
export function makeHead(A, P, hat, talk = null, bare = false, campus = false) { // hat: which kind (or true for the one the body was made with); talk: animation rows during which this person speaks, speaks, laughs; bare: without its own hair cards (another style is worn, people2/extras.js)
  const H = { ...P.H.head, rim: P.H.head.rims?.[hat] || P.H.head.rim, tail: P.H.head.tails ? P.H.head.tails[A.name] || null : P.H.head.tail }, s = H.scale, [tx, ty, tz] = H.shift, k = A.attrs.aK.array, src = A.attrs.position.array, pos = new Float32Array(src), c = A.u.uSkC.value, r = A.u.uSkR.value;
  // below the collar nothing shows: drop it, so it cannot come through the cloth
  const inTail = (i) => hat && H.tail && src[i * 3 + 1] > c.y + r.y * 0.6 && Math.hypot((src[i * 3] - c.x) / r.x, (src[i * 3 + 1] - c.y) / r.y, Math.max(0, src[i * 3 + 2] - c.z) / r.z) > H.tail[2];
  const low = H.cut, ln = H.line, cut = (i) => (ln ? src[i * 3 + 2] < ln[0] + 0.005 + ln[1] * (src[i * 3 + 1] - ln[2]) : src[i * 3 + 2] < low), pick = (lod) => { const ix = []; for (let i = 0; i < lod.length; i += 3) { const a = lod[i], b = lod[i + 1], d = lod[i + 2]; if (campus && k[a * 4] > 2 && (k[a * 4 + 1] === 3 || k[a * 4 + 1] === 4 || k[a * 4 + 1] > 9)) { ix.push(a, b, d); continue; } if (k[a * 4] < 1 || k[a * 4] > (bare ? 1 : 2) || k[a * 4] === 1 && cut(a) && cut(b) && cut(d)) continue; if (k[a * 4] === 1 && (inTail(a) !== inTail(b) || inTail(b) !== inTail(d))) continue; ix.push(a, b, d); } return ix; }; let ix = pick(A.lods[0]), far = pick(A.lods[1]), at = A.attrs;
  if (hat) tuck(pos, c, r, H.rim, H.tail);
  if (ln) for (let i = 0; i < pos.length; i += 3) { if (k[i / 3 * 4] !== 1) continue; const h = pos[i + 2] - ln[0] - ln[1] * (pos[i + 1] - ln[2]), t = Math.min(1, Math.max(0, (0.014 - h) / 0.024)), y0 = ln[2] + 0.055, q = Math.hypot(pos[i], pos[i + 1] - y0); if (t > 0 && q > 0.03) { const f = 1 - 0.012 * t * t * (3 - 2 * t) / q; pos[i] *= f; pos[i + 1] = y0 + (pos[i + 1] - y0) * f; } } // draw the neck in where it goes into the collar
  if (campus) for (let i = 0; i < pos.length; i += 3) { if (k[i / 3 * 4] !== 1) continue; const t = Math.min(1, Math.max(0, (H.collar[0] + 0.045 - pos[i + 2]) / 0.05)), y0 = -0.012 - ty, q = Math.hypot(pos[i], pos[i + 1] - y0); if (t > 0 && q > 0.03) { const f = 1 - 0.009 * t * t * (3 - 2 * t) / q; pos[i] *= f; pos[i + 1] = y0 + (pos[i + 1] - y0) * f; } }
  let P3 = pos; if (ln) { const e = apron(A, pos, ix, ln, c); at = e.at; P3 = e.pos; ix = e.ix; }
  const g = new THREE.InstancedBufferGeometry(); for (const n in at) g.setAttribute(n, at[n]); g.setAttribute('position', new THREE.BufferAttribute(P3, 3)); g.setIndex(ix);
  const gFar = new THREE.InstancedBufferGeometry(); for (const n in g.attributes) gFar.setAttribute(n, g.attributes[n]); gFar.setIndex(far);
  // campus: the body is on the campus skeleton (near.js), so the head keeps its own animation and carries what the hands hold
  // our bone matrices (y up) times where the head sits in our rest pose (z up in the head's own file)
  const T = P.u.tAnim.value; let tA = campus ? A.u.tAnim.value : T.headRows; if (!tA) { const rows = T.image.height, B = 30, out = new Float32Array(rows * B * 12), a = T.image.data, w = T.image.width * 4, fit = new THREE.Matrix4().set(s, 0, 0, tx, 0, 0, s, tz, 0, -s, 0, -ty, 0, 0, 0, 1), M = new THREE.Matrix4();
  for (let y = 0; y < rows; y++) for (let b = 0; b < B; b++) { const o = y * w + H.bones[b === 5 ? 2 : b === 4 ? 1 : 0] * 12, q = (y * B + b) * 12; M.set(...a.subarray(o, o + 12), 0, 0, 0, 1).multiply(fit); const e = M.elements; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) out[q + i * 4 + j] = e[j * 4 + i]; }
  tA = T.headRows = new THREE.DataTexture(out, B * 3, rows, THREE.RGBAFormat, THREE.FloatType); tA.needsUpdate = true; }
  const u = { ...A.u, uArm: { value: new THREE.Vector2(...(A.slim || [0, 0])) }, tAnim: { value: tA }, uSunIn: A.face.uSunW }, m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }); m.shadowSide = THREE.DoubleSide;
  patch(m, 'crowd0', (sh) => peopleShader(sh, u)); patch(m, 'faces', (sh) => crowdPatch(sh, campus ? A.face : { ...A.face, uTalk: { value: new THREE.Vector4(...(talk || [-9, -9, -9]), 0) } }, false));
  // soft shade where the neck goes into the collar and under the edge of a hat (the bodies carry the same thing baked)
  const uN = { value: new THREE.Vector4(H.collar[0], H.collar[1], hat ? H.rim[0] : 9, H.rim[1]) }, uE = { value: H.eyeY };
  patch(m, 'neck', (sh) => { sh.uniforms.uNeck = uN; sh.uniforms.uEyeY = uE; const at = '#include <lights_fragment_end>'; if (!sh.fragmentShader.includes(at)) console.warn('people2: no hook for the neck'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => '#include <common>\nuniform vec4 uNeck; uniform float uEyeY;')
    .replace(at, () => at + '\n{ float cz = mix(uNeck.x, uNeck.y, smoothstep(uEyeY - 0.03, uEyeY + 0.11, vCp.y)), nk = smoothstep(cz - 0.035, cz + 0.045, vCp.z), ht = 1.0 - smoothstep(-0.035, 0.0, vCp.z - (uNeck.z - uNeck.w * clamp(vCp.y - uEyeY, -0.06, 0.2))); vec3 k = pow(vec3(mix(0.12, 1.0, nk) * mix(0.45, 1.0, ht)), vec3(0.8, 1.0, 1.05)); reflectedLight.indirectDiffuse *= k; reflectedLight.indirectSpecular *= k; reflectedLight.directDiffuse *= mix(0.35, 1.0, nk); }'); });
  // hands take the colour of the face
  const skin = P.look?.skin ? new THREE.Vector3(...(P.look.skin.toArray?.() ?? P.look.skin)) : A.face.uSkin.value;
  P.u.uHand.value.set(...skin.toArray().map((v, i) => v / H.hand[i])); P.u.uSkinG.value = skin.y; P.u.uRed.value = Math.pow(Math.min(1, 2 * skin.y / skin.x), 0.8);
  const dm = faceDepth(depthMaterial(u, false), A.face); if (campus) for (const q of [m, dm]) q.defines = { ...q.defines, CW_SLIM: 1 };
  return { g, gFar, mat: m, depth: dm, tris: ix.length / 3 };
}
// hair above the rim goes inside the skull; a pony tail slides down to come out below the rim
function tuck(pos, c, r, rim, tail) {
  for (let i = 0; i < pos.length; i += 3) { let x = pos[i], y = pos[i + 1], z = pos[i + 2]; const e = Math.hypot((x - c.x) / r.x, (y - c.y) / r.y, Math.max(0, z - c.z) / r.z); // below the middle of the skull the neck does not count
    if (tail && y > c.y + r.y * 0.6 && e > tail[2]) { y += tail[0]; z += tail[1]; }
    const h = z - (rim[0] - rim[1] * Math.min(0.2, Math.max(-0.06, y - rim[2]))), l = Math.hypot((x - c.x) / r.x, (y - c.y) / r.y, (z - c.z) / r.z);
    if (h > -0.012 && l > 0.96) { const t = Math.min(1, (h + 0.012) / 0.012), f = 1 + (0.96 / l - 1) * t; x = c.x + (x - c.x) * f; y = c.y + (y - c.y) * f; z = c.z + (z - c.z) * f; }
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; }
}
// Some necks end above the neckline of our clothes: carry their lower edge down inside the collar
function apron(A, pos, ix, ln, c) {
  const k = A.attrs.aK.array, edge = new Map(), at = (i) => pos[i * 3] + ',' + pos[i * 3 + 1] + ',' + pos[i * 3 + 2], h = (i) => pos[i * 3 + 2] - (ln[0] + ln[1] * (pos[i * 3 + 1] - ln[2])), n0 = pos.length / 3, map = new Map(), add = [], out = [...ix];
  for (let i = 0; i < ix.length; i += 3) { if (k[ix[i] * 4] !== 1) continue; for (let j = 0; j < 3; j++) { const a = ix[i + j], b = ix[i + (j + 1) % 3], p = at(a), q = at(b); if (!edge.delete(q + '|' + p)) edge.set(p + '|' + q, [a, b]); } }
  const down = (i) => { if (!map.has(i)) { map.set(i, n0 + add.length); add.push(i); } return map.get(i); };
  for (const [a, b] of edge.values()) if (h(a) < 0.055 && h(b) < 0.055 && Math.min(h(a), h(b)) > -0.03) { const x = down(a), y = down(b); out.push(b, a, x, b, x, y); }
  if (!add.length) return { at: A.attrs, pos, ix }; const o = {}; for (const n in A.attrs) { const t = A.attrs[n], z = t.itemSize, a = new t.array.constructor(t.array.length + add.length * z); a.set(t.array); add.forEach((v, i) => a.set(t.array.subarray(v * z, v * z + z), (n0 + i) * z)); o[n] = new THREE.BufferAttribute(a, z, t.normalized); }
  const P = new Float32Array(pos.length + add.length * 3); P.set(pos); add.forEach((v, i) => { const x = pos[v * 3], y = pos[v * 3 + 1]; P.set([x * 0.90, y + (ln[2] + 0.055 - y) * 0.10, Math.min(pos[v * 3 + 2], ln[0] + ln[1] * (y - ln[2]) - 0.022)], (n0 + i) * 3); }); return { at: o, pos: P, ix: out };
}
