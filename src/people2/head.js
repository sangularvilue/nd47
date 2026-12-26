// The campus people's own heads (assets/people, assets/faces: Microsoft Rocketbox, MIT) on the new bodies. A head keeps its mesh, textures and
// face shader (gaze, blinking, pores); only the bones that carry it are ours. One instanced draw per head, nothing extra to download.
import * as THREE from 'three';
import { patch } from '../materials.js';
import { peopleShader, depthMaterial } from '../avatars.js';
import { crowdPatch, faceDepth } from '../extras/faces.js';

// A: an avatar of loadKit() after enhancePeople(); P: a body of loadPerson(); hat: tuck the hair under it
// bare: without its own hair cards (another style is worn, people2/extras.js)
export function makeHead(A, P, hat, bare = false) {
  const H = P.H.head, s = H.scale, [tx, ty, tz] = H.shift, k = A.attrs.aK.array, src = A.attrs.position.array, pos = new Float32Array(src), c = A.u.uSkC.value, r = A.u.uSkR.value;
  // below the collar nothing shows: drop it, so it cannot come through the cloth
  const inTail = (i) => hat && H.tail && src[i * 3 + 1] > c.y + r.y * 0.6 && Math.hypot((src[i * 3] - c.x) / r.x, (src[i * 3 + 1] - c.y) / r.y, Math.max(0, src[i * 3 + 2] - c.z) / r.z) > H.tail[2];
  const low = H.cut, lod = A.lods[0], ix = []; for (let i = 0; i < lod.length; i += 3) { const a = lod[i], b = lod[i + 1], d = lod[i + 2]; if (k[a * 4] < 1 || k[a * 4] > (bare ? 1 : 2) || Math.max(src[a * 3 + 2], src[b * 3 + 2], src[d * 3 + 2]) < low && k[a * 4] === 1) continue; if (k[a * 4] === 1 && (inTail(a) !== inTail(b) || inTail(b) !== inTail(d))) continue; ix.push(a, b, d); }
  if (hat) tuck(pos, c, r, H.rim, H.tail);
  const g = new THREE.InstancedBufferGeometry(); for (const n in A.attrs) g.setAttribute(n, A.attrs[n]); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix);
  const tA = P.headRows ?? bakedRows(P.u.tAnim.value, H, s, tx, ty, tz);
  // The full crowd shader declares a hat texture array even for this cut
  // head. Give that sampler a typed empty binding if hats were skipped.
  const u = { ...A.u, tFold: A.u.tFold ?? { value: null }, tAnim: { value: tA }, uSunIn: A.face.uSunW }, m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }); m.shadowSide = THREE.DoubleSide;
  patch(m, 'crowd0', (sh) => peopleShader(sh, u)); patch(m, 'faces', (sh) => crowdPatch(sh, { ...A.face, uTalk: { value: new THREE.Vector4(-9, -9, -9, 0) } }, false));
  // soft shade where the neck goes into the collar and under the edge of a hat (the bodies carry the same thing baked)
  const uN = { value: new THREE.Vector4(H.collar[0], H.collar[1], hat ? H.rim[0] : 9, H.rim[1]) }, uE = { value: H.eyeY };
  patch(m, 'neck', (sh) => { sh.uniforms.uNeck = uN; sh.uniforms.uEyeY = uE; const at = '#include <lights_fragment_end>'; if (!sh.fragmentShader.includes(at)) console.warn('people2: no hook for the neck'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => '#include <common>\nuniform vec4 uNeck; uniform float uEyeY;')
    .replace(at, () => at + '\n{ float cz = mix(uNeck.x, uNeck.y, smoothstep(uEyeY - 0.03, uEyeY + 0.11, vCp.y)), nk = smoothstep(cz - 0.035, cz + 0.045, vCp.z), ht = 1.0 - smoothstep(-0.035, 0.0, vCp.z - (uNeck.z - uNeck.w * clamp(vCp.y - uEyeY, -0.06, 0.2))); vec3 k = pow(vec3(mix(0.12, 1.0, nk) * mix(0.45, 1.0, ht)), vec3(0.8, 1.0, 1.05)); reflectedLight.indirectDiffuse *= k; reflectedLight.indirectSpecular *= k; reflectedLight.directDiffuse *= mix(0.35, 1.0, nk); }'); });
  // hands take the colour of the face
  const sk = P.look?.skin || A.face.uSkin.value.toArray(); P.u.uHand.value.set(...sk.map((v, i) => v / H.hand[i])); P.u.uSkinG.value = sk[1]; P.u.uRed.value = Math.pow(Math.min(1, 2 * sk[1] / sk[0]), 0.8);
  return { g, mat: m, depth: faceDepth(depthMaterial(u, false), A.face), tris: ix.length / 3 };
}
// hair above the rim goes inside the skull; a pony tail slides down to come out below the rim
function tuck(pos, c, r, rim, tail) {
  for (let i = 0; i < pos.length; i += 3) { let x = pos[i], y = pos[i + 1], z = pos[i + 2]; const e = Math.hypot((x - c.x) / r.x, (y - c.y) / r.y, Math.max(0, z - c.z) / r.z); // below the middle of the skull the neck does not count
    if (tail && y > c.y + r.y * 0.6 && e > tail[2]) { y += tail[0]; z += tail[1]; }
    const h = z - (rim[0] - rim[1] * Math.min(0.2, Math.max(-0.06, y - rim[2]))), l = Math.hypot((x - c.x) / r.x, (y - c.y) / r.y, (z - c.z) / r.z);
    if (h > -0.012 && l > 0.96) { const t = Math.min(1, (h + 0.012) / 0.012), f = 1 + (0.96 / l - 1) * t; x = c.x + (x - c.x) * f; y = c.y + (y - c.y) * f; z = c.z + (z - c.z) * f; }
    pos[i] = x; pos[i + 1] = y; pos[i + 2] = z; }
}

function bakedRows(T, H, s, tx, ty, tz) {
  // our bone matrices (y up) times where the head sits in our rest pose (z up in the head's own file)
  const rows = T.image.height, B = 30, out = new Float32Array(rows * B * 12), a = T.image.data, w = T.image.width * 4, fit = new THREE.Matrix4().set(s, 0, 0, tx, 0, 0, s, tz, 0, -s, 0, -ty, 0, 0, 0, 1), M = new THREE.Matrix4();
  for (let y = 0; y < rows; y++) for (let b = 0; b < B; b++) { const o = y * w + H.bones[b === 5 ? 2 : b === 4 ? 1 : 0] * 12, q = (y * B + b) * 12; M.set(...a.subarray(o, o + 12), 0, 0, 0, 1).multiply(fit); const e = M.elements; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) out[q + i * 4 + j] = e[j * 4 + i]; }
  const tA = new THREE.DataTexture(out, B * 3, rows, THREE.RGBAFormat, THREE.FloatType); tA.needsUpdate = true;
  return tA;
}
