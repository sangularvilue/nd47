// Where the animals live and what they do. Positions come from the survey: lakes, footpaths and measured trees.
// Animals are simulated on the CPU only near the camera; their limbs, wings and necks move in the vertex shader.
import * as THREE from 'three';
import { mulberry, inPoly } from '../../geo.js';
import { TER } from '../../terrain.js';
import { Herd, animalMaterial } from './kit.js';
import { mallard, swan, goose, gooseFlying, sparrow, starling, squirrel, WATERFOWL_POSE, SPARROW_POSE, SQUIRREL_POSE, FLAP } from './animals.js';

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), e0 = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), scl = new THREE.Vector3(), up = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3();
const place = (x, h, y, yaw, pitch, roll, s) => m4.compose(pos.set(x, h, -y), q0.setFromEuler(e0.set(pitch, yaw, roll)), scl.set(s, s, s));
// headings: yaw is a rotation about +y that carries +z to the direction (dx, dy) in plan metres
const yawOf = (dx, dy) => Math.atan2(dx, -dy);

export function lakesOf(data) {
  return data.areas.filter((a) => a.t === 'water' && a.o.length > 60).map((a) => {
    const X = a.o.map((p) => p[0]), Y = a.o.map((p) => p[1]), rings = [a.o, ...(a.hl || [])];
    const shore = (x, y) => { let d = 1e9; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const ax = r[j][0], ay = r[j][1], ex = r[i][0] - ax, ey = r[i][1] - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1), dx = ax + ex * t - x, dy = ay + ey * t - y; d = Math.min(d, dx * dx + dy * dy); } return inPoly([x, y], a.o, a.hl || []) ? Math.sqrt(d) : -Math.sqrt(d); };
    return { a, level: a.level ?? 0, bb: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], shore };
  });
}

// ---- ducks, swans and geese on the lakes, with their wakes
export function buildWaterfowl(ctx, U, lakes, { near = 14, share = 1, layer }) {
  const rng = mulberry(88), pv = [[0.07, 0.13], [0.17, 0.33], [0.11, 0.22]], ov = { rough: 0.6 };
  const kinds = [mallard, swan, goose].map((make, i) => new Herd(ctx.scene, [make(ctx.lite ? 0.6 : 1), make(0.4)], animalMaterial(ctx, 'fowl' + i, { pose: WATERFOWL_POSE(pv[i]), size: [0.021, 0.055, 0.04][i], second: i === 0, rim: [-0.14, -0.12, 0.6][i], ...ov }), [48, 6, 24][i], [near, 4, near >> 1][i]));
  const birds = [];
  lakes.forEach((w, li) => {
    const spot = (lo, hi) => { for (let k = 0; k < 400; k++) { const x = w.bb[0] + rng() * (w.bb[2] - w.bb[0]), y = w.bb[1] + rng() * (w.bb[3] - w.bb[1]), d = w.shore(x, y); if (d > lo && d < hi) return [x, y]; } return null; };
    const flock = (kind, n, lo, hi, r, sp) => { const c = spot(lo, hi); if (!c) return; const g = { x: c[0], y: c[1], tx: c[0], ty: c[1], t: rng() * 20, w, lo, hi, next: spot };
      for (let i = 0; i < n; i++) { let a = rng() * TAU, d = Math.sqrt(rng()) * r; if (kind === 1) { a = i * Math.PI + 0.6; d = 1.25; } /* a pair keeps a body's length apart */ birds.push({ kind, g, w, ox: Math.cos(a) * d, oy: Math.sin(a) * d, x: c[0] + Math.cos(a) * d, y: c[1] + Math.sin(a) * d, yaw: rng() * TAU, v: 0, sp: sp * (0.85 + rng() * 0.3), size: 0.93 + rng() * 0.13, hen: kind === 0 && i % 5 > 2 ? 1 : 0, ph: rng() * 50, act: 0, at: rng() * 12, turnv: 0, chk: rng(), safe: 1 }); } };
    for (let i = 0; i < Math.round(5 * share); i++) flock(0, 3 + (rng() * 4 | 0), 4, 16, 2.6, 0.32);
    flock(1, 2, 12, 60, 1.6, 0.4); for (let i = 0; i < Math.round(1.5 * share); i++) flock(2, 4 + (rng() * 3 | 0), 6, 30, 3.4, 0.36);
  });
  const maxW = 60, wa = new Float32Array(maxW * 4), wb = new Float32Array(maxW * 2), gq = new THREE.PlaneGeometry(1, 1), wg = new THREE.InstancedBufferGeometry(); wg.setIndex(gq.index); wg.setAttribute('position', gq.attributes.position); wg.setAttribute('aS', new THREE.InstancedBufferAttribute(wa, 4)); wg.setAttribute('aT', new THREE.InstancedBufferAttribute(wb, 2)); wg.instanceCount = 0;
  const wake = new THREE.Mesh(wg, new THREE.ShaderMaterial({ name: 'wake', transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uTime: U.uTime, uSun: U.uSun }, vertexShader: `#include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 aS; attribute vec2 aT; varying vec2 vP; varying vec2 vK; varying vec3 vW; varying float vYaw;
    void main() { float L = aT.y; vec2 q = vec2(position.x * L * 0.95, (0.42 - (position.y + 0.5)) * L); float s = sin(aS.w), c = cos(aS.w); vP = q; vK = aT; vYaw = aS.w; vec3 p = vec3(aS.x + c * q.x + s * q.y, aS.y, aS.z - s * q.x + c * q.y); vW = p; vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <logdepthbuf_vertex>
    }`, fragmentShader: `#include <common>
    #include <logdepthbuf_pars_fragment>
    uniform float uTime; uniform vec3 uSun; varying vec2 vP, vK; varying vec3 vW; varying float vYaw;
    float wave(vec2 p) { float L = vK.y, b = -p.y + 0.12 * L, a = abs(p.x); float arm = b * 0.36, w = 0.035 * L + b * 0.05;                      // two arms at 19.5 degrees with short diverging crests, and rings where the bird sits still
      float v = b > 0.0 ? exp(-pow(abs((a - arm) / w), 2.0)) * sin((a * 1.1 + b * 0.55) * 46.0 / L) + 0.35 * exp(-pow(abs(a / (arm + 0.05)), 2.0)) * sin(b * 34.0 / L) * smoothstep(0.0, 0.2 * L, b) : 0.0; v *= exp(-b * 2.6 / L) * vK.x;
      float r = length(p); v += (1.0 - vK.x) * 0.45 * sin(r * 60.0 / L - uTime * 5.0) * exp(-r * 7.0 / L); return v; }
    void main() {
      #include <logdepthbuf_fragment>
      float e = 0.012 * vK.y, h = wave(vP), hx = wave(vP + vec2(e, 0.0)) - h, hy = wave(vP + vec2(0.0, e)) - h; float s = sin(vYaw), c = cos(vYaw); vec2 g = vec2(c * hx + s * hy, -s * hx + c * hy) / e * 0.045 * vK.y * 0.5;
      vec3 V = normalize(cameraPosition - vW), n = normalize(vec3(-g.x, 1.0, -g.y)); vec3 r = reflect(-V, n), r0 = reflect(-V, vec3(0.0, 1.0, 0.0)); float F = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0), F0 = 0.03 + 0.97 * pow(1.0 - max(V.y, 0.0), 5.0);
      float d = (F - F0) * 1.6 + (r.y - r0.y) * 0.35; vec2 edge = smoothstep(vec2(0.0), vec2(0.18), 0.5 - abs(vec2(vP.x / (vK.y * 0.95), (vP.y / vK.y) + 0.08)));
      float sp = pow(max(dot(r, uSun), 0.0), 180.0) * 2.0, A = clamp(abs(d) * 1.2, 0.0, 0.45) * edge.x * edge.y; gl_FragColor = vec4(d > 0.0 ? vec3(0.75, 0.83, 0.95) : vec3(0.02, 0.035, 0.03), A); gl_FragColor.rgb += vec3(1.0, 0.8, 0.5) * sp; gl_FragColor.a = min(1.0, gl_FragColor.a + sp * 0.3 * edge.x * edge.y);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); wake.frustumCulled = false; wake.renderOrder = 4; wake.layers.set(layer); ctx.scene.add(wake);
  const L = [1.7, 3.4, 2.4], R2 = ctx.lite ? 140 * 140 : 330 * 330;
  return { birds, kinds, step(dt, cam, look) {
    for (const k of kinds) k.begin(); let nw = 0;
    for (const b of birds) {
      const dx = b.x - cam.x, dy = b.y + cam.z, d2 = dx * dx + dy * dy; if (d2 > R2) continue; const g = b.g;
      if (birds.lead !== g) { birds.lead = g; g.t -= dt; if (g.t < 0) { g.t = 18 + rng() * 30; for (let k = 0; k < 6; k++) { const a = rng() * TAU, r = 6 + rng() * 14, x = g.x + Math.cos(a) * r, y = g.y + Math.sin(a) * r, s = g.w.shore(x, y); if (s > g.lo && s < g.hi + 6) { g.x = x; g.y = y; break; } } } }
      b.at -= dt; if (b.at < 0) { const r = rng(); b.act = b.kind === 0 ? (r < 0.3 ? 1 : r < 0.42 ? 2 : r < 0.55 ? 3 : 0) : r < 0.3 ? 1 : 0; b.at = b.act === 2 ? 3 + rng() * 3 : 3 + rng() * 7; } // 1 dabble, 2 upend, 3 preen
      const tx = g.x + b.ox, ty = g.y + b.oy, ex = tx - b.x, ey = ty - b.y, el = Math.hypot(ex, ey), go = b.act === 2 ? 0 : clamp((el - 0.5) / 2, 0.08, 1); b.v += (b.sp * go * (1 + 0.25 * Math.sin(b.ph + U.uTime.value * 0.7)) - b.v) * Math.min(1, dt * 1.2);
      if (el > 0.4) { const want = yawOf(ex, ey), k = Math.min(1, dt * 0.7), old = b.yaw; b.yaw = turn(b.yaw, want, k); b.turnv += ((b.yaw - old) / Math.max(dt, 1e-3) - b.turnv) * 0.1; }
      const nx = b.x + Math.sin(b.yaw) * b.v * dt, ny = b.y - Math.cos(b.yaw) * b.v * dt; b.chk -= dt; if (b.chk < 0) { b.chk = 0.6; b.safe = b.w.shore(nx + Math.sin(b.yaw) * 1.2, ny - Math.cos(b.yaw) * 1.2) > 0.8; } if (b.safe) { b.x = nx; b.y = ny; } else b.v *= 0.8;
      const t = U.uTime.value + b.ph, bob = Math.sin(t * 1.9) * 0.004, tip = b.act === 2 ? smooth(Math.min(b.at, 1.2) / 1.2) : 0; b.dip = (b.dip || 0) + ((b.act === 1 ? [1.35, 1.5, 1.2][b.kind] * (0.65 + 0.35 * Math.sin(t * 2.4)) : b.act === 3 ? 0.5 : b.v > 0.1 ? 0.06 * Math.sin(t * 5) : 0) - (b.dip || 0)) * Math.min(1, dt * 4);
      const yawH = b.act === 3 ? 2.5 : 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.21 + 2); b.hy = (b.hy || 0) + (yawH - (b.hy || 0)) * Math.min(1, dt * 3);
      place(b.x, b.w.level + bob - 0.012 - tip * 0.03, b.y, b.yaw, 0.02 * Math.sin(t * 1.4) + tip * 1.25, 0.03 * Math.sin(t * 1.1), b.size); kinds[b.kind].put(m4, b.dip + tip * 0.4, b.hy, t * 9, b.hen, d2 < (b.kind === 1 ? 900 : 256) && (ctx.lite ? d2 < 80 : true));
      if (nw < maxW && d2 < 8100) { wa[nw * 4] = b.x; wa[nw * 4 + 1] = b.w.level + 0.016; wa[nw * 4 + 2] = -b.y; wa[nw * 4 + 3] = b.yaw; wb[nw * 2] = clamp(b.v / 0.22, 0, 1); wb[nw * 2 + 1] = L[b.kind] * (0.5 + 0.5 * clamp(b.v / 0.3, 0, 1)); nw++; }
    }
    for (const k of kinds) k.end(); wake.visible = nw > 0; wg.instanceCount = nw; if (nw) wg.attributes.aS.needsUpdate = wg.attributes.aT.needsUpdate = true;
  } };
}

// ---- a soft dark patch under small animals, which the sun cascades are too coarse to ground
export function buildContacts(ctx, U, max, layer) {
  const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), g = new THREE.InstancedBufferGeometry(); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); const a = new Float32Array(max * 4), b = new Float32Array(max * 4); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(b, 4)); let n = 0;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'contact', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: `#include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 aS, aT; varying vec2 vU; varying float vA; void main() { vU = position.xz * 2.0; vA = aT.z; vec2 q = position.xz * aT.xy; float s = sin(aS.w), c = cos(aS.w); vec4 mvPosition = viewMatrix * vec4(aS.x + c * q.x + s * q.y, aS.y, aS.z - s * q.x + c * q.y, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <logdepthbuf_vertex>
    }`, fragmentShader: `#include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec2 vU; varying float vA; void main() {
      #include <logdepthbuf_fragment>
      gl_FragColor = vec4(0.0, 0.0, 0.0, vA * pow(max(0.0, 1.0 - dot(vU, vU)), 1.5)); }` })); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.layers.set(layer); ctx.scene.add(mesh);
  return { begin() { n = 0; }, put(x, h, y, yaw, w, l, k) { if (n >= max) return; a[n * 4] = x; a[n * 4 + 1] = h; a[n * 4 + 2] = -y; a[n * 4 + 3] = yaw; b[n * 4] = w; b[n * 4 + 1] = l; b[n * 4 + 2] = k; n++; }, end() { mesh.visible = n > 0; g.instanceCount = n; if (n) g.attributes.aS.needsUpdate = g.attributes.aT.needsUpdate = true; } };
}

class Spots { // plan points in buckets, for picking one within a distance band without allocating
  constructor(list, s = 32) { this.s = s; this.m = new Map(); for (const p of list) { const k = this.key(p[0], p[1]); let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(p); } }
  key(x, y) { return Math.floor(x / this.s) * 8192 + Math.floor(y / this.s); }
  pick(x, y, lo, hi, rng, tries = 24) { for (let i = 0; i < tries; i++) { const a = rng() * TAU, r = lo + (hi - lo) * Math.sqrt(rng()), l = this.m.get(this.key(x + Math.cos(a) * r, y + Math.sin(a) * r)); if (!l) continue; const p = l[(rng() * l.length) | 0], d = Math.hypot(p[0] - x, p[1] - y); if (d >= lo && d <= hi) return p; } return null; }
}

// ---- sparrows: small parties picking over the walks; the whole party goes up when someone comes close
export function buildSparrows(ctx, U, spots, contacts, { groups = 5, size = 8 }) {
  const rng = mulberry(301), herd = new Herd(ctx.scene, [sparrow(ctx.lite ? 0.55 : 1), sparrow(0.38)], animalMaterial(ctx, 'sparrow', { pose: SPARROW_POSE, size: 0.0085, second: true, rough: 0.82 }), groups * size, Math.min(16, groups * size)); for (const im of [herd.near, herd.far]) im.userData.sight = { mirror: false };
  const G = Array.from({ length: groups }, () => ({ on: false, x: 0, y: 0, alarm: 0, birds: Array.from({ length: size }, (_, i) => ({ st: 0, t: rng(), dur: 1, wait: 0, x: 0, y: 0, h: 0, ax: 0, ay: 0, bx: 0, by: 0, yaw: rng() * TAU, ph: rng() * 9, arch: 2, hen: i % 2, peck: 0, size: 0.94 + rng() * 0.12 })) }));
  const drop = (g, p) => { g.on = true; g.x = p[0]; g.y = p[1]; for (const b of g.birds) { const a = rng() * TAU, r = 0.3 + rng() * 1.7; b.x = b.ax = b.bx = p[0] + Math.cos(a) * r; b.y = b.ay = b.by = p[1] + Math.sin(a) * r; b.st = 0; b.t = rng() * 2; b.h = 0; } };
  const lift = (g, p) => { g.x = p[0]; g.y = p[1]; for (const b of g.birds) { b.st = 2; b.wait = rng() * 0.35; const a = rng() * TAU, r = 0.3 + rng() * 2; b.ax = b.x; b.ay = b.y; b.bx = p[0] + Math.cos(a) * r; b.by = p[1] + Math.sin(a) * r; b.dur = Math.hypot(b.bx - b.ax, b.by - b.ay) / (6.5 + rng()); b.t = 0; b.arch = 1.6 + rng() * 2.6; } };
  return { groups: G, herd, drop, step(dt, cam, jump, px, py, shy = true) {
    herd.begin(); const cx = cam.x, cy = -cam.z, low = shy && cam.y - TER.h(cx, cy) < 3.2;
    for (const g of G) {
      if (!g.on || Math.hypot(g.x - cx, g.y - cy) > 85) { const p = spots.pick(cx, cy, jump ? 7 : 38, jump ? 45 : 70, rng, 6); if (!p) { g.on = false; continue; } drop(g, p); }
      let near = 1e9; for (const b of g.birds) if (b.st !== 2) { if (low) near = Math.min(near, Math.hypot(b.x - cx, b.y - cy)); near = Math.min(near, Math.hypot(b.x - px, b.y - py)); }
      g.alarm -= dt; if (near < 3.0 && g.alarm < 0) { const p = spots.pick(g.x * 2 - px, g.y * 2 - py, 9, 30, rng); if (p && Math.hypot(p[0] - px, p[1] - py) > 8) { lift(g, p); g.alarm = 3; } }
      for (const b of g.birds) {
        let pitch = 0, flap = 0, y = 0; b.t += dt;
        if (b.st === 0) { if (b.t > b.dur) { b.t = 0; const r = rng(); if (r < 0.55) { b.st = 1; b.dur = 0.13; const a = Math.hypot(b.x - g.x, b.y - g.y) > 2.2 ? yawOf(g.x - b.x, g.y - b.y) : b.yaw + (rng() - 0.5) * 1.7, l = 0.07 + rng() * 0.08; b.yaw = a; b.ax = b.x; b.ay = b.y; b.bx = b.x + Math.sin(a) * l; b.by = b.y - Math.cos(a) * l; } else { b.dur = 0.25 + rng() * 1.1; b.pk = rng() < 0.6 ? 1 : 0; } } const w = b.pk ? Math.sin(Math.min(1, b.t / b.dur) * Math.PI) : 0; b.peck += (w * 1.5 - b.peck) * Math.min(1, dt * 22); pitch = b.peck * 0.32; }
        else if (b.st === 1) { const k = Math.min(1, b.t / b.dur); b.x = b.ax + (b.bx - b.ax) * k; b.y = b.ay + (b.by - b.ay) * k; y = Math.sin(k * Math.PI) * 0.035; b.peck *= 0.8; if (k === 1) { b.st = 0; b.t = 0; b.dur = rng() < 0.5 ? 0.04 : 0.3 + rng(); b.pk = 0; } }
        else if (b.wait > 0) { b.wait -= dt; b.t = 0; }
        else { const k = Math.min(1, b.t / b.dur), s = k < 0.12 ? k * k / 0.12 * 0.5 + k * 0.5 : k; const nx = b.ax + (b.bx - b.ax) * s, ny = b.ay + (b.by - b.ay) * s, a = Math.sin(Math.pow(k, 0.7) * Math.PI), h = a * b.arch + 0.1 * Math.sin(b.t * 6 + b.ph) * a, vy = (h - b.h) / Math.max(dt, 1e-3); b.x = nx; b.y = ny; b.h = h; b.yaw = turn(b.yaw, yawOf(b.bx - b.ax, b.by - b.ay), Math.min(1, dt * 14)); pitch = clamp(-vy * 0.13, -0.8, 0.5) - 0.1; flap = k > 0.93 ? 1.1 : 0.55 + 0.45 * smooth(Math.sin(b.t * 9 + b.ph) + 0.7); b.peck = 0; if (k === 1) { b.st = 0; b.h = 0; b.t = 0; b.dur = 0.4; } }
        const gh = TER.h(b.x, b.y) + 0.058 + b.h + y, dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy, look = 0;
        place(b.x, gh, b.y, b.yaw, pitch, 0, b.size); herd.put(m4, (U.uTime.value + b.ph) * 82, flap, b.peck * 0.75 + look, b.hen, d2 < 49); if (d2 < 400 && b.h < 0.25) contacts.put(b.x, gh - y - b.h + 0.004, b.y, b.yaw, 0.07, 0.12, 0.5 * (1 - b.h * 4));
      }
    } herd.end();
  } };
}

// Radius and sway of a real trunk, read from whatever tree geometry stands at (x, y); null when no mesh is there yet
const profiles = new WeakMap();
function trunkAt(scene, x, y) {
  for (const o of scene.children) { if (!o.isInstancedMesh || !o.count || !o.geometry.attributes.position || o.geometry.attributes.iPose || o.geometry.attributes.position.count < 200) continue; const a = o.instanceMatrix.array;
    for (let i = 0; i < o.count; i++) { const k = i * 16; if (Math.abs(a[k + 12] - x) > 0.05 || Math.abs(a[k + 14] + y) > 0.05) continue; const sy = Math.hypot(a[k + 4], a[k + 5], a[k + 6]), sx = Math.hypot(a[k], a[k + 1], a[k + 2]); if (sy < 0.05) continue;
      let pr = profiles.get(o.geometry); if (pr === undefined) { const p = o.geometry.attributes.position, box = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox), H = box.max.y - box.min.y; if (H < 2) pr = null; else { const n = 10, c = new Float32Array(n * 3), cnt = new Float32Array(n), top = H * 0.4; for (let j = 0; j < p.count; j++) { const h = p.getY(j) - box.min.y, X = p.getX(j), Z = p.getZ(j); if (h > top || Math.hypot(X, Z) > H * 0.045) continue; const b = Math.min(n - 1, h / top * n | 0); c[b * 3] += X; c[b * 3 + 1] += Z; cnt[b]++; } let ok = 0; for (let b = 0; b < n; b++) if (cnt[b] > 5) { c[b * 3] /= cnt[b]; c[b * 3 + 1] /= cnt[b]; ok++; }
        for (let j = 0; j < p.count; j++) { const h = p.getY(j) - box.min.y, X = p.getX(j), Z = p.getZ(j); if (h > top || Math.hypot(X, Z) > H * 0.045) continue; const b = Math.min(n - 1, h / top * n | 0); c[b * 3 + 2] += Math.hypot(X - c[b * 3], Z - c[b * 3 + 1]); } for (let b = 0; b < n; b++) if (cnt[b] > 5) c[b * 3 + 2] /= cnt[b]; else if (b) for (let q = 0; q < 3; q++) c[b * 3 + q] = c[b * 3 - 3 + q]; pr = ok > 1 ? { c, n, top, y0: box.min.y } : null; } profiles.set(o.geometry, pr); }
      if (pr) return { pr, m: a.slice(k, k + 16), sx, sy }; } }
  return null;
}

// ---- fox squirrels: each keeps to one big tree, forages round it, sits up to eat, and goes up the trunk when pressed
export function buildSquirrels(ctx, U, homes, contacts, open, { count = 10, shells = 9, near = 5 }) {
  const rng = mulberry(77), herd = new Herd(ctx.scene, [squirrel(ctx.lite ? 0.6 : 1, shells), squirrel(ctx.lite ? 0.42 : 0.7, 0)], animalMaterial(ctx, 'squirrel', { pose: SQUIRREL_POSE, skin: 'fur', fur: 0.0085, rough: 0.9 }), count, near); for (const im of [herd.near, herd.far]) im.userData.sight = { mirror: false };
  const S = Array.from({ length: count }, () => ({ on: false, home: null, st: 0, t: 0, dur: 1, x: 0, y: 0, yaw: 0, tx: 0, ty: 0, ph: rng() * TAU, gait: 0, sit: 0, v: 0, up: 0, ang: 0, h: 0, goal: 0, trunk: null, look: 0, size: 0.94 + rng() * 0.14, taken: false }));
  const R = (s, h) => { const t = s.trunk; if (!t) { const H = s.home[2] * 16; axis[0] = s.home[0]; axis[1] = s.home[1]; return Math.max(0.09, H * 0.018 * (1 - h / H) + 0.05 * Math.exp(-h * 2.5)); } const { pr, m, sx, sy } = t, f = clamp(h / sy / pr.top * pr.n - 0.5, 0, pr.n - 1.001), i = f | 0, k = f - i, g = (q) => pr.c[i * 3 + q] * (1 - k) + pr.c[i * 3 + 3 + q] * k, X = g(0), Z = g(1); axis[0] = m[12] + m[0] * X + m[8] * Z + m[4] * h / sy; axis[1] = -(m[14] + m[2] * X + m[10] * Z + m[6] * h / sy); return g(2) * sx; }, axis = [0, 0];
  const goal = (s, far) => { for (let i = 0; i < 6; i++) { const a = rng() * TAU, r = 1.3 + rng() * (far ? 7 : 4), x = s.home[0] + Math.cos(a) * r, y = s.home[1] + Math.sin(a) * r; if (open(x, y)) { s.tx = x; s.ty = y; return; } } s.tx = s.x; s.ty = s.y; };
  const settle = (s, h) => { s.on = true; s.home = h; s.trunk = null; s.look = 0; s.up = 0; s.h = 0; goal(s, true); s.x = s.tx; s.y = s.ty; s.yaw = rng() * TAU; s.st = 1; s.t = 0; s.dur = 1 + rng() * 6; s.sit = 1; s.gait = 0; };
  return { list: S, herd, settle, step(dt, cam, jump, px, py, shy = true) {
    herd.begin(); const cx = cam.x, cy = -cam.z, low = shy && cam.y - TER.h(cx, cy) < 3.2;
    for (const s of S) {
      if (!s.on || Math.hypot(s.home[0] - cx, s.home[1] - cy) > 75) { const h = homes.pick(cx, cy, jump ? 6 : 34, jump ? 45 : 62, rng, 5); if (!h || S.some((o) => o !== s && o.on && o.home === h)) { s.on = false; continue; } settle(s, h); }
      if (!s.trunk && (s.look -= dt) < 0) { s.look = 1.5; if (Math.hypot(s.home[0] - cx, s.home[1] - cy) < 60) s.trunk = trunkAt(ctx.scene, s.home[0], s.home[1]); }
      let d = Math.hypot(s.x - px, s.y - py); if (low) d = Math.min(d, Math.hypot(s.x - cx, s.y - cy)); s.t += dt; let sitW = 0, tail = 2.2, pitch = 0, hop = 0;
      const flee = d < 4.2; if (flee && s.st < 3) { s.st = 3; s.t = 0; }
      if (s.st === 0 || s.st === 3) { // bounding to the next spot, or home
        const run = s.st === 3, r0 = R(s, 0.1) + 0.08; let tx = s.tx, ty = s.ty; if (run) { const a = Math.atan2(s.y - axis[1], s.x - axis[0]); tx = axis[0] + Math.cos(a) * r0; ty = axis[1] + Math.sin(a) * r0; }
        const ex = tx - s.x, ey = ty - s.y, l = Math.hypot(ex, ey), top = run ? 4.6 : 1.5; s.v += (Math.min(top, l * 5 + 0.25) - s.v) * Math.min(1, dt * 6); if (l > 0.03) s.yaw = turn(s.yaw, yawOf(ex, ey), Math.min(1, dt * 10));
        const st = Math.min(l, s.v * dt); if (l > 1e-4) { s.x += ex / l * st; s.y += ey / l * st; } s.ph += dt * (6 + s.v * 5.2); const c = Math.sin(s.ph); s.gait = 0.5 + 0.5 * c; hop = Math.max(0, Math.cos(s.ph)) * 0.022 * Math.min(1.6, s.v); pitch = -0.16 * Math.cos(s.ph) * Math.min(1, s.v);
        if (l < 0.06 && !run) { s.st = rng() < 0.6 ? 1 : 2; s.t = 0; s.dur = 2.5 + rng() * 6; s.v = 0; } if (run && l < 0.1) { s.st = 4; s.t = 0; s.up = 0; s.h = 0.02; s.ang = Math.atan2(s.y - axis[1], s.x - axis[0]); s.goal = 2.6 + rng() * 2.2; }
      } else if (s.st === 1) { sitW = 1; s.gait *= 0.9; tail = 1.2; if (s.t > s.dur) { s.st = rng() < 0.5 ? 2 : 0; s.t = 0; s.dur = 1 + rng() * 3; if (s.st === 0) goal(s, rng() < 0.5); if (rng() < 0.16) s.st = 3; } }
      else if (s.st === 2) { s.gait += (0.65 + 0.12 * Math.sin(s.t * 9) - s.gait) * Math.min(1, dt * 6); pitch = 0.2 + 0.05 * Math.sin(s.t * 13); if (s.t > s.dur) { s.st = rng() < 0.55 ? 1 : 0; s.t = 0; s.dur = 2 + rng() * 6; if (s.st === 0) goal(s, rng() < 0.4); } }
      s.sit += (sitW - s.sit) * Math.min(1, dt * 7); let climb = 0;
      if (s.st >= 4) { // 4 climbing, 5 clinging and watching, 6 coming down head first
        const dir = s.st === 4 ? 1 : s.st === 6 ? -1 : 0; if (dir) { const v = (s.st === 4 ? 2.1 : 0.9) * (0.55 + 0.45 * Math.sin(s.t * 6)); s.h += dir * v * dt; s.ph += dt * 21 * v / 2; s.gait = 0.5 + 0.5 * Math.sin(s.ph); } else s.gait += (0.35 - s.gait) * Math.min(1, dt * 5);
        const away = Math.atan2(axis[1] - py, axis[0] - px); if (s.st < 6 && d < 9) s.ang = turn(s.ang, away - 0.75, Math.min(1, dt * 0.8)); s.up = Math.min(1, s.up + dt * 6); if (dir < 0 && s.h < 0.12) { s.st = 0; goal(s, true); s.v = 0; const r = R(s, 0.1) + 0.05; s.x = axis[0] + Math.cos(s.ang) * r; s.y = axis[1] + Math.sin(s.ang) * r; s.yaw = yawOf(Math.cos(s.ang), Math.sin(s.ang)); }
        else if (s.st === 4 && s.h > s.goal) { s.st = 5; s.t = 0; s.dur = 4 + rng() * 8; } else if (s.st === 5 && s.t > s.dur && d > 7) { s.st = 6; s.t = 0; } climb = s.st >= 4 ? s.up : 0; }
      const t = U.uTime.value + s.ph * 0.02, d2 = (s.x - cx) ** 2 + (s.y - cy) ** 2, head = s.st === 5 ? 0.7 * Math.sin(t * 0.8) : 0.5 * Math.sin(t * 0.9) * Math.sin(t * 0.37);
      if (climb > 0) { const r = R(s, s.h) + 0.004, ca = Math.cos(s.ang), sa = Math.sin(s.ang), sg = s.st === 6 || (s.st === 5 && s.dur > 9) ? -1 : 1; s.x = axis[0] + ca * r; s.y = axis[1] + sa * r; up.set(ca, 0.0, -sa); fw.set(0, sg, 0).addScaledVector(up, -0.02).normalize(); rt.crossVectors(up, fw); up.crossVectors(fw, rt); m4.makeBasis(rt, up, fw); q1.setFromRotationMatrix(m4); q0.setFromEuler(e0.set(0, s.yaw, 0)).slerp(q1, smooth(climb)); m4.compose(pos.set(s.x, TER.h(s.home[0], s.home[1]) - (s.trunk ? 0.15 : 0) + s.h + 0.12 * climb, -s.y), q0, scl.setScalar(s.size)); }
      else { const g = TER.h(s.x, s.y) + 0.02; place(s.x, g + hop, s.y, s.yaw, pitch, 0, s.size); if (d2 < 900) contacts.put(s.x, g + 0.012, s.y, s.yaw, 0.16, 0.3 - 0.1 * s.sit, 0.5); }
      herd.put(m4, s.gait, smooth(s.sit) * (1 - climb), t * tail + s.ph * 0.4, head, d2 < 60);
    } herd.end();
  } };
}

// ---- starlings wheeling round the Dome before roost: one draw, flown entirely in the vertex shader
export function buildFlock(ctx, U, centre, count, layer) {
  const g0 = starling(), g = new THREE.InstancedBufferGeometry(); g.setIndex(g0.index); for (const k of ['position', 'normal', 'aPart']) g.setAttribute(k, g0.attributes[k]); const rng = mulberry(61), a = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { let x, y, z, l; do { x = rng() * 2 - 1; y = rng() * 2 - 1; z = rng() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1); a.set([x, y, z, rng()], i * 4); } g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'flock', side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uSun: U.uSun, uC: { value: centre } }, vertexShader: `#include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 aS; attribute vec2 aPart; uniform float uTime; uniform vec3 uSun, uC; varying vec3 vC;
    vec3 fly(float t) {
      float s = t - aS.w * 3.2 - (aS.x + 1.0) * 1.1, a = s * 0.19 + 0.5 * sin(s * 0.07), R = 62.0 + 26.0 * sin(s * 0.113 + 1.0); vec3 c = vec3(cos(a) * R, 14.0 * sin(s * 0.21) + 7.0 * sin(s * 0.47 + 2.0), sin(a) * R);
      float w = t * 0.35 + aS.y * 1.3, k = 1.0 + 0.45 * sin(t * 0.43); vec3 o = aS.xyz; o.xz = mat2(cos(w), sin(w), -sin(w), cos(w)) * o.xz; o *= vec3(13.0 * k, 6.5 / k + 2.0 * sin(o.x * 3.0 + t * 0.9), 13.0); o.y += 3.0 * sin(o.x * 0.16 + t * 1.1);
      return uC + c + o + 0.35 * sin(vec3(1.7, 2.3, 1.9) * t + aS.wxy * 40.0); }
    void main() {
      float t = uTime; vec3 p0 = fly(t), v = fly(t + 0.12) - p0, v1 = fly(t + 0.5) - fly(t + 0.38), f = normalize(v), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)); float bank = clamp(dot(v1 - v, r) * 5.0, -1.1, 1.1); vec3 u = cross(f, r); r = normalize(r - u * bank); u = cross(f, r);
      vec3 q = position; float ph = t * 58.0 + aS.w * 90.0, beat = smoothstep(-0.5, 0.2, sin(t * 2.6 + aS.w * 60.0)); if (aPart.x > 2.5) { float a = (sin(ph) * 0.85 * beat + 0.12) * aPart.y; q.y += sin(a) * abs(q.x); q.x *= cos(a) * mix(0.72, 1.0, beat); }
      float z = distance(p0, cameraPosition), s = max(1.0, z / 260.0); vec4 mvPosition = viewMatrix * vec4(p0 + (r * q.x + u * q.y + f * q.z) * s, 1.0); gl_Position = projectionMatrix * mvPosition;
      vec3 n = normalize(r * normal.x + u * normal.y + f * normal.z); vC = vec3(0.026, 0.025, 0.03) * (0.8 + 0.6 * n.y) + vec3(1.0, 0.72, 0.42) * 0.07 * max(0.0, dot(n, uSun)); vC += vec3(0.5, 0.55, 0.62) * (1.0 - exp(-z * 0.0009));
      #include <logdepthbuf_vertex>
    }`, fragmentShader: `#include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 vC; void main() {
      #include <logdepthbuf_fragment>
      gl_FragColor = vec4(vC, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.layers.set(layer); ctx.scene.add(m); return m;
}

// ---- geese crossing the sky in long skeins
export function buildSkeins(ctx, U, centre, skeins, layer) {
  const n = skeins.reduce((s, k) => s + k.n, 0), herd = new Herd(ctx.scene, [gooseFlying(ctx.lite ? 0.5 : 0.8), gooseFlying(0.4)], animalMaterial(ctx, 'skein', { pose: FLAP(0.07, 0.03), size: 0.045, rough: 0.8 }), n, 6, false), rng = mulberry(12); for (const im of [herd.near, herd.far]) im.layers.set(layer);
  const B = []; skeins.forEach((k) => { let l = 0, r = 0; for (let i = 0; i < k.n; i++) { const left = i && (i % 3 ? i % 2 : 1); const j = i ? (left ? ++l : ++r) : 0; B.push({ k, side: left ? -1 : 1, j, ph: rng() * TAU, jx: rng() - 0.5, jz: rng() - 0.5, rate: 0.96 + rng() * 0.08 }); } });
  return { herd, birds: B, step(cam) { herd.begin(); const t = U.uTime.value; for (const b of B) { const k = b.k, along = ((t * 15 + k.start) % k.span) - k.span / 2, c = Math.cos(k.dir), s = Math.sin(k.dir), back = b.j * 1.75 + b.jz * 0.7 + 0.35 * Math.sin(t * 0.4 + b.ph), out = b.side * (b.j * 1.5 + b.jx * 0.5) + 0.3 * Math.sin(t * 0.31 + b.ph * 2) + 2.5 * Math.sin((t - b.j * 0.35) * 0.16), f = along - back;
    const x = centre[0] + k.off * s + f * c + out * s, y = centre[1] - k.off * c + f * s - out * c, h = k.h + 0.35 * Math.sin(t * 0.7 + b.ph) + 3 * Math.sin((t - b.j * 0.3) * 0.11); const d2 = (x - cam.x) ** 2 + (y + cam.z) ** 2 + (h - cam.y) ** 2; if (d2 > 1.7e6) continue; place(x, h, y, yawOf(c, s), 0.03, 0.05 * Math.sin(t * 0.5 + b.ph), 1); herd.put(m4, t * 21 * b.rate + b.ph - b.j * 0.55, 0.62, 0, 0, d2 < 900); } herd.end(); } };
}

export { Spots };
// Every animal in fixed poses on open lawn, for tools/stage.html?zoo
export function buildZoo(herds, contacts, x0, y0) {
  const { fowl, sparrows, squirrels, skeins } = herds, h = (x, y) => TER.h(x, y);
  return () => {
    for (const k of [...fowl.kinds, sparrows.herd, squirrels.herd, skeins.herd]) k.begin(); contacts.begin();
    const at = (herd, dx, dy, dh, yaw, pitch, a, b, c, d, w = 0, near = true) => { place(x0 + dx, h(x0 + dx, y0 + dy) + dh, y0 + dy, yaw, pitch, 0, 1); herd.put(m4, a, b, c, d, near); if (w) contacts.put(x0 + dx, h(x0 + dx, y0 + dy) + 0.004, y0 + dy, yaw, w, w * 1.9, 0.5); };
    const q = squirrels.herd; at(q, -1.2, 0, 0, 1.2, 0, 0.15, 0, 1, 0.2, 0.16); at(q, -0.6, 0, 0.02, 1.4, 0, 1, 0, 2, 0, 0.16); at(q, 0, 0, 0, 0.9, 0, 0, 1, 1, 0.3, 0.16); at(q, 0.5, 0, 0, 1.4, 0, 0, 1, 1, 0, 0.16, false);
    const s = sparrows.herd; at(s, -0.3, -0.6, 0, 1.2, 0, 0, 0, 0, 0, 0.07); at(s, -0.05, -0.6, 0, 1.9, 0, 0, 0, 0, 1, 0.07); at(s, 0.2, -0.6, 0, 1.2, 0.3, 0, 0, 1, 0, 0.07); at(s, 0.5, -0.55, 0.25, 1.4, -0.2, 1.2, 0.8, 0, 0);
    at(fowl.kinds[0], 1.4, 0, 0.0, 1.3, 0, 0, 0.2, 0, 0); at(fowl.kinds[0], 2.1, 0, 0.0, 1.3, 0, 0, 0, 0, 1); at(fowl.kinds[2], 3.2, 0.2, 0, 1.3, 0, 0, 0.1, 0, 0); at(fowl.kinds[1], 4.9, 0.6, 0, 1.2, 0, 0, 0.1, 0, 0);
    at(skeins.herd, 3, 2, 2.2, 1.4, 0, 1.4, 0.62, 0, 0); at(skeins.herd, 5.2, 2, 2.2, 1.4, 0, 4.4, 0.62, 0, 0);
    for (const k of [...fowl.kinds, sparrows.herd, squirrels.herd, skeins.herd]) k.end(); contacts.end();
  };
}
