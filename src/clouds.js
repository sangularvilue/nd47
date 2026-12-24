// The wind that carries the clouds, for the sky (src/sky.js) and for the shadows they throw on the ground (src/gi.js). A pure function of time.
// The deck is baked for one moment (tools/sky/clouds.c). It is slid along its own plane, so near clouds pass overhead while the far ones hardly move;
// before the slide would show, a deck that starts afresh upwind fades in over it.
import * as THREE from 'three';

const P = 240, SPEED = 7;                          // seconds per round, metres a second at cloud height
// The one wind of the campus, metres a second near the ground (world x, z): light, from the west-north-west. Trees, flags, smoke, leaves, water and clouds all take it from here (G.wind)
export const WIND = new THREE.Vector2(0.8, 0.3);
export const CLOUDS = { u: { uSlideA: { value: new THREE.Vector4() }, uSlideB: { value: new THREE.Vector4() } } }; // x, z: metres downwind (world axes); w: weight
export function slideClouds(t) {
  const w = WIND, l = Math.hypot(w.x, w.y) || 1, a = ((t / P + 0.5) % 1 + 1) % 1 - 0.5, b = a - Math.sign(a || 1), k = 0.5 * THREE.MathUtils.smoothstep(Math.abs(a) * 2, 0.8, 1), m = P * SPEED / l;
  CLOUDS.u.uSlideA.value.set(w.x * a * m, w.y * a * m, 0, 1 - k); CLOUDS.u.uSlideB.value.set(w.x * b * m, w.y * b * m, 0, k);
}
slideClouds(0);
// how much of the sun reaches a world point right now, for shafts and lens (the ground reads the same map in src/gi.js)
export function sunThrough(x, z) {
  const m = CLOUDS.map; if (!m) return 1; let s = 0;
  for (const v of [CLOUDS.u.uSlideA.value, CLOUDS.u.uSlideB.value]) { if (!v.w) continue; const i = Math.max(1, Math.min(m.w - 3, (x - v.x) / m.c + m.w / 2 - 0.5)), j = Math.max(1, Math.min(m.h - 3, (z - v.y) / m.c + m.h / 2 - 0.5)), a = Math.floor(i), b = Math.floor(j), f = i - a, g = j - b, k = b * m.w + a; s += v.w * ((m.d[k] * (1 - f) + m.d[k + 1] * f) * (1 - g) + (m.d[k + m.w] * (1 - f) + m.d[k + m.w + 1] * f) * g); }
  return s;
}
