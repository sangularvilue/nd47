// Whoever walks the church is lit by the place where they stand. The six-sided light bake that the walls use is read at the person's
// position and stands in for sky, sun and surroundings while their meshes are drawn; nothing else in the frame sees the change, and
// their materials stay as they are.
import * as THREE from 'three';
import { GRID, GI_SCALE } from './plan.js';

const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, W = [0.33, 0.33, 0.33], SIDES = 6;
const lum = (a, i = 0) => a[i] * W[0] + a[i + 1] * W[1] + a[i + 2] * W[2];

// data: the bake as uploaded (six sides next to each other in x, square roots); p in the building frame -> 18 numbers, light on +x -x +y -y +z -z
export function lightAt(data, p, amb, hero, out, G = GRID, flat = false) {
  const [nx, ny, nz] = G.n, g = [0, 1, 2].map((k) => Math.min(G.n[k] - 1.001, Math.max(0, (p[k] - G.lo[k]) / G.step - 0.5))), i = g.map(Math.floor), f = g.map((v, k) => v - i[k]);
  out.fill(0);
  for (let c = 0; c < 8; c++) { const dx = c & 1, dy = (c >> 1) & 1, dz = c >> 2, w = (dx ? f[0] : 1 - f[0]) * (dy ? f[1] : 1 - f[1]) * (dz ? f[2] : 1 - f[2]); if (!w) continue;
    for (let s = 0; s < SIDES; s++) { const a = ((i[2] + dz) * ny + i[1] + dy) * nx * SIDES * 4 + (s * nx + i[0] + dx) * 4; for (let k = 0; k < 3; k++) { const v = data[a + k] / 255; out[s * 3 + k] += v * v * GI_SCALE * w; } } }
  if (flat) { for (let i = 0; i < 18; i++) out[i] *= amb; return out; }
  // the same eye for bright and dark as giAt() in shade.js
  const dim = 0.8 * step(39, 41, p[2]), nv = hero ? step(9, 15, p[2]) : 0, pow = -0.28 + 0.32 * nv; void nz;
  for (let s = 0; s < SIDES; s++) { const o = s * 3, l = out[o] * 0.3 + out[o + 1] * 0.55 + out[o + 2] * 0.15, t = [1.62, 1.42, 1.34]; for (let k = 0; k < 3; k++) out[o + k] += (l * t[k] - out[o + k]) * dim; const q = amb * (Math.max(lum(out, o), 0.004) / 0.45) ** pow; for (let k = 0; k < 3; k++) out[o + k] *= q; }
  return out;
}

export function personLight({ renderer, scene, toWorld, amb, hero, grid = GRID, flat = false }) {
  const now = new Float32Array(18), want = new Float32Array(18), one = new Float32Array(18), P = renderer.properties, seen = new WeakSet(), N = new THREE.Matrix3().setFromMatrix4(toWorld), dir = new THREE.Vector3(), dirV = new THREE.Vector3();
  const sky = new THREE.Color(), ground = new THREE.Color(), key = new THREE.Color(), kept = []; let data = null, fresh = true, on = false, mix = 0, env = 0, env0 = 0;
  const L = { sky, ground, key, dir, on: () => on };
  function swap(material, camera) {
    const u = P.get(material).uniforms; if (!u?.hemisphereLights) return; const h = u.hemisphereLights.value, d = u.directionalLights.value, s = u.directionalLightShadows.value;
    for (const q of h) { kept.push(q.skyColor, q.skyColor.clone(), q.groundColor, q.groundColor.clone()); q.skyColor.lerp(sky, mix); q.groundColor.lerp(ground, mix); }
    dirV.copy(dir).transformDirection(camera.matrixWorldInverse); dirV.x += dirV.x < 0 ? -0.35 : 0.35; dirV.y += 0.4; dirV.z += 1.7; dirV.normalize(); /* the key comes round to the side we look from, or dark cloth shows no folds */ for (const q of d) { kept.push(q.direction, q.direction.clone(), q.color, q.color.clone()); q.direction.lerp(dirV, mix).normalize(); q.color.lerp(key, mix); }
    for (const q of s) { kept.push(q, q.shadowIntensity); q.shadowIntensity *= 1 - mix; }
  }
  const restore = () => { for (let i = 0; i < kept.length; i += 2) { if (typeof kept[i + 1] === 'number') kept[i].shadowIntensity = kept[i + 1]; else kept[i].copy(kept[i + 1]); } kept.length = 0; };
  function take(mesh) { // light uniforms go up only when the program changes: ask for that before and after
    if (seen.has(mesh)) return; seen.add(mesh); const b = mesh.onBeforeRender, a = mesh.onAfterRender;
    mesh.onBeforeRender = function (r, sc, cam, g, m, gr) { b.call(this, r, sc, cam, g, m, gr); if (!on || !m.isMeshStandardMaterial) return; swap(m, cam); env0 = scene.environmentIntensity; scene.environmentIntensity += (env - env0) * mix; r.state.useProgram(null); };
    mesh.onAfterRender = function (r, sc, cam, g, m, gr) { a.call(this, r, sc, cam, g, m, gr); if (!on || !m.isMeshStandardMaterial) return; restore(); scene.environmentIntensity = env0; r.state.useProgram(null); };
  }
  return Object.assign(L, {
    set(d) { data = d; }, rest() { on = false; mix = 0; fresh = true; },
    update(dt, inside, u, y, v, body) { // y: the floor under the feet
      mix = Math.min(1, Math.max(0, mix + (inside ? dt : -dt) * 1.6)); on = mix > 0 && !!data && !!body; if (!on || !inside) { if (!on) { fresh = true; mix = 0; } return; } // through the door it changes over with the picture, in half a second
      want.fill(0); for (const h of [0.55, 1.1, 1.65]) { lightAt(data, [u, y + h, v], amb, hero, one, grid, flat); for (let i = 0; i < 18; i++) want[i] += one[i] / 3; }
      const k = fresh ? 1 : 1 - Math.exp(-dt * 5); fresh = false; for (let i = 0; i < 18; i++) now[i] += (want[i] - now[i]) * k;
      // the brightest side becomes a broad key light, what is left comes from above and below
      const x = lum(now, 0) - lum(now, 3), z = lum(now, 12) - lum(now, 15), up = lum(now, 6), n = Math.hypot(x, z), wx = Math.abs(x) / (Math.abs(x) + Math.abs(z) + 1e-6), sx = x > 0 ? 0 : 3, sz = z > 0 ? 12 : 15, mid = (lum(now, 0) + lum(now, 3) + lum(now, 12) + lum(now, 15)) / 4;
      dir.set(x, 0.55 * n + 0.12 * up + 1e-3, z).applyMatrix3(N).normalize(); const pale = (c, m) => { const l = (c.r + c.g + c.b) / 3; c.r += (l - c.r) * m; c.g += (l - c.g) * m; c.b += (l - c.b) * m; return c; };
      key.setRGB(...[0, 1, 2].map((c) => now[sx + c] * wx + now[sz + c] * (1 - wx))); { const l = (key.r + key.g + key.b) / 3; key.multiplyScalar(Math.min(1.5 * n + 0.25 * up, 1.4 * l + 0.2 * up) / Math.max(l, 1e-4)); } pale(key, 0.35);
      const low = Math.max(mid - 0.5 * n, 0.45 * mid); sky.setRGB(now[6], now[7], now[8]); ground.setRGB(now[9], now[10], now[11]); pale(sky, 0.35); pale(ground, 0.35); const m = (sky.r + sky.g + sky.b + ground.r + ground.g + ground.b) / 6, f = Math.max(1, low / Math.max(m, 1e-4)); sky.multiplyScalar(f); ground.multiplyScalar(f);
      for (const c of [sky, ground]) c.multiplyScalar(1.05); key.multiplyScalar(2.5); env = Math.min(0.5, 0.24 * (up * 0.5 + mid)); /* cloth and skin also mirror the lit room */ L.mean = mid; L.up = up; body.traverse((o) => { if (o.isMesh) take(o); });
    },
  });
}
