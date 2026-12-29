// Which windows look out on a tree: the crowns mirrored in a pane (glassAt in masonry.js) are invented, so they are kept to windows that have a real one opposite. Looked up once for every window, when it is built.
const G = 16, grid = new Map(), key = (x, y) => Math.floor(x / G) * 4096 + Math.floor(y / G); let any = false;
/** trees: [x, y, height, ...] of campus.json, after every change of the list */
export function setTrees(trees) { grid.clear(); any = trees.length > 0; for (const [x, y, h] of trees) if (h > 0.25) { const k = key(x, y); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(x, y); } } // h: share of 16 m, lower ones are shrubs
/** x, y: plan position of a window, nx, ny: the way it looks (unit length). True without a list */
export function treeOpposite(x, y, nx, ny) {
  if (!any) return true;
  for (let d = 8; d <= 56; d += G) for (let s = -1; s <= 1; s++) { const l = grid.get(key(x + nx * d - ny * s * G, y + ny * d + nx * s * G)); if (l) for (let i = 0; i < l.length; i += 2) { const u = l[i] - x, v = l[i + 1] - y, f = u * nx + v * ny, e = Math.abs(v * nx - u * ny); if (f > 4 && f < 60 && e < 5 + 0.3 * f) return true; } }
  return false;
}

// Which windows belong to people who live there: residence halls, religious houses, the inn, the houses of the town. The others are offices, classrooms, laboratories: blinds, no curtains, nothing on the walls
const HOME = /^(Corby|Columba|Old College|Presbytery|Moreau|Holy Cross House|Visitation|Fischer|Morris Inn)/, walls = new Map();
export const isHome = (b) => b.bt === 'dormitory' || !b.n || HOME.test(b.n);
/** buildings: with their walls [x0, y0, x1, y1, ...] */
export function setHomes(buildings) { walls.clear(); for (const b of buildings) { const h = isHome(b); for (const w of b.w || []) { const L = Math.hypot(w[2] - w[0], w[3] - w[1]), n = Math.ceil(L / G) + 1, seen = new Set(); for (let i = 0; i <= n; i++) seen.add(key(w[0] + (w[2] - w[0]) * i / n, w[1] + (w[3] - w[1]) * i / n)); for (const k of seen) { let l = walls.get(k); if (!l) walls.set(k, l = []); l.push(w, h); } } } }
/** the nearest wall within four metres says whose window it is; true without one */
export function homeAt(x, y) { let d = 16, h = true; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = walls.get(key(x + i * 4, y + j * 4)); if (l && (i || j) && l === walls.get(key(x, y))) continue; if (l) for (let k = 0; k < l.length; k += 2) { const w = l[k], ex = w[2] - w[0], ey = w[3] - w[1], t = Math.max(0, Math.min(1, ((x - w[0]) * ex + (y - w[1]) * ey) / (ex * ex + ey * ey || 1))), q = (x - w[0] - ex * t) ** 2 + (y - w[1] - ey * t) ** 2; if (q < d) { d = q; h = l[k + 1]; } } } return h; }
