// The people close to the camera (src/crowd.js): the mixed wardrobe on the campus's own skeleton. A dressed body is put once into the rest pose of the
// campus people, limb by limb, and from then on every clip, hand-held thing, fade and generated face of the crowd works for it unchanged.
// A look = one head with one set of clothes, two instanced draws (body; head with whatever the hands hold); colours, face and skin differ from person to person.
import * as THREE from 'three';
import { loadWardrobe, person, palette } from './wardrobe.js';
import { faceData } from './extras.js';
import { paint, rng, PALROWS } from './outfit.js';
import { personMaterial, personDepth } from './material.js';
import { WARD } from './clothes.js';
import { SRC, joints } from './clips.js';
import { loadFabrics } from '../extras/clothing/fabric.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), zup = (p) => V(p[0], -p[2], p[1]);
const turn = (a, b) => new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
const frame = (x, y) => { x = x.clone().normalize(); y = y.clone().addScaledVector(x, -y.dot(x)).normalize(); return M4().makeBasis(x, y, x.clone().cross(y)); };
// p -> to + turn (stretched by k along d) (p - from)
const about = (from, to, q, d, k = 1) => { const n = d ? d.clone().normalize() : V(), s = k - 1, S = M4().set(1 + s * n.x * n.x, s * n.x * n.y, s * n.x * n.z, 0, s * n.y * n.x, 1 + s * n.y * n.y, s * n.y * n.z, 0, s * n.z * n.x, s * n.z * n.y, 1 + s * n.z * n.z, 0, 0, 0, 0, 1); return M4().makeTranslation(to.x, to.y, to.z).multiply(M4().makeRotationFromQuaternion(q)).multiply(S).multiply(M4().makeTranslation(-from.x, -from.y, -from.z)); };

// where the joints of a build are: the point both bones agree on in every row of its own small animation, near the joints of the plain build
function ownJoints(W, full, rig) {
  const an = W.anim[full], a = an.tex.image.data, w = an.tex.image.width * 4, k = an.eye[1] / W.H.anim[W.sex].eye[1];
  return rig.names.map((_, b) => { const h = rig.head[b], g = V(h[0], h[2] * k, -h[1]), p = rig.parent[b]; if (p < 0 || !full.includes('_')) return V(h[0], h[1], h[2]); const L = 0.02 * an.rows, m = [L, 0, 0, 0, L, 0, 0, 0, L], r = [g.x * L, g.y * L, g.z * L];
    for (let y = 0; y < an.rows; y++) { const o = y * w + b * 12, q = y * w + p * 12; for (let i = 0; i < 3; i++) { const d = [0, 1, 2].map((c) => a[q + i * 4 + c] - a[o + i * 4 + c]), t = a[o + i * 4 + 3] - a[q + i * 4 + 3]; for (let j = 0; j < 3; j++) { r[j] += d[j] * t; for (let c = 0; c < 3; c++) m[j * 3 + c] += d[j] * d[c]; } } }
    const s = V(...r).applyMatrix3(new THREE.Matrix3().set(...m).invert()); return V(s.x, -s.z, s.y); });
}
// our rest pose -> the rest pose of the campus skeleton, one matrix per bone (both z up)
export function carry(W, full, rig, A, seat) {
  const S = joints(A), H = ownJoints(W, full, rig), at = (b) => rig.names.indexOf(b), h = (b) => H[at(b)], s = (b) => S[SRC.indexOf(b)], d = (f, a, b) => f(b).clone().sub(f(a)), out = {}, I = new THREE.Quaternion(), len = (a, b) => d(s, a, b).length() / d(h, a, b).length();
  const head = M4().makeTranslation(-seat.shift[0], -seat.shift[1], -seat.shift[2]), hip = (f) => f('thigh_l').clone().add(f('thigh_r')).multiplyScalar(0.5), h0 = hip(h), h1 = h('neck_01'), s0 = hip(s), s1 = h1.clone().applyMatrix4(head);
  if (!A.said) { A.said = 1; carry.log?.push([A.name, full, 'shoulder', s('upperarm_l').x.toFixed(3), h('upperarm_l').x.toFixed(3), 'hip', s('thigh_l').x.toFixed(3), h('thigh_l').x.toFixed(3), 'neck z', s1.z.toFixed(3), h1.z.toFixed(3), 'hipz', s0.z.toFixed(3), h0.z.toFixed(3), 'arm', len('upperarm_l', 'lowerarm_l').toFixed(2), len('lowerarm_l', 'hand_l').toFixed(2), 'leg', len('thigh_l', 'calf_l').toFixed(2), len('calf_l', 'foot_l').toFixed(2)].join(' ')); }
  // the trunk goes over as one piece, so that clothes keep their shape: hips on hips, base of the neck where the head wants it
  const kz = (s1.z - s0.z) / (h1.z - h0.z), sh = (s1.y - s0.y - (h1.y - h0.y)) / (h1.z - h0.z), trunk = M4().set(1, 0, 0, s0.x - h0.x, 0, 1, sh, s0.y - h0.y - sh * h0.z, 0, 0, kz, s0.z - kz * h0.z, 0, 0, 0, 1);
  for (const b of ['Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03']) out[b] = trunk; out.neck_01 = out.head = head;
  for (const e of ['_l', '_r']) { const sg = e === '_l' ? 1 : -1, [cl, ua, la, ha, th, ca, fo, ba] = ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'].map((b) => b + e);
    { const o = s(ua).clone().sub(h(ua).clone().applyMatrix4(trunk)), x0 = h(cl).x, dx = h(ua).x - x0; out[cl] = M4().set(1 + o.x / dx, 0, 0, -x0 * o.x / dx, o.y / dx, 1, 0, -x0 * o.y / dx, o.z / dx, 0, 1, -x0 * o.z / dx, 0, 0, 0, 1).multiply(trunk); void sg; }
    const u = turn(d(h, ua, la), d(s, ua, la)), l = turn(d(h, la, ha).applyQuaternion(u), d(s, la, ha)).multiply(u); out[ua] = about(h(ua), s(ua), u, d(h, ua, la), len(ua, la)); out[la] = about(h(la), s(la), l, d(h, la, ha), len(la, ha));
    const F = (f) => frame(d(f, ha, 'middle_01' + e), d(f, 'pinky_01' + e, 'index_01' + e)), hq = new THREE.Quaternion().setFromRotationMatrix(F(s).multiply(F(h).transpose())); out[ha] = about(h(ha), s(ha), hq);
    for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) { const [a, b, c] = ['_01', '_02', '_03'].map((k) => f + k + e), q = turn(d(h, a, b).applyQuaternion(hq), d(s, a, b)).multiply(hq), A1 = h(a).clone().applyMatrix4(out[ha]); out[a] = about(h(a), A1, q); out[b] = out[c] = about(h(b), h(b).clone().applyMatrix4(out[a]), q); }
    const t = turn(d(h, th, ca), d(s, th, ca)), k = turn(d(h, ca, fo).applyQuaternion(t), d(s, ca, fo)).multiply(t); out[th] = about(h(th), s(th), t, d(h, th, ca), len(th, ca)); out[ca] = about(h(ca), s(ca), k, d(h, ca, fo), len(ca, fo));
    const yaw = (v) => Math.atan2(v.x, -v.y), y = yaw(d(s, fo, ba)) - yaw(d(h, fo, ba)), fq = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), y), to = s(fo).clone(); to.z = h(fo).z + W.ground; out[fo] = out[ba] = about(h(fo), to, fq); }
  return rig.names.map((n) => out[n] || trunk);
}
// a dressed person (wardrobe.js) -> the same in the rest pose and with the bone numbers of the campus skeleton
function rebind(P, F, names) {
  const g = P.g, n = g.attributes.position.count, J = g.attributes.aJ.array, Wt = g.attributes.aW.array, dP = P.u.tDrape.value.image.data, dN = P.u.tDrapeN.value.image.data, E = F.map((m) => m.elements), m = new Float64Array(12), J2 = new Uint8Array(J.length);
  const to = names.map((b) => Math.max(0, SRC.indexOf(b === 'Root' ? 'pelvis' : b.replace('_03_', '_02_').replace('spine_02_', 'spine_03_'))));
  for (let i = 0; i < n; i++) { m.fill(0); let sum = 0; for (let k = 0; k < 4; k++) { const w = Wt[i * 4 + k], e = E[J[i * 4 + k]]; J2[i * 4 + k] = to[J[i * 4 + k]]; if (!w) continue; sum += w; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) m[r * 4 + c] += e[c * 4 + r] * w; } for (let k = 0; k < 12; k++) m[k] /= sum || 1;
    for (let k = 0; k < 4; k++) { const o = (i * 4 + k) * 4, x = dP[o] / 12000, y = -dP[o + 2] / 12000, z = dP[o + 1] / 12000, a = dN[o], b = -dN[o + 2], c = dN[o + 1]; for (let r = 0; r < 3; r++) dP[o + r] = Math.round((m[r * 4] * x + m[r * 4 + 1] * y + m[r * 4 + 2] * z + m[r * 4 + 3]) * 12000); const u = m[0] * a + m[1] * b + m[2] * c, v = m[4] * a + m[5] * b + m[6] * c, w = m[8] * a + m[9] * b + m[10] * c, l = 127 / (Math.hypot(u, v, w) || 1); dN[o] = u * l; dN[o + 1] = v * l; dN[o + 2] = w * l; } }
  g.setAttribute('aJ', new THREE.BufferAttribute(J2, 4));
}
// where in its stride a clip is: the row at which the left thigh is farthest forward, as a share of the stride
const swing = (a, w, row, rows, b, up) => { let c = 0, s = 0; for (let i = 0; i < rows; i++) { const o = (row + i) * w + b * 12, v = up ? a[o + 9] : a[o + 10]; const t = (i / rows) * Math.PI * 2; c += v * Math.cos(t); s += v * Math.sin(t); } return Math.atan2(s, c) / (Math.PI * 2); };

const RIG = {}; // joints of the plain builds
async function rigOf(sex) { return (RIG[sex] ||= (async () => { let b = await (await fetch(new URL(`../../assets/people2/${sex}_rig.json`, import.meta.url))).json(); return b; })()); }

export async function makeNear(kit, sunDir, { tile = 512 } = {}) {
  const S = { sun: sunDir.clone().normalize(), fab: loadFabrics(false) }, F = await faceData(), W = {};
  for (const s of ['man', 'woman']) { W[s] = await loadWardrobe(s, S, { tile }); W[s].rig = await rigOf(s); W[s].hand = W[s].rig.hand; W[s].ground = W[s].rig.ground || 0; }
  const cache = new Map(), rows = new Map(), W0 = kit.wardrobe, ph = new Map(); let next = 0;
  const heads = (A) => !A.child && !/Security|_18$/.test(A.name) && A.face && F[A.name];
  // what somebody wears follows from what they wear at a distance: the same kind of thing in the same colours
  function wears(P) {
    const A = P.av, r = rng(P.look * 31 + 7), t = (i, c) => W0.data[(P.look * 8 + i) * 4 + c], fab = t(1, 3) >> 4, pat = t(6, 3) >> 4, acc = t(7, 3), w = A.sex === 'f', any = (l) => l[(r() * l.length) | 0];
    let top = any(['sweater', 'hoodie', 'flannel', 'qzip']), outer = '';
    if (pat === 7) outer = 'puffer'; else if (pat === 8) { outer = 'vest'; top = any(['flannel', 'sweater']); } else if (pat === 9) top = 'qzip'; else if (pat === 6) { outer = 'bomber'; top = any(['hoodie', 'tee']); } else if (pat === 2) { outer = 'jersey'; top = any(['hoodie', 'tee']); } else if (fab === 1) outer = 'fleece'; else if (fab === 2) top = 'sweater';
    else if (fab === 0) top = acc & 8 ? 'hoodie' : any(['hoodie', 'sweater']); else if (fab === 7) { if (pat === 1) top = 'flannel'; else outer = 'coat'; } else if (fab === 5) outer = any(['bomber', 'puffer']); else if (fab === 6) outer = 'bomber'; else if (fab === 3 || fab === 8) { outer = 'overshirt'; top = any(['tee', 'hoodie']); } else top = 'flannel';
    if (outer === 'coat' || outer === 'puffer' || outer === 'fleece') top = any(['sweater', 'qzip', 'flannel']);
    const q = rng(A.name.length * 977 + A.name.charCodeAt(A.name.length - 1) * 131 + (P.look & 1)), old = /Male_Adult_1[34]$/.test(A.name); return { sex: w ? 'woman' : 'man', build: old ? 'older' : ['', 'slim', 'heavy', ''][(q() * 4) | 0], bottom: w ? ['jeans', 'slim', 'slim'][(q() * 3) | 0] : ['jeans', 'jeans', 'slim'][(q() * 3) | 0], skirt: '', top, outer, shoes: w ? [0, 1, 3, 2][(q() * 4) | 0] : [0, 1, 0, 4][(q() * 4) | 0], hat: P.hat === 1 ? 'cap' : P.hat === 2 ? 'beanie' : '', scarf: '', bag: '', seed: P.look };
  }
  const keyOf = (P) => { if (P.nk === undefined) { if (!heads(P.av) || P.role === 'child' || P.role === 'guard') P.nk = null; else { const o = (P.wearing = wears(P)); P.nk = [P.av.name, o.build, o.bottom, o.top, o.outer, o.shoes, o.hat].join(); } } return P.nk; };
  function make(P, lod) {
    const A = P.av, o = P.wearing, w = W[o.sex], full = o.build ? `${o.sex}_${o.build}` : o.sex, X = person(w, { ...o, style: undefined, face: 0 }, kit, F, A.name, w.hand, { lod, campus: true });
    const C = (A.carry ||= {}); rebind(X, (C[full] ||= carry(w, full, w.rig, A, X.H.head)), w.H.names);
    X.u.tAnim = { value: A.anim.tex }; X.u.uT = kit.uT; X.u.uCut = kit.uCut; const p = w.H.walkw, wk = Array.from({ length: 8 }, (_, i) => V(...p[i % p.length])); X.u.uWalkW = { value: wk };
    return { g: X.g, mat: personMaterial(X.u, WARD, true), depth: personDepth(X.u, true), head: X.head, tris: X.tris + X.head.tris };
  }
  // a row of the palette for this person: the outfit's own row, its main colours those of the distant figure, and the colour of the hands
  function rowOf(P) {
    let r = rows.get(P); if (r !== undefined) return r; r = next; next = (next + 1) % PALROWS; for (const [q, v] of rows) if (v === r) { rows.delete(q); break; } rows.set(P, r);
    const D = palette.image.data, at = r * 64, o = P.wearing, t = (i) => [0, 1, 2].map((c) => (W0.data[(P.look * 8 + i) * 4 + c] / 255) ** 2), look = P.face ? kit.gen?.look(P.face) : null, skin = look?.skin ? look.skin.toArray?.() ?? look.skin : P.av.face.uSkin.value.toArray(), hair = look?.hair || F[P.av.name].hair; paint(o, D, at);
    const k = (o.outer ? 3 : 2) * 4; const wash = (c, f) => { const g = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; return c.map((v) => (v + (g - v) * 0.26) * f); }; D.set(wash(t(0), 0.84), at + k); D.set(wash(t(1), 0.9), at + k + 32); D.set(wash(t(2), 0.9), at + 4); // washed cloth, not the sample card D.set([hair[0], hair[1], hair[2], 0], at); const hd = W[o.sex].hand; D.set([skin[0] / hd[0], skin[1] / hd[1], skin[2] / hd[2], skin[1]], at + 32); palette.needsUpdate = true; return r;
  }
  function drape(P) { const C = P.clip, A = P.av; if (!C.speed) return -1; let v = ph.get(C); if (v === undefined) { const w = W[A.sex === 'f' ? 'woman' : 'man'], an = w.anim[w.sex], s = C.strides || 1, own = swing(an.tex.image.data, an.tex.image.width * 4, 1, an.rows - 1, w.H.names.indexOf('thigh_l'), true), n = Math.round(C.frames / s); v = ((own - swing(A.anim.tex.image.data, A.anim.tex.image.width * 4, C.row, n, SRC.indexOf('thigh_l'), false)) % 1 + 1) % 1 + s * 2; ph.set(C, v); } return v; } // share of the stride + 2 x strides in the clip
  return { keyOf, make, rowOf, drape, cache, W };
}
