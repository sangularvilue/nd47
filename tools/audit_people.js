// Every placed person of the campus against what is drawn round them: is the lowest point of the posed body on the ground, is anything inside the body,
// do two stand in one another, does whoever sits sit on something. Runs in the page, loaded with ?keep (the drawn triangles stay readable):
//   const { audit } = await import('/tools/audit_people.js'); audit({ masses: __nd.people.masses, scene: __nd.scene, SURF })
const SEAT_BONES = (b) => b === 0, TORSO = (b) => b > 0 && b < 4;
// the body of one figure in one clip, over six of its frames: lowest point, underside of the hips, soles, and where trunk, neck, hands and elbows are
const bodies = new Map();
export function body(A, C) {
  let m = bodies.get(A); if (!m) bodies.set(A, m = new Map()); if (m.has(C)) return m.get(C);
  const { position: p, aJ, aW, aK } = A.attrs, use = [...new Set(A.lods[Math.min(1, A.lods.length - 1)])].filter((v) => aK.array[v * 4] < 1.5), M = new Float32Array(42 * 12), one = new Float32Array(12), F = [];
  for (let k = 0; k < 6; k++) { const row = C.row + Math.floor(k * C.frames / 6); for (let b = 0; b < 42; b++) M.set(A.anim.pose(row, b, one), b * 12); const sum = new Float64Array(42 * 4), low = new Float64Array(42).fill(9), back = [9, 0, 0]; let min = 9;
    for (const v of use) { let x = 0, y = 0, z = 0, w = 0, top = 0, bone = 0; for (let j = 0; j < 4; j++) { const u = aW.array[v * 4 + j] / 255; if (!u) continue; const b = aJ.array[v * 4 + j], o = b * 12, X = p.array[v * 3], Y = p.array[v * 3 + 1], Z = p.array[v * 3 + 2]; if (u > top) { top = u; bone = b; } w += u; x += u * (M[o] * X + M[o + 1] * Y + M[o + 2] * Z + M[o + 3]); y += u * (M[o + 4] * X + M[o + 5] * Y + M[o + 6] * Z + M[o + 7]); z += u * (M[o + 8] * X + M[o + 9] * Y + M[o + 10] * Z + M[o + 11]); }
      x /= w; y /= w; z /= w; min = Math.min(min, y); low[bone] = Math.min(low[bone], y); const s = bone * 4; sum[s] += x; sum[s + 1] += y; sum[s + 2] += z; sum[s + 3]++; if (SEAT_BONES(bone) && y < back[0]) { back[0] = y; back[1] = x; back[2] = z; } }
    const at = (...l) => { let x = 0, y = 0, z = 0, n = 0; for (const b of l) { x += sum[b * 4]; y += sum[b * 4 + 1]; z += sum[b * 4 + 2]; n += sum[b * 4 + 3]; } return n ? [x / n, y / n, z / n] : null; }, foot = Math.min(low[22], low[23], low[40], low[41]);
    F.push({ min, foot, feet: [at(22, 23), at(40, 41)], left: Math.min(low[22], low[23]), right: Math.min(low[40], low[41]), hip: back, pelvis: at(0) || at(1, 2), chest: at(3), neck: at(4) || at(3, 5), head: at(5), armL: at(8), armR: at(26), handL: at(9), handR: at(27) }); }
  const r = { min: F.map((f) => f.min).sort((a, b) => a - b)[2], F }; m.set(C, r); return r;
}
const dist2 = (p, a, b) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = Math.max(0, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2 || 1))); return Math.hypot(v[0] - u[0] * t, v[1] - u[1] * t, v[2] - u[2] * t); };
const between = (a, b, c, d) => { let m = 9; for (let k = 0; k <= 6; k++) { const t = k / 6, p = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t); m = Math.min(m, dist2(p, c, d)); } return m; };
// people: records of masses.soles(); -> the same with what was measured
export function measure(people) {
  return people.map((P) => { const B = body(P.av, P.clip), f = B.F[0], c = Math.cos(P.h), s = Math.sin(P.h), up = P.z + (P.up || 0), W = (q) => q && [P.x + (q[0] * c + q[2] * s) * P.s, P.y + (q[0] * s - q[2] * c) * P.s, up + q[1] * P.s];
    return { i: P.i, x: P.x, y: P.y, z: P.z, h: P.h, up: P.up || 0, w: P.w, act: P.act, av: P.av.name, clip: P.clip.name, s: P.s, look: P.look, low: up + B.min * P.s, foot: up + f.foot * P.s, hip: W([f.hip[1], f.hip[0], f.hip[2]]), pelvis: W(f.pelvis), neck: W(f.neck), hands: [W(f.handL), W(f.handR), W(f.armL), W(f.armR)].filter(Boolean), feet: f.feet.map(W).filter(Boolean), soles: [f.left, f.right].map((v) => up + v * P.s) }; });
}
// pairs who stand in one another: trunks closer than 35 cm, or a hand or an elbow inside the trunk of the next
export function pairs(Q) {
  const cell = new Map(), key = (x, y) => Math.floor(x) * 65536 + Math.floor(y), out = []; for (const q of Q) { const k = key(q.x, q.y); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(q); }
  for (const q of Q) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const o of cell.get(key(q.x + a, q.y + b)) || []) { if (o === q) continue; const d = o.i > q.i ? between(q.pelvis, q.neck, o.pelvis, o.neck) : 9, arm = Math.min(...q.hands.map((p) => dist2(p, o.pelvis, o.neck))); if (d < 0.35) out.push(['trunk', q.i, o.i, +d.toFixed(2)]); else if (arm < 0.13) out.push(['arm', q.i, o.i, +arm.toFixed(2)]); }
  return out;
}
// the drawn triangles round each person: level ones as heights under and in the body, all others that come within `near` metres of the trunk's axis
// the triangles of a mesh as they are drawn close by. The ground is held in four levels of detail; the merged mesh (src/ranges.js) has only the three coarse ones in its index,
// which run up to 40 cm over or under the ground on a slope and are seen from 150 m on. Nobody stands on those: the finest is measured in their place
export function finest(o) {
  const L = o.userData.levels, R = o.userData.ranges, ix = o.geometry.index; if (L?.geos) return L.geos[0].index.array; if (!R?.parts.some((p) => p.levels)) return ix && ix.array;
  const l = R.parts.map((p) => (p.levels ? p.levels[0] : ix.array.subarray(p.start, p.start + p.count))), out = new Uint32Array(l.reduce((n, a) => n + a.length, 0)); let q = 0;
  l.forEach((a, k) => { const v = R.parts[k].levels ? R.parts[k].v0 : 0; for (let i = 0; i < a.length; i++) out[q++] = a[i] + v; }); return out;
}
export function surroundings(Q, scene, { near = 0.1, skip = /crowd|sky|grass|turf|leaf|lying|blob|planting-foot/i } = {}) {
  const cell = new Map(), key = (i, j) => i * 65536 + j; Q.forEach((q) => { q.floors = []; q.hits = {}; for (const p of [[q.x, q.y], ...q.feet, q.hip]) { const k = key(Math.floor(p[0]), Math.floor(p[1])); let l = cell.get(k); if (!l) cell.set(k, l = []); if (!l.includes(q)) l.push(q); } });
  const S = scene.constructor && scene, stats = { meshes: 0, tris: 0, empty: 0, unread: [], names: {} }, names = {}, e = new Float64Array(16); S.updateMatrixWorld(true);
  const box = [1e9, 1e9, -1e9, -1e9]; for (const q of Q) { box[0] = Math.min(box[0], q.x); box[1] = Math.min(box[1], q.y); box[2] = Math.max(box[2], q.x); box[3] = Math.max(box[3], q.y); }
  const tri = (a, b, c, name) => { const x0 = Math.min(a[0], b[0], c[0]) - near, x1 = Math.max(a[0], b[0], c[0]) + near, y0 = Math.min(a[1], b[1], c[1]) - near, y1 = Math.max(a[1], b[1], c[1]) + near; if (x1 < box[0] || x0 > box[2] || y1 < box[1] || y0 > box[3]) return;
    const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])], l = Math.hypot(...n); if (l < 1e-9) return; const level = Math.abs(n[2]) / l > 0.75, seen = new Set();
    for (let i = Math.floor(x0); i <= x1; i++) for (let j = Math.floor(y0); j <= y1; j++) for (const q of cell.get(key(i, j)) || []) { if (seen.has(q)) continue; seen.add(q);
      if (level) { const h = (x, y) => { const d = n[2], u = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / d, v = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / d, w = 1 - u - v; return u < -1e-4 || v < -1e-4 || w < -1e-4 ? null : u * a[2] + v * b[2] + w * c[2]; }; const add = (k, x, y) => { const z = h(x, y); if (z != null && Math.abs(z - q.z) < 1.7) q.floors.push([k, +z.toFixed(3), name]); }; add('c', q.x, q.y); q.feet.forEach((p, k) => add('f' + k, p[0], p[1])); add('h', q.hip[0], q.hip[1]); }
      const lo = q.pelvis[2], hi = q.neck[2]; if (Math.max(a[2], b[2], c[2]) < lo || Math.min(a[2], b[2], c[2]) > hi) continue; if (q.hits[name]) continue;
      for (let k = 0; k < 6; k++) { const t = k / 5, P = [0, 1, 2].map((m) => q.pelvis[m] + (q.neck[m] - q.pelvis[m]) * t); if (point(P, a, b, c, n, l) < near) { q.hits[name] = +(P[2] - q.z).toFixed(2); break; } } } };
  const point = (P, a, b, c, n, l) => { const d = ((P[0] - a[0]) * n[0] + (P[1] - a[1]) * n[1] + (P[2] - a[2]) * n[2]) / l; if (Math.abs(d) > near) return 9; const p = [0, 1, 2].map((k) => P[k] - n[k] / l * d), cr = (u, v) => ((v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0])) * n[2] + ((v[1] - u[1]) * (p[2] - u[2]) - (v[2] - u[2]) * (p[1] - u[1])) * n[0] + ((v[2] - u[2]) * (p[0] - u[0]) - (v[0] - u[0]) * (p[2] - u[2])) * n[1]; if (cr(a, b) >= 0 && cr(b, c) >= 0 && cr(c, a) >= 0) return Math.abs(d); return Math.min(dist2(P, a, b), dist2(P, b, c), dist2(P, c, a)); };
  const cells = (x, y, r) => { for (let i = Math.floor(x - r); i <= x + r; i++) for (let j = Math.floor(y - r); j <= y + r; j++) if (cell.has(key(i, j))) return true; return false; };
  S.traverse((o) => { // userData.gone: baked paving that is never shown again (walks/front.js); counted, it made people on the quad seem to sink 5 to 9 cm
    if (!o.isMesh || o.userData.gone || o.isSkinnedMesh || !o.geometry?.attributes.position || o.geometry.part || o.geometry.isInstancedBufferGeometry) return; const path = []; for (let p = o; p && p !== S; p = p.parent) if (p.name) path.unshift(p.name); const name = (path.join('/') || '-') + ':' + ([].concat(o.material)[0]?.userData.key || [].concat(o.material)[0]?.name || [].concat(o.material)[0]?.type || ''); if (/crowd|sky|blob/i.test(name) || (o.isInstancedMesh && skip.test(name))) return;
    const g = o.geometry, p = g.attributes.position, ix = g.index, src = p.isInterleavedBufferAttribute ? p.data.array : p.array; if (!src?.length || (ix && !ix.array.length)) { stats.empty++; stats.unread.push(name + ' ' + p.count); return; } stats.meshes++; const I = finest(o); names[name] = (names[name] || 0) + 1;
    if (!g.boundingSphere) g.computeBoundingSphere(); const n = I ? I.length : p.count, many = o.isInstancedMesh ? o.count : 1, E = o.matrixWorld.elements;
    for (let m = 0; m < many; m++) { let M = E; if (o.isInstancedMesh) { const I = o.instanceMatrix.array, f = m * 16; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) e[c * 4 + r] = E[r] * I[f + c * 4] + E[4 + r] * I[f + c * 4 + 1] + E[8 + r] * I[f + c * 4 + 2] + E[12 + r] * I[f + c * 4 + 3]; M = e; }
      const s = g.boundingSphere, sc = Math.max(Math.hypot(M[0], M[1], M[2]), Math.hypot(M[4], M[5], M[6]), Math.hypot(M[8], M[9], M[10])), X = M[0] * s.center.x + M[4] * s.center.y + M[8] * s.center.z + M[12], Y = -(M[2] * s.center.x + M[6] * s.center.y + M[10] * s.center.z + M[14]), R = s.radius * sc; if (!(R > 0)) continue; if (R < 12 && !cells(X, Y, R + near)) continue;
      const T = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let t = 0; t < n; t += 3) { for (let k = 0; k < 3; k++) { const v = I ? I[t + k] : t + k, a = p.getX(v), b = p.getY(v), c = p.getZ(v); T[k][0] = M[0] * a + M[4] * b + M[8] * c + M[12]; T[k][1] = -(M[2] * a + M[6] * b + M[10] * c + M[14]); T[k][2] = M[1] * a + M[5] * b + M[9] * c + M[13]; } stats.tris++; tri(T[0], T[1], T[2], name); } } });
  stats.names = names; return stats;
}
// a figure without hips or neck in the level that is measured cannot be judged: named in `blank`, never passed over in silence
export function audit({ masses, scene, SURF, still = true }) {
  const all = measure([...masses.soles()].filter((P) => !still || !P.w)), Q = all.filter((q) => q.pelvis && q.neck), blank = {}; for (const q of all) if (!q.pelvis || !q.neck) { const k = q.av + ' ' + q.clip; blank[k] = (blank[k] || 0) + 1; }
  if (!Q.length) throw new Error(all.length ? `audit: none of the ${all.length} people could be measured, their corners are no longer in memory. Load the page with ?keep` : 'audit: there is nobody here. Wait until the campus is built');
  for (const q of Q) { q.surf = SURF.at(q.x, q.y); q.kerb = SURF.kerb(q.x, q.y); }
  const stats = scene ? surroundings(Q, scene) : null; if (stats && !stats.tris) throw new Error(`audit: none of the ${stats.empty} meshes could be read, their triangles are no longer in memory. Load the page with ?keep`);
  // slabs and pavers are laid round the eye only (src/extras/walks): where none lie at this moment their height comes from the plan they are built from
  if (stats && SURF.laid) { stats.laid = 0; for (const q of Q) for (const [k, p] of [['c', [q.x, q.y]], ['f0', q.feet[0]], ['f1', q.feet[1]]]) { const h = p && SURF.laid(p[0], p[1]); if (h != null && Math.abs(h - q.z) < 1.7) { q.floors.push([k, +h.toFixed(3), 'laid paving']); stats.laid++; } } }
  return { Q, blank, pairs: pairs(Q), stats };
}
