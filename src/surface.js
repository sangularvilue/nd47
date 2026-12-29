// How high is what is drawn at a plan point? The one answer for everybody and everything that stands on it: crowds, routes, games, tailgates, the player.
//   SURF.h(x, y)   the paved or bare ground: terrain, or whatever has been laid on it there
//   (a function marked .deck counts however high it stands over the ground: a dock over the bed of a lake)
//   SURF.at(x, y)  the same with steps climbed: flights and stoops registered with the engine (src/engine/solid.js, Ground)
// Whoever draws a surface above the terrain says so once: SURF.add((x, y) => height or null), or SURF.mesh(object) for one that is only triangles.
// Ask when the campus is built, not while it is being built: what is not laid yet is not known.
import { TER } from './terrain.js';

const parts = [], TALL = 0.35, C = 1; // what stands higher than TALL over the ground is no floor for feet
export const SURF = {
  kerb: () => false, // is this on a kerb stone, where nobody stands for long? set by the world
  steps: null, // the engine's Ground, once there is one
  get count() { return parts.length; }, // grows as things are built
  add(f) { parts.push(f); return f; },
  mesh(root) { let f = null; root.userData.later = true; parts.push((x, y, g) => (f ||= triangles(root))(x, y, g)); return root; }, // read at the first question, when it stands where it belongs
  h(x, y) { const g = TER.h(x, y); let b = g; for (let i = 0; i < parts.length; i++) { const h = parts[i](x, y, g); if (h != null && h > b && (h < g + 3 * TALL || parts[i].deck)) b = h; } return b; },
  at(x, y) { return SURF.steps ? SURF.steps.at(x, y, null, SURF.h(x, y), true) : SURF.h(x, y); },
  // both feet of somebody who looks along h: the ground under them, the higher one if they are not level
  feet(x, y, h) { const c = Math.cos(h) * 0.1, s = Math.sin(h) * 0.1; const a = SURF.at(x + c, y + s), b = SURF.at(x - c, y - s); return Math.max(a, b) - Math.min(0.02, Math.abs(a - b) / 2); }, // a sole gives a little, neither foot hangs in the air
};

function triangles(root) { // the level faces of a drawn thing, in cells of a metre
  const T = [], cell = new Map(), key = (i, j) => i * 100003 + j; root.updateWorldMatrix(true, true);
  root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh) return; const p = o.geometry.attributes.position, ix = o.geometry.index, e = o.matrixWorld.elements, n = ix ? ix.count : p.count, q = new Float64Array(9);
    for (let t = 0; t < n; t += 3) {
      for (let k = 0; k < 3; k++) { const i = ix ? ix.getX(t + k) : t + k, a = p.getX(i), b = p.getY(i), c = p.getZ(i); q[k * 3] = e[0] * a + e[4] * b + e[8] * c + e[12]; q[k * 3 + 2] = e[1] * a + e[5] * b + e[9] * c + e[13]; q[k * 3 + 1] = -(e[2] * a + e[6] * b + e[10] * c + e[14]); }
      const D = (q[3] - q[0]) * (q[7] - q[1]) - (q[6] - q[0]) * (q[4] - q[1]); if (Math.abs(D) < 1e-6) continue;
      const zx = (q[5] - q[2]) * (q[7] - q[1]) - (q[8] - q[2]) * (q[4] - q[1]), zy = (q[3] - q[0]) * (q[8] - q[2]) - (q[6] - q[0]) * (q[5] - q[2]), gx = zx / D, gy = zy / D; if (gx * gx + gy * gy > 1) continue;
            const id = T.length; T.push(...q, gx, gy); for (let i = Math.floor(Math.min(q[0], q[3], q[6]) / C); i <= Math.max(q[0], q[3], q[6]) / C; i++) for (let j = Math.floor(Math.min(q[1], q[4], q[7]) / C); j <= Math.max(q[1], q[4], q[7]) / C; j++) { const k = key(i, j); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(id); }
    } });
  const Q = new Float64Array(T); T.length = 0;
  const side = (x, y, a, b) => (Q[b] - Q[a]) * (y - Q[a + 1]) - (Q[b + 1] - Q[a + 1]) * (x - Q[a]);
  return (x, y, g) => { const l = cell.get(key(Math.floor(x / C), Math.floor(y / C))); if (!l) return null; let best = null; for (const o of l) { const a = side(x, y, o, o + 3), b = side(x, y, o + 3, o + 6), c = side(x, y, o + 6, o), e = 1e-6; if (!((a >= -e && b >= -e && c >= -e) || (a <= e && b <= e && c <= e))) continue; const h = Q[o + 2] + Q[o + 9] * (x - Q[o]) + Q[o + 10] * (y - Q[o + 1]); if (h < g + TALL && (best == null || h > best)) best = h; } return best; };
}
