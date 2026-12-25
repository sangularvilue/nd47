// The people close to the camera (src/crowd.js): the mixed wardrobe on the campus's own skeleton. A dressed body is put once into the rest pose of the
// campus people, limb by limb, and from then on every clip, hand-held thing, fade and generated face of the crowd works for it unchanged.
// A look = one head with one set of clothes, two instanced draws (body; head with whatever the hands hold); colours, face and skin differ from person to person.
import * as THREE from 'three';
import { loadWardrobe, person, palette } from './wardrobe.js';
import { faceData } from './extras.js';
import { paint, rng, PALROWS, FAB, PAT } from './outfit.js';
import { personMaterial, personDepth } from './material.js';
import { WARD } from './clothes.js';
import { SRC, joints } from './clips.js';
import { KIND } from '../extras/clothing/outfits.js';
import { loadFabrics } from '../extras/clothing/fabric.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), zup = (p) => V(p[0], -p[2], p[1]);
const turn = (a, b) => new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
const frame = (x, y) => { x = x.clone().normalize(); y = y.clone().addScaledVector(x, -y.dot(x)).normalize(); return M4().makeBasis(x, y, x.clone().cross(y)); };
// p -> to + turn (stretched by k along d) (p - from)
const about = (from, to, q, d, k = 1) => { const n = d ? d.clone().normalize() : V(), s = k - 1, S = M4().set(1 + s * n.x * n.x, s * n.x * n.y, s * n.x * n.z, 0, s * n.y * n.x, 1 + s * n.y * n.y, s * n.y * n.z, 0, s * n.z * n.x, s * n.z * n.y, 1 + s * n.z * n.z, 0, 0, 0, 0, 1); return M4().makeTranslation(to.x, to.y, to.z).multiply(M4().makeRotationFromQuaternion(q)).multiply(S).multiply(M4().makeTranslation(-from.x, -from.y, -from.z)); };

const shrink = (c, k) => M4().set(k, 0, 0, c.x * (1 - k), 0, k, 0, c.y * (1 - k), 0, 0, k, c.z * (1 - k), 0, 0, 0, 1);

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
  const man = W.sex === 'man', SX = man ? 0.94 : 0.95, SR = man ? 0.92 : 0.95; A.slim = [s('upperarm_l').x - (man ? 0.176 : 0.150), 0.012]; // the shoulders of the campus skeleton are too broad: see cwArms in crowd/gaze.js
  // the trunk goes over as one piece, so that clothes keep their shape: hips on hips, base of the neck where the head wants it
  const kz = (s1.z - s0.z) / (h1.z - h0.z), sh = (s1.y - s0.y - (h1.y - h0.y)) / (h1.z - h0.z), trunk = M4().set(SX, 0, 0, s0.x - h0.x * SX, 0, SX, sh, s0.y - h0.y * SX - sh * h0.z, 0, 0, kz, s0.z - kz * h0.z, 0, 0, 0, 1);
  for (const b of ['Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03']) out[b] = trunk; out.neck_01 = out.head = head;
  for (const e of ['_l', '_r']) { const sg = e === '_l' ? 1 : -1, [cl, ua, la, ha, th, ca, fo, ba] = ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'].map((b) => b + e);
    { const o = s(ua).clone().sub(h(ua).clone().applyMatrix4(trunk)), x0 = h(cl).x, dx = h(ua).x - x0; out[cl] = M4().set(1 + o.x / dx, 0, 0, -x0 * o.x / dx, o.y / dx, 1, 0, -x0 * o.y / dx, o.z / dx, 0, 1, -x0 * o.z / dx, 0, 0, 0, 1).multiply(trunk); void sg; }
    const u = turn(d(h, ua, la), d(s, ua, la)), l = turn(d(h, la, ha).applyQuaternion(u), d(s, la, ha)).multiply(u); out[ua] = about(h(ua), s(ua), u, d(h, ua, la), len(ua, la) / SR).multiply(shrink(h(ua), SR)); out[la] = about(h(la), s(la), l, d(h, la, ha), len(la, ha) / SR).multiply(shrink(h(la), SR));
    const F = (f) => frame(d(f, ha, 'middle_01' + e), d(f, 'pinky_01' + e, 'index_01' + e)), hq = new THREE.Quaternion().setFromRotationMatrix(F(s).multiply(F(h).transpose())); out[ha] = about(h(ha), s(ha), hq);
    for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) { const [a, b, c] = ['_01', '_02', '_03'].map((k) => f + k + e), q = turn(d(h, a, b).applyQuaternion(hq), d(s, a, b)).multiply(hq), A1 = h(a).clone().applyMatrix4(out[ha]); out[a] = about(h(a), A1, q); out[b] = out[c] = about(h(b), h(b).clone().applyMatrix4(out[a]), q); }
    const t = turn(d(h, th, ca), d(s, th, ca)), k = turn(d(h, ca, fo).applyQuaternion(t), d(s, ca, fo)).multiply(t); out[th] = about(h(th), s(th), t, d(h, th, ca), len(th, ca)); out[ca] = about(h(ca), s(ca), k, d(h, ca, fo), len(ca, fo));
    const yaw = (v) => Math.atan2(v.x, -v.y), y = yaw(d(s, fo, ba)) - yaw(d(h, fo, ba)), fq = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), y), to = s(fo).clone(); to.z = h(fo).z + W.ground; out[fo] = out[ba] = about(h(fo), to, fq); }
  return rig.names.map((n) => out[n] || trunk);
}
// moves one piece of clothing (all four drapes) into the rest pose of the campus skeleton
// hems of tops end at the crotch at the latest: what hangs lower is drawn up over the whole length below the ribs
const mover = (F, hip) => { const E = F.map((m) => m.elements), m = new Float64Array(12); return Object.assign((p, pos, nrm) => { const N = p.n;
  if (p.kind === 4 && p.layer >= 1 && p.name !== 'skirt') { const arm = (i) => Math.abs(pos[i * 3]) > 0.27, top = hip + 0.28, low = hip - (p.name === 'coat' ? 0.30 : 0.055);
    for (let k = 0; k < 4; k++) { const ys = []; for (let i = k * N; i < k * N + N; i++) if (!arm(i)) ys.push(pos[i * 3 + 1]); ys.sort((a, b) => a - b); const f = Math.min(1, (top - low) / (top - ys[(ys.length * 0.02) | 0])); if (f < 1) for (let i = k * N; i < k * N + N; i++) { const y = pos[i * 3 + 1]; if (y < top && !arm(i)) pos[i * 3 + 1] = top + (y - top) * f; } } }
  for (let i = 0; i < N; i++) { m.fill(0); let sum = 0; for (let k = 0; k < 4; k++) { const w = p.W[i * 4 + k], e = E[p.J[i * 4 + k]]; if (!w) continue; sum += w; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) m[r * 4 + c] += e[c * 4 + r] * w; } for (let k = 0; k < 12; k++) m[k] /= sum || 1;
    for (let k = 0; k < 4; k++) { const o = (k * N + i) * 3, x = pos[o], y = -pos[o + 2], z = pos[o + 1], a = nrm[o], b = -nrm[o + 2], c = nrm[o + 1]; for (let r = 0; r < 3; r++) pos[o + r] = m[r * 4] * x + m[r * 4 + 1] * y + m[r * 4 + 2] * z + m[r * 4 + 3]; const u = m[0] * a + m[1] * b + m[2] * c, v = m[4] * a + m[5] * b + m[6] * c, w = m[8] * a + m[9] * b + m[10] * c, l = 1 / (Math.hypot(u, v, w) || 1); nrm[o] = u * l; nrm[o + 1] = v * l; nrm[o + 2] = w * l; } } }, { hip }); };
// our bone numbers -> those of the campus skeleton
function renumber(g, names) { const to = names.map((b) => Math.max(0, SRC.indexOf(b === 'Root' ? 'pelvis' : b.replace('_03_', '_02_')))); g.setAttribute('aJ', new THREE.BufferAttribute(g.attributes.aJ.array.map((j) => to[j]), 4)); }
// collars and hoods: cloth points side by side follow neck and shoulders in one smooth measure, by height, or a turned neck tears them into shards
function calm(W) {
  const n = W.H.names, at = (b) => n.indexOf(b), k0 = at('neck_01'), s3 = at('spine_03'), z0 = W.rig.head[k0][2], ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (const p of Object.values(W.P)) { if (p.kind !== 4 || p.layer < 1) continue; const J = new Uint8Array(p.J), Q = new Uint8Array(p.W);
    for (let i = 0; i < p.n; i++) { const x = Math.abs(p.pos[i * 3]), y = p.pos[i * 3 + 1], s = ss(z0 - 0.06, z0 + 0.005, y) * (1 - ss(0.095, 0.15, x)); if (s < 0.01) continue; const m = new Map(), add = (b, w) => w > 0 && m.set(b, (m.get(b) || 0) + w); for (let k = 0; k < 4; k++) add(p.J[i * 4 + k], p.W[i * 4 + k] / 255 * (1 - s)); const t = 0.55 * ss(z0 + 0.0, z0 + 0.09, y); add(k0, s * t); add(s3, s * (1 - t));
      const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = l.reduce((v, q) => v + q[1], 0); let left = 255; for (let k = 0; k < 4; k++) { const v = l[k] ? Math.round(l[k][1] / sum * 255) : 0; J[i * 4 + k] = l[k] ? l[k][0] : 0; Q[i * 4 + k] = v; left -= v; } Q[i * 4] += left; }
    p.J = J; p.W = Q; }
}
// where in its stride a clip is: the row at which the left thigh is farthest forward, as a share of the stride
const swing = (a, at, row, rows, b, up) => { let c = 0, s = 0; for (let i = 0; i < rows; i++) { const o = at(row + i, b), v = up ? a[o + 9] : a[o + 10]; const t = (i / rows) * Math.PI * 2; c += v * Math.cos(t); s += v * Math.sin(t); } return Math.atan2(s, c) / (Math.PI * 2); };

const RIG = {}; // joints of the plain builds
async function rigOf(sex) { return (RIG[sex] ||= (async () => { let b = await (await fetch(new URL(`../../assets/people2/${sex}_rig.json`, import.meta.url))).json(); return b; })()); }

export async function makeNear(kit, sunDir, { tile = 512, all = false } = {}) {
  const S = { sun: sunDir.clone().normalize(), fab: loadFabrics(false) }, F = await faceData(), W = {};
  for (const s of ['man', 'woman']) { W[s] = await loadWardrobe(s, S, { tile }); W[s].rig = await rigOf(s); W[s].hand = W[s].rig.hand; W[s].ground = W[s].rig.ground || 0; calm(W[s]); }
  const cache = new Map(), rows = new Map(), W0 = kit.wardrobe, ph = new Map(); let next = 0;
  const heads = (A) => !A.child && !/Security|_18$/.test(A.name) && A.face && F[A.name];
  // what somebody wears follows from what they wear at a distance: the same kind of thing in the same colours
  // The scanned clothes of the campus people are the better ones where the dye fits the cut: shirts, coats, denim, leather. New are hoodies, sweaters, fleeces, jerseys and
  // varsity jackets, which the scans do not have; and everybody's hat. 'only' means: nothing but the hat, on top of the scanned figure
  function wears(P) {
    const A = P.av, t = (i, c) => W0.data[(P.look * 8 + i) * 4 + c], r = rng(P.look * 31 + 7), any = (l) => l[(r() * l.length) | 0], fab = t(1, 3) >> 4, pat = t(6, 3) >> 4, w = A.sex === 'f', kind = KIND[A.name], hat = P.hat === 1 ? 'cap' : P.hat === 2 ? 'beanie' : '', base = { sex: w ? 'woman' : 'man', build: '', bottom: 'jeans', skirt: '', top: 'tee', outer: '', shoes: 0, hat, scarf: '', bag: '', seed: P.look };
    let top = '', outer = ''; if (pat === 2) { outer = 'jersey'; top = any(['hoodie', 'tee']); } else if (fab === 1) { outer = 'fleece'; top = any(['sweater', 'tee']); } else if (pat === 6 && fab === 7) { outer = 'bomber'; top = any(['tee', 'sweater', 'hoodie']); } else if (pat === 9) top = 'qzip'; else if (fab === 2) top = 'sweater'; else if (fab === 0 && kind !== 'shirt') top = t(7, 3) & 8 ? 'hoodie' : any(['sweater', 'hoodie']);
    if (!top) return hat && !/_1[78]$|_04$|Delivery|Wood/.test(A.name) ? { ...base, only: 'hat' } : null;
    const q = rng(A.name.length * 977 + A.name.charCodeAt(A.name.length - 1) * 131 + (P.look & 1)), old = /Male_Adult_1[34]$/.test(A.name); return { ...base, build: old ? 'older' : ['', 'slim', '', 'slim', '', 'heavy'][(q() * 6) | 0], bottom: w ? ['jeans', 'slim', 'slim'][(q() * 3) | 0] : ['jeans', 'jeans', 'slim'][(q() * 3) | 0], top, outer, shoes: w ? [0, 1, 3, 2][(q() * 4) | 0] : [0, 1, 0, 4][(q() * 4) | 0] };
  }
  // stage only: the whole wardrobe, shirts and coats too
  function whole(P) {
    const A = P.av, r = rng(P.look * 31 + 7), t = (i, c) => W0.data[(P.look * 8 + i) * 4 + c], fab = t(1, 3) >> 4, pat = t(6, 3) >> 4, acc = t(7, 3), w = A.sex === 'f', any = (l) => l[(r() * l.length) | 0];
    let top = any(['sweater', 'hoodie', 'flannel', 'qzip']), outer = '';
    if (pat === 7) outer = 'puffer'; else if (pat === 8) { outer = 'vest'; top = any(['flannel', 'sweater']); } else if (pat === 9) top = 'qzip'; else if (pat === 6) { outer = 'bomber'; top = any(['hoodie', 'tee']); } else if (pat === 2) { outer = 'jersey'; top = any(['hoodie', 'tee']); } else if (fab === 1) outer = 'fleece'; else if (fab === 2) top = 'sweater';
    else if (fab === 0) top = acc & 8 ? 'hoodie' : any(['hoodie', 'sweater']); else if (fab === 7) { if (pat === 1) top = 'flannel'; else outer = 'coat'; } else if (fab === 5) outer = any(['bomber', 'puffer']); else if (fab === 6) outer = 'bomber'; else if (fab === 3 || fab === 8) { outer = 'overshirt'; top = any(['tee', 'hoodie']); } else top = 'flannel';
    if (outer === 'coat' || outer === 'puffer' || outer === 'fleece') top = any(['sweater', 'qzip', 'flannel']);
    const q = rng(A.name.length * 977 + A.name.charCodeAt(A.name.length - 1) * 131 + (P.look & 1)), old = /Male_Adult_1[34]$/.test(A.name); return { sex: w ? 'woman' : 'man', build: old ? 'older' : ['', 'slim', 'heavy', ''][(q() * 4) | 0], bottom: w ? ['jeans', 'slim', 'slim'][(q() * 3) | 0] : ['jeans', 'jeans', 'slim'][(q() * 3) | 0], skirt: '', top, outer, shoes: w ? [0, 1, 3, 2][(q() * 4) | 0] : [0, 1, 0, 4][(q() * 4) | 0], hat: P.hat === 1 ? 'cap' : P.hat === 2 ? 'beanie' : '', scarf: '', bag: '', seed: P.look };
  }
  const keyOf = (P) => { if (P.nk === undefined) { const o = !heads(P.av) || P.role === 'child' || P.role === 'guard' ? null : (all ? whole : wears)(P); P.wearing = o; P.nk = !o ? null : [P.av.name, o.only || o.build, o.bottom, o.top, o.outer, o.shoes, o.hat].join(); } return P.nk; };
  function make(P, lod) {
    const A = P.av, o = P.wearing, w = W[o.sex], full = o.build ? `${o.sex}_${o.build}` : o.sex, C = (A.carry ||= {}), X = person(w, { ...o, style: undefined, face: 0 }, kit, F, A.name, w.hand, { lod, campus: (H) => (C[full] ||= mover(carry(w, full, w.rig, A, H), w.rig.head[w.rig.names.indexOf('thigh_l')][2] * w.H.anim[full].eye[1] / w.H.anim[w.sex].eye[1])) }); if (!X.tris) return null; renumber(X.g, w.H.names);
    X.u.tAnim = { value: A.anim.tex }; X.u.uT = kit.uT; X.u.uArm = { value: new THREE.Vector2(...A.slim || [0, 0]) }; X.u.uSkC = A.u.uSkC; X.u.uCut = kit.uCut; const p = w.H.walkw, wk = Array.from({ length: 8 }, (_, i) => V(...p[i % p.length])); X.u.uWalkW = { value: wk };
    if (o.only) { if (o.hat === 'cap') { const h = X.seat, S = X.S; X.u.uCap = { value: new THREE.Vector4(h.shift[0], S.at(0, 1.57, 0.0060)[2] + h.shift[2], -(S.C[1] + h.shift[1]), 0) }; } return { only: true, g: X.g, mat: personMaterial(X.u, WARD, true), depth: personDepth(X.u, true), tris: X.tris }; }
    if (carry.log && !lod) carry.sizes.push(carry.measure(X, A, F[A.name], joints(A), SRC));
    return { g: X.g, mat: personMaterial(X.u, WARD, true), depth: personDepth(X.u, true), head: X.head, tris: X.tris + X.head.tris };
  }
  // a row of the palette for this person: the outfit's own row, its main colours those of the distant figure, and the colour of the hands
  function rowOf(P) {
    let r = rows.get(P); if (r !== undefined) return r; r = next; next = (next + 1) % PALROWS; for (const [q, v] of rows) if (v === r) { rows.delete(q); break; } rows.set(P, r);
    const D = palette.image.data, at = r * 64, o = P.wearing, t = (i) => [0, 1, 2].map((c) => (W0.data[(P.look * 8 + i) * 4 + c] / 255) ** 2), look = P.face ? kit.gen?.look(P.face) : null, skin = look?.skin ? look.skin.toArray?.() ?? look.skin : P.av.face.uSkin.value.toArray(), hair = look?.hair || F[P.av.name].hair; paint(o, D, at); if (o.hat === 'cap') D[at + 13 * 4 + 3] = PAT.plain; if (o.outer === 'bomber') D[at + 3 * 4 + 3] = FAB.wool; // no hooped caps, no coloured leather
    const k = (o.outer ? 3 : 2) * 4; const wash = (c, f) => { const g = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; return c.map((v) => (v + (g - v) * 0.26) * f); }; D.set(wash(t(0), 0.84), at + k); D.set(wash(t(1), 0.9), at + k + 32); D.set(wash(t(2), 0.9), at + 4); D.set([hair[0], hair[1], hair[2], 0], at); const hd = W[o.sex].hand; D.set([skin[0] / hd[0], skin[1] / hd[1], skin[2] / hd[2], skin[1]], at + 32); palette.needsUpdate = true; return r;
  }
  function drape(P) { const C = P.clip, A = P.av; if (!C.speed) return -1; let v = ph.get(C); if (v === undefined) { const w = W[A.sex === 'f' ? 'woman' : 'man'], an = w.anim[w.sex], s = C.strides || 1, own = swing(an.tex.image.data, (r, b) => r * an.tex.image.width * 4 + b * 12, 1, an.rows - 1, w.H.names.indexOf('thigh_l'), true), n = Math.round(C.frames / s); v = ((own - swing(A.anim.tex.image.data, A.anim.at, C.row, n, SRC.indexOf('thigh_l'), false)) % 1 + 1) % 1 + s * 2; ph.set(C, v); } return v; } // share of the stride + 2 x strides in the clip
  return { keyOf, make, rowOf, drape, cache, W };
}
