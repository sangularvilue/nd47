// Where the feet go after a jump (map, start place, saved view): on the top surface at that place, if somebody standing there can walk away again. Else on a lower
// one, else beside it. "Walk away" is tried, not guessed: a body feels its way over a grid with the same rules as the player until it stands on the open ground.
import { moveBody } from './solid.js';

const CELL = 0.6, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], none = { x: 0, y: 0, z: 0, zs: 0, vz: 0, r: 0.35, level: null, wx: 0, wy: 0 };

// Can a body at (x, y, z) get away? 2: to the bare ground, out of the near surroundings; 1: a good way, but not to the ground; 0: shut in
export function leaves(x, y, z, solid, ground, most = 1600) {
  const seen = new Set(), open = [[x, y, z]], b = { ...none }; let far = 0; const id = (x1, y1, z1) => `${Math.round((x1 - x) / CELL)},${Math.round((y1 - y) / CELL)},${Math.round(z1)}`; seen.add(id(x, y, z));
  for (let i = 0; i < open.length && i < most; i++) {
    const [px, py, pz] = open[i]; const d = Math.hypot(px - x, py - y); far = Math.max(far, d); if (d > 5 && pz <= ground.base(px, py, null) + 0.1 && (d > 11 || Math.abs(pz - z) > 1)) return 2;
    for (const [dx, dy] of DIRS) { b.x = px; b.y = py; b.z = b.zs = pz; b.vz = 0; moveBody(b, dx * CELL, dy * CELL, solid, ground, null); if (Math.hypot(b.x - px, b.y - py) < CELL * 0.4) continue; b.z = ground.at(b.x, b.y, null, b.z); const k = id(b.x, b.y, b.z); if (seen.has(k)) continue; seen.add(k); open.push([b.x, b.y, b.z]); }
  }
  return far > 11 ? 1 : 0;
}

export function land(x, y, solid, ground) {
  const clear = (px, py) => !solid || solid.depth(px, py, none.r) < 0.004; let best = null;
  const look = (px, py) => { if (!clear(px, py)) return null; for (const z of ground.stack(px, py)) { const k = leaves(px, py, z, solid, ground); if (k === 2) return { x: px, y: py, z }; if (k === 1) best ||= { x: px, y: py, z }; } return null; };
  const base = ground.base(x, y, null), plain = clear(x, y) && ground.stack(x, y).length === 1; if (plain && !ground.near(x, y)) return { x, y, z: base }; // open lawn: nothing to look for
  let q = look(x, y); for (let r = 0.75; !q && r < 9; r *= 1.5) for (let i = 0; i < 8 && !q; i++) q = look(x + Math.cos(i * Math.PI / 4) * r, y + Math.sin(i * Math.PI / 4) * r);
  return q || best || { x, y, z: ground.stack(x, y)[0] };
}
