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
