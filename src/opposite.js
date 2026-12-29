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
