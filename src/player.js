// The agent: suit, red tie, shaved head. Third-person movement with building collision.
import * as THREE from 'three';

export function makeAgent() {
  const suit = new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: 0.62, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x4a4c55) });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.55 });
  const tie = new THREE.MeshPhysicalMaterial({ color: 0x9c0e1a, roughness: 0.35, sheen: 0.8, sheenColor: new THREE.Color(0xff5060) });
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xe3bb98, roughness: 0.48, sheen: 0.25, sheenColor: new THREE.Color(0xffc0a0) });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.18, metalness: 0.1 });
  const root = new THREE.Group();
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const hips = new THREE.Group(); hips.position.y = 0.98; root.add(hips);
  // jacket: tapered torso, shoulders, skirt below the waist
  const torso = add(hips, new THREE.CylinderGeometry(0.2, 0.17, 0.56, 16), suit, 0, 0.33); torso.scale.z = 0.62;
  add(hips, new THREE.CylinderGeometry(0.175, 0.19, 0.2, 16), suit, 0, -0.02).scale.z = 0.65;
  const sh = add(hips, new THREE.CapsuleGeometry(0.07, 0.36, 4, 10), suit, 0, 0.6); sh.rotation.z = Math.PI / 2; sh.scale.z = 1.3;
  // shirt V, collar, tie, lapels
  const v = add(hips, new THREE.PlaneGeometry(0.1, 0.26), shirt, 0, 0.5, 0.127); v.rotation.x = -0.12;
  add(hips, new THREE.TorusGeometry(0.068, 0.018, 6, 14), shirt, 0, 0.66, 0.0).rotation.x = Math.PI / 2 - 0.2;
  const tk = add(hips, new THREE.BoxGeometry(0.035, 0.03, 0.02), tie, 0, 0.615, 0.12);
  const tb = add(hips, new THREE.BoxGeometry(0.05, 0.3, 0.012), tie, 0, 0.45, 0.133); tb.rotation.x = -0.1;
  for (const s of [-1, 1]) { const lp = add(hips, new THREE.BoxGeometry(0.06, 0.28, 0.012), suit, s * 0.06, 0.5, 0.132); lp.rotation.z = s * 0.28; lp.rotation.x = -0.1; }
  add(hips, new THREE.CylinderGeometry(0.052, 0.06, 0.1, 10), skin, 0, 0.7);
  // head: smooth skull, jaw, ears, subtle brow
  const head = new THREE.Group(); head.position.y = 0.85; hips.add(head);
  add(head, new THREE.SphereGeometry(0.108, 24, 18), skin).scale.set(0.9, 1.08, 1.0);
  const jaw = add(head, new THREE.SphereGeometry(0.085, 16, 12), skin, 0, -0.05, 0.02); jaw.scale.set(0.95, 0.8, 1.0);
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.022, 8, 6), skin, s * 0.098, -0.005, 0).scale.set(0.5, 1.2, 0.9);
  // limbs with pivots
  const limb = (r, len, mat) => { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2 - r * 0.5, 0); return new THREE.Mesh(g, mat); };
  const mk = (x, y, r, len, mat, parent) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(limb(r, len, mat)); parent.add(p); return p; };
  const armL = mk(-0.245, 0.6, 0.052, 0.52, suit, hips), armR = mk(0.245, 0.6, 0.052, 0.52, suit, hips);
  for (const a of [armL, armR]) { add(a, new THREE.CylinderGeometry(0.047, 0.047, 0.03, 10), shirt, 0, -0.6); add(a, new THREE.SphereGeometry(0.045, 10, 8), skin, 0, -0.66).scale.set(0.8, 1.2, 1); }
  const legL = mk(-0.1, 0.0, 0.068, 0.84, suit, hips), legR = mk(0.1, 0.0, 0.068, 0.84, suit, hips);
  for (const l of [legL, legR]) { const s = add(l, new THREE.CapsuleGeometry(0.05, 0.16, 4, 8), shoe, 0, -0.965, 0.05); s.rotation.x = Math.PI / 2; s.scale.set(1.1, 1, 0.7); }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  root.userData = { armL, armR, legL, legR, hips, phase: 0 };
  return root;
}

export function animateAgent(agent, speed, dt) {
  const u = agent.userData;
  u.phase += dt * (speed > 3 ? 9.5 : 6.2) * Math.min(1, speed);
  const amp = speed < 0.1 ? 0 : speed > 3 ? 0.9 : 0.45;
  u.amp = THREE.MathUtils.lerp(u.amp || 0, amp, 1 - Math.exp(-dt * 10));
  const s = Math.sin(u.phase) * u.amp;
  u.legL.rotation.x = s; u.legR.rotation.x = -s;
  u.armL.rotation.x = -s * 0.8; u.armR.rotation.x = s * 0.8;
  u.hips.position.y = 0.98 + Math.abs(Math.cos(u.phase)) * 0.04 * u.amp;
}

// Spatial hash of polygon edges for circle-vs-wall collision.
export class Collider {
  // polys: {o: ring, hl?: rings} closed polygons, or {segs: [[a, b], ...]} open wall segments
  constructor(polys, cell = 25) {
    this.cell = cell; this.grid = new Map(); this.polys = polys;
    const add = (a, b) => {
      const x0 = Math.floor(Math.min(a[0], b[0]) / cell), x1 = Math.floor(Math.max(a[0], b[0]) / cell);
      const y0 = Math.floor(Math.min(a[1], b[1]) / cell), y1 = Math.floor(Math.max(a[1], b[1]) / cell);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ',' + y; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push([a, b]); }
    };
    for (const p of polys) {
      if (p.segs) { for (const [a, b] of p.segs) add(a, b); continue; }
      for (const ring of [p.o, ...(p.hl || [])]) for (let i = 0; i < ring.length; i++) add(ring[i], ring[(i + 1) % ring.length]);
    }
  }
  edgesNear(x, y, r) {
    const out = new Set(), c = this.cell;
    for (let gx = Math.floor((x - r) / c); gx <= Math.floor((x + r) / c); gx++) for (let gy = Math.floor((y - r) / c); gy <= Math.floor((y + r) / c); gy++) { const e = this.grid.get(gx + ',' + gy); if (e) for (const s of e) out.add(s); }
    return out;
  }
  // push point (x,y) out of all edges within radius r
  resolve(x, y, r) {
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      for (const [a, b] of this.edgesNear(x, y, r)) {
        const ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey; if (L2 < 1e-6) continue;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / L2));
        const px = a[0] + ex * t, py = a[1] + ey * t, dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
        if (d < r && d > 1e-6) { x = px + (dx / d) * r; y = py + (dy / d) * r; moved = true; }
      }
      if (!moved) break;
    }
    return [x, y];
  }
  // fraction (0..1) along p0→p1 of the first wall hit, 1 if clear
  raycast(x0, y0, x1, y1) {
    let best = 1;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2 + 1;
    for (const [a, b] of this.edgesNear(mx, my, r)) {
      const dx = x1 - x0, dy = y1 - y0, ex = b[0] - a[0], ey = b[1] - a[1];
      const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0] - x0) * ey - (a[1] - y0) * ex) / den, u = ((a[0] - x0) * dy - (a[1] - y0) * dx) / den;
      if (t >= 0 && t < best && u >= 0 && u <= 1) best = t;
    }
    return best;
  }
}

// Rocketbox business-suit avatar as the agent. One gait phase drives walk and run together, so the feet stay in step while the two blend,
// and the phase advances with the distance covered, so they never slide.
const STRIDE = { walk: 1.373, run: 3.9 }; // m/s the clips were captured at (run is measured from the feet when the clip loads)
export function makeRocketAgent(kit, cloneAvatar) {
  const av = kit.hero;
  if (!av) return null;
  const obj = cloneAvatar(av);
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.userData.part === 'opacity') o.visible = false; } }); // shaved head
  const root = new THREE.Group(), lean = new THREE.Group(); lean.add(obj); root.add(lean);
  const mixer = new THREE.AnimationMixer(obj), clip = (n) => kit.clips[n];
  const act = (n) => (clip(n) ? mixer.clipAction(clip(n)) : null);
  const acts = { idle: act('m_idle_neutral_01'), walk: act('m_walk_neutral_02'), run: act('m_run_neutral_01') };
  for (const a of Object.values(acts)) if (a) { a.play(); a.setEffectiveWeight(0); }
  const feet = []; obj.traverse((o) => { if (/^Bip01_?[LR]_?Foot$/.test(o.name.replace(/ /g, '_'))) feet.push(o); });
  // sample one cycle: ground speed of the planted foot, and where the left foot lands (to line the two cycles up)
  const measure = (n) => {
    const a = acts[n]; if (!a || feet.length < 2) return { speed: STRIDE[n], at: 0 }; for (const k in acts) acts[k]?.setEffectiveWeight(k === n ? 1 : 0); const D = a.getClip().duration, N = 48, p = new THREE.Vector3(), rows = [];
    for (let i = 0; i <= N; i++) { mixer.setTime(0); a.time = D * i / N; mixer.update(0); obj.updateMatrixWorld(true); rows.push(feet.map((f) => { f.getWorldPosition(p); return [p.y, p.z]; })); }
    const lo = Math.min(...rows.flat().map((r) => r[0])), v = []; for (let i = 0; i < N; i++) for (let f = 0; f < 2; f++) if (rows[i][f][0] < lo + 0.025 && rows[i + 1][f][0] < lo + 0.025) v.push(-(rows[i + 1][f][1] - rows[i][f][1]) / (D / N)); v.sort((x, y) => x - y);
    let at = 0, best = -1e9; for (let i = 0; i < N; i++) { const z = rows[i][0][1] - rows[i][1][1]; if (z > best) { best = z; at = i / N; } } const s = v[v.length >> 1]; return { speed: s > 0.5 && s < 9 ? s : STRIDE[n], at };
  };
  const gait = { walk: measure('walk'), run: measure('run') }; for (const a of Object.values(acts)) if (a) { a.time = 0; a.setEffectiveWeight(0); } if (acts.idle) acts.idle.setEffectiveWeight(1); mixer.update(0);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 v; void main() { v = uv * 2.0 - 1.0; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec2 v; void main() {\n#include <logdepthbuf_fragment>\n float d = 1.0 - smoothstep(0.0, 1.0, length(v)); gl_FragColor = vec4(0.0, 0.0, 0.0, d * d * 0.6); }' })); blob.position.y = 0.03; blob.renderOrder = 2; root.add(blob);
  root.userData = { mixer, acts, gait, lean, w: 0, v: 0, phase: 0, h: null, turn: 0 };
  return root;
}
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
export function animateRocketAgent(agent, speed, dt, heading = 0) {
  const u = agent.userData, { acts, gait } = u; if (dt <= 0) return;
  u.v += (speed - u.v) * (1 - Math.exp(-dt * 12)); const v = u.v; // smoothed ground speed
  const move = THREE.MathUtils.smoothstep(v, 0.05, 0.9), run = THREE.MathUtils.smoothstep(v, 2.2, 4.2), W = move * (1 - run), R = move * run;
  const Dw = acts.walk?.getClip().duration || 1, Dr = acts.run?.getClip().duration || 0.7; // cycle rate that keeps the planted foot still
  u.phase = (u.phase + dt * THREE.MathUtils.clamp(v / ((1 - run) * gait.walk.speed * Dw + run * gait.run.speed * Dr), 0.35, 1.55 / (run ? Dr : Dw)) * (move > 0.01 ? 1 : 0)) % 1;
  acts.idle?.setEffectiveWeight(1 - move);
  for (const [n, w, D] of [['walk', W, Dw], ['run', R, Dr]]) { const a = acts[n]; if (!a) continue; a.setEffectiveWeight(w); a.timeScale = 0; a.time = ((u.phase + gait[n].at) % 1) * D; }
  // lean into turns and into the run
  const dh = u.h == null ? 0 : wrap(heading - u.h) / dt; u.h = heading; u.turn += (THREE.MathUtils.clamp(dh, -5, 5) - u.turn) * (1 - Math.exp(-dt * 7));
  u.lean.rotation.z = -u.turn * v * 0.012; u.lean.rotation.x = run * 0.05;
  u.mixer.update(dt);
}
