// The long edges of the drawn campus, for tools/test_doors.mjs: a wall drawn round a doorway must not run on past its own end. As a program (node tools/longedges.mjs) it prints those of a campus where no such door opens.
import { fileURLToPath } from 'node:url';
export const LONG = 5;
export function longEdges(tris) { const s = new Set(); tris((q) => { for (const [i, j] of [[0, 3], [3, 6], [6, 0]]) if (Math.hypot(q[i] - q[j], q[i + 1] - q[j + 1]) > LONG) s.add([q[i], q[i + 1], q[i + 2], q[j], q[j + 1], q[j + 2]].map((v) => v.toFixed(1)).join(' ')); }); return s; }
// edges of now that leave, in plan, every edge of before by more than half a metre: [length, x, y, height, x, y, height], the longest first
export function strays(now, before) {
  const C = 4, grid = new Map(), key = (x, y) => Math.floor(x / C) * 100003 + Math.floor(y / C), num = (s) => s.split(' ').map(Number);
  for (const l of before) { const e = num(l), n = Math.max(1, Math.ceil(Math.hypot(e[3] - e[0], e[4] - e[1]) / 2)); let last = null; for (let k = 0; k <= n; k++) { const c = key(e[0] + (e[3] - e[0]) * k / n, e[1] + (e[4] - e[1]) * k / n); if (c !== last) { if (!grid.has(c)) grid.set(c, []); grid.get(c).push(e); last = c; } } }
  const far = (x, y, e) => { const a = e[3] - e[0], b = e[4] - e[1], t = Math.max(0, Math.min(1, ((x - e[0]) * a + (y - e[1]) * b) / (a * a + b * b || 1))); return Math.hypot(e[0] + a * t - x, e[1] + b * t - y); }, out = [];
  for (const l of now) { if (before.has(l)) continue; const e = num(l), L = Math.hypot(e[3] - e[0], e[4] - e[1]), n = Math.ceil(L); let free = 0;
    for (let k = 0; k <= n; k++) { const x = e[0] + (e[3] - e[0]) * k / n, y = e[1] + (e[4] - e[1]) * k / n; let hit = false; for (let i = -1; i < 2 && !hit; i++) for (let j = -1; j < 2 && !hit; j++) hit = (grid.get(key(x + i * C, y + j * C)) || []).some((f) => far(x, y, f) < 0.6); if (!hit) free++; }
    if (free) out.push([L, ...e]); }
  return out.sort((a, b) => b[0] - a[0]);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const { campus } = await import('./nodeworld.mjs'), { tris } = await campus({ openings: false }); process.stdout.write([...longEdges(tris)].join('\n') + '\n', () => process.exit(0)); }
