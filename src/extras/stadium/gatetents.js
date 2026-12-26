// The white tents before the gates and what the stewards have set up under them (plan: gateplan.js). No lettering and no marks on anything.
import * as THREE from 'three';
import { Mesh3 } from './bowl.js';
import { TENTS, lanes } from './gateplan.js';

const EAVE = 2.75, PEAK = 4.55, DROP = 0.32;
export function gateTents(g, { lite = false } = {}) { // g(x, y): height of the ground
  const cloth = new Mesh3(), pole = new Mesh3(), kit = new Mesh3(), glow = new Mesh3(), colliders = [], up = [0, 1, 0], n = lite ? 3 : 6, GREY = [0.09, 0.095, 0.10], PALE = [0.55, 0.56, 0.56], BLUE = [0.03, 0.07, 0.17];
  for (const t of TENTS) {
    const h0 = Math.max(...[0, t.L / 2, t.L].flatMap((s) => [-1, 1].map((k) => g(...t.at(s, k * t.w / 2))))), B = t.L / 3, W = t.w / 2, P = (s, o, h) => { const p = t.at(s, o); return [p[0], h0 + h, -p[1]]; }, G = (s, o, h) => { const p = t.at(s, o); return [p[0], g(...p) + h, -p[1]]; }, yaw = Math.atan2(t.u[1], t.u[0]);
    for (let k = 0; k < 3; k++) {
      const s0 = k * B + 0.05, s1 = (k + 1) * B - 0.05, c = (s0 + s1) / 2, H = (s1 - s0) / 2, sag = (q) => EAVE + (PEAK - EAVE) * (0.72 * q + 0.28 * q * q * q); // cloth pulled up to a point hangs a little hollow
      for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const p = (v, q) => { const e = (1 - q); return ax ? P(c + sg * H * e, v * W * e, sag(q)) : P(c + v * H * e, sg * W * e, sag(q)); }, hint = ax ? [t.u[0] * sg, 1.5, -t.u[1] * sg] : [t.n[0] * sg, 1.5, -t.n[1] * sg];
        for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const q0 = j / n, q1 = (j + 1) / n, v0 = i / 2 - 1, v1 = (i + 1) / 2 - 1; cloth.quad(p(v0, q0), p(v1, q0), p(v1, q1), p(v0, q1), hint); }
        const m = lite ? 6 : 14, side = [hint[0], 0, hint[2]]; for (let i = 0; i < m; i++) { const f = (x, d) => { const v = x / m * 2 - 1, b = d ? DROP * (0.72 + 0.28 * Math.abs(Math.sin(x * Math.PI / 2))) : 0, w = 1 + 0.006 * Math.sin(x * 2.1) * (d ? 1 : 0); return ax ? P(c + sg * H * w, v * W, EAVE - b) : P(c + v * H, sg * W * w, EAVE - b); }; cloth.quad(f(i, 1), f(i + 1, 1), f(i + 1, 0), f(i, 0), side, 0.96); } }
      for (const s of [s0 + 0.08, s1 - 0.08]) for (const o of [-W + 0.08, W - 0.08]) { pole.beam(G(s, o, 0), P(s, o, EAVE), 0.07); pole.box(G(s, o, 0), 0.24, 0.015, 0.24, yaw); }
      for (const o of [-W + 0.08, W - 0.08]) pole.beam(P(s0, o, EAVE - 0.04), P(s1, o, EAVE - 0.04), 0.05); for (const s of [s0 + 0.08, s1 - 0.08]) pole.beam(P(s, -W, EAVE - 0.04), P(s, W, EAVE - 0.04), 0.05); pole.beam(P(c, 0, EAVE - 0.05), P(c, 0, PEAK - 0.03), 0.06); for (const o of [-W, W]) for (const s of [s0, s1]) pole.beam(P(s, o, EAVE - 0.05), P(c, 0, EAVE - 0.05), 0.03);
      for (const s of k ? [s1 - 0.08] : [s0 + 0.08, s1 - 0.08]) for (const o of [-1, 1]) { const q = o * (W + 0.0), f = G(s, q + o * 0.34, 0); kit.box(f, 0.5, 0.42, 0.4, yaw, PALE); } // ballast blocks at the feet
    }
    for (const s of lanes(t)) { // a frame to walk through, a table beside it with trays, a steward's bin
      const o = -0.9; for (const e of [-0.46, 0.46]) { kit.box(G(s + e, o, 0), 0.11, 2.12, 0.62, yaw, GREY); kit.box(G(s + e, o, 0), 0.16, 0.05, 0.72, yaw, GREY); } kit.box(G(s, o, 2.1), 1.05, 0.2, 0.4, yaw, GREY); glow.box(G(s, o + 0.205, 2.17), 0.3, 0.05, 0.015, yaw);
      const x = s + 1.55; kit.box(G(x, o + 0.2, 0.7), 0.76, 0.045, 1.83, yaw, [0.62, 0.62, 0.6]); for (const a of [-0.3, 0.3]) for (const b of [-0.72, 0.72]) kit.beam(G(x + a, o + 0.2 + b, 0), G(x + a * 0.9, o + 0.2 + b * 0.9, 0.7), 0.03, GREY); for (const [b, y] of [[-0.45, 0.06], [0.12, -0.04], [0.6, 0.1]]) { kit.box(G(x + y * 0.3, o + 0.2 + b, 0.745), 0.32, 0.09, 0.42, yaw + y, [0.16, 0.165, 0.17]); }
      kit.box(G(s - 1.35, o - 0.1, 0), 0.58, 0.95, 0.6, yaw, BLUE); kit.box(G(s - 1.35, o - 0.1, 0.95), 0.64, 0.08, 0.68, yaw, [0.02, 0.045, 0.11]);
      const box = (a, b, w, d) => colliders.push({ o: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => t.at(a + i * w, b + j * d)), low: 1, n: '' }); box(x, o + 0.2, 0.4, 0.93); box(s - 1.35, o - 0.1, 0.32, 0.34); for (const e of [-0.46, 0.46]) box(s + e, o, 0.08, 0.33);
    }
  }
  return { colliders, group(M) { const G = new THREE.Group(); G.name = 'gate tents'; const near = new THREE.Group(), add = (q, m, to = G) => { const o = q.mesh(M(m), true); if (o) { o.receiveShadow = true; to.add(o); } };
    add(cloth, new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.62, emissive: 0xdfe4ea, emissiveIntensity: 0.16, vertexColors: true, side: THREE.DoubleSide })); // light comes through the cloth
    add(pole, new THREE.MeshStandardMaterial({ color: 0xd4d6d6, roughness: 0.35, metalness: 0.6, vertexColors: true })); add(kit, new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05, vertexColors: true }), near); add(glow, new THREE.MeshStandardMaterial({ color: 0x0a1a0c, emissive: 0x39d060, emissiveIntensity: 1.4 }), near); G.add(near); G.userData.near = near; return G; } };
}
