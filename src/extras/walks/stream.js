// Keeps the slabs around the eye built, and only those: a fixed set of tile slots, geometry buffers that go back to a pool when a tile is left behind, and a
// builder that works a couple of milliseconds a frame, nearest tile first and ahead of travel. Beyond `far` the ground's own flat walks show; a tile that is
// late, or new after a jump, dissolves in over them instead of popping.
import * as THREE from 'three';
import { TILE, SLOTS } from './store.js';

const SIZES = [1024, 2048, 4096, 8192, 16384, 32768, 65535], PER = 2.5, AHEAD = 20, KEEP = 40, JUMP = 60, SPARE = 6e6; // indices per vertex; built before and kept after the visible radius [m]; idle pool [bytes]
const bytesOf = (cap) => cap * 36 + Math.ceil(cap * PER) * 2;

export class Stream {
  constructor(store, group, mat, fade, { far, near, budget = 2.2 }) {
    Object.assign(this, { store, group, mat, fade, far, near, budget, x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0, first: true, job: -1, item: 0, spare: 0, live: 0, busy: 0 });
    this.slotOf = new Int16Array(store.start.length - 1).fill(-1); this.tile = new Int32Array(SLOTS).fill(-1); this.unit = new Array(SLOTS).fill(null); this.free = SIZES.map(() => []); this.free[0].push(this.make(0)); this.spare = bytesOf(SIZES[0]); // one mesh from the start, so the scene's material passes find `mat`
  }
  make(k) {
    const n = SIZES[k], g = new THREE.BufferGeometry(), at = (name, T, size, norm) => { const a = new THREE.BufferAttribute(new T(n * size), size, norm); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    const u = { k, tops: 0, all: 0, p: at('position', Float32Array, 3), n: at('normal', Int8Array, 4, true), f: at('aF', Float32Array, 4), d: at('aD', Int8Array, 4, true), i: new THREE.BufferAttribute(new Uint16Array(Math.ceil(n * PER)), 1), mesh: null };
    g.setIndex(u.i); g.boundingSphere = new THREE.Sphere(); g.boundingBox = new THREE.Box3(); const m = u.mesh = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.userData.sight = { mirror: false }; m.matrixAutoUpdate = false; m.visible = false; this.group.add(m); return u;
  }
  toss(u) { this.group.remove(u.mesh); u.mesh.geometry.dispose(); }
  drop(s) { // a slot is given up: its buffers wait in the pool, or go if enough are waiting
    const t = this.tile[s], u = this.unit[s]; this.tile[s] = -1; this.slotOf[t] = -1; this.fade[s] = 0; if (this.job === s) this.job = -1; if (!u) return; this.unit[s] = null; this.live--; u.mesh.visible = false; const b = bytesOf(SIZES[u.k]); if (this.spare + b > SPARE) this.toss(u); else { this.free[u.k].push(u); this.spare += b; }
  }
  commit(s) { // the bench's triangles move into buffers of their own
    const S = this.store, n = S.nv, m = S.ni + S.nj; this.job = -1; let k = 0; while (SIZES[k] < n || Math.ceil(SIZES[k] * PER) < m) k++;
    let u = null; for (let q = k; q < Math.min(SIZES.length, k + 2) && !u; q++) if (this.free[q].length) { u = this.free[q].pop(); this.spare -= bytesOf(SIZES[q]); } if (!u) u = this.make(k); this.unit[s] = u; this.live++;
    const put = (a, src, c) => { a.array.set(src.subarray(0, c)); a.clearUpdateRanges(); a.addUpdateRange(0, c); a.needsUpdate = true; }; put(u.p, S.P, n * 3); put(u.n, S.N, n * 4); put(u.f, S.F, n * 4); put(u.d, S.D, n * 4); u.i.array.set(S.I.subarray(0, S.ni)); u.i.array.set(S.J.subarray(0, S.nj), S.ni); u.i.clearUpdateRanges(); u.i.addUpdateRange(0, m); u.i.needsUpdate = true;
    u.tops = S.ni; u.all = m; const g = u.mesh.geometry, b = S.box; g.boundingBox.min.set(b[0], b[1], b[2]); g.boundingBox.max.set(b[3], b[4], b[5]); g.boundingBox.getBoundingSphere(g.boundingSphere);
  }
  // distance from a point to a tile, height above it included
  reach(t, x, y, z) { const S = this.store, i = t % S.nx, j = (t - i) / S.nx, dx = Math.max(0, Math.abs(S.X + (i + 0.5) * TILE - x) - TILE / 2), dy = Math.max(0, Math.abs(S.Y + (j + 0.5) * TILE - y) - TILE / 2), dz = Math.max(0, Math.abs(z - S.z[t]) - 4); return Math.sqrt(dx * dx + dy * dy + dz * dz); }
  next(z) { // nearest tile that is wanted and missing gets a slot
    const S = this.store, R = this.far + AHEAD, i0 = Math.max(0, Math.floor((Math.min(this.x, this.px) - R - S.X) / TILE)), i1 = Math.min(S.nx - 1, Math.floor((Math.max(this.x, this.px) + R - S.X) / TILE)), j0 = Math.max(0, Math.floor((Math.min(this.y, this.py) - R - S.Y) / TILE)), j1 = Math.min(S.ny - 1, Math.floor((Math.max(this.y, this.py) + R - S.Y) / TILE)); let best = -1, bd = R;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const t = j * S.nx + i; if (this.slotOf[t] >= 0 || S.start[t] === S.start[t + 1]) continue; const d = Math.min(this.reach(t, this.x, this.y, z), this.reach(t, this.px, this.py, z)); if (d < bd) { bd = d; best = t; } }
    if (best < 0) return false; let s = 0; while (s < SLOTS && this.tile[s] >= 0) s++; if (s === SLOTS) return false; this.tile[s] = best; this.slotOf[best] = s; this.fade[s] = 0; this.job = s; this.item = S.start[best]; S.begin(s); return true;
  }
  work(ms, z) { const S = this.store, t0 = performance.now(); let n = 0; while (ms === Infinity || performance.now() - t0 < ms) { if (this.job < 0 && !this.next(z)) return true; const end = S.start[this.tile[this.job] + 1]; if (this.item < end) { S.put(this.item++); n++; } else { if (n && performance.now() - t0 > ms * 0.6) return false; this.commit(this.job); n++; } } return false; }
  update(dt, cam, all = this.first) {
    const x = cam.x, y = -cam.z, z = cam.y, k = Math.hypot(x - this.x, y - this.y) > JUMP ? 0 : Math.min(1, dt * 4), h = dt > 0 ? 1 / dt : 0; this.vx = k ? this.vx + ((x - this.x) * h - this.vx) * k : 0; this.vy = k ? this.vy + ((y - this.y) * h - this.vy) * k : 0; this.x = x; this.y = y;
    const v = Math.hypot(this.vx, this.vy), a = v > 0.01 ? Math.min(1.5, 45 / v) : 0; this.px = x + this.vx * a; this.py = y + this.vy * a; // where the eye will be shortly
    for (let s = 0; s < SLOTS; s++) { const t = this.tile[s]; if (t < 0) continue; const d = this.reach(t, x, y, z); if (d > this.far + KEEP && this.reach(t, this.px, this.py, z) > this.far + AHEAD) this.drop(s); }
    const t0 = performance.now(); this.done = this.work(all ? Infinity : this.budget, z); this.busy = performance.now() - t0; this.first = false;
    for (let s = 0; s < SLOTS; s++) { const u = this.unit[s]; if (!u) continue; const d = this.reach(this.tile[s], x, y, z), show = d < this.far; u.mesh.visible = show; u.mesh.geometry.drawRange.count = d < this.near ? u.all : u.tops; this.fade[s] = all || !show ? 1 : Math.min(1, this.fade[s] + dt * 2.2); }
  }
}
