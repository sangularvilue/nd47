// Numbers behind the walks: node tools/walks/check.mjs [campus.json]
// Every metre of every footpath must be covered once, on the ground, with no gaps and no overlaps at junctions.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL, fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'walks-'));
fs.writeFileSync(dir + '/package.json', '{"type":"module"}'); fs.copyFileSync(root + '/src/extras/walks/plan.js', dir + '/plan.js'); fs.copyFileSync(root + '/src/geo.js', dir + '/geo0.js');
fs.writeFileSync(dir + '/geo.js', fs.readFileSync(root + '/src/geo.js', 'utf8').replace(/import \* as THREE from 'three';/, 'const THREE = {};')); fs.writeFileSync(dir + '/terrain.js', fs.readFileSync(root + '/src/terrain.js', 'utf8').replace(/import \* as THREE from 'three';/, 'const THREE = {};'));
const { plan, chains, areaOf, half, drape, boxOf, Grid } = await import(pathToFileURL(dir + '/plan.js')), { Terrain } = await import(pathToFileURL(dir + '/terrain.js'));
const data = JSON.parse(fs.readFileSync(process.argv[2] || root + '/data/campus.json')), tags = JSON.parse(fs.readFileSync(root + '/data/walks.json')).ways;
const T = new Terrain(Uint8Array.from(Buffer.from(fs.readFileSync(root + '/data/dtm.b64.txt', 'utf8'), 'base64')).buffer, data.bounds);
const t0 = performance.now(), P = plan(data, tags), t1 = performance.now();
let tris = 0, polys = 0, err = 0, areaIn = 0, areaOut = 0; const G = new Grid(4);
for (const p of P.pieces) { areaIn += areaOf(p.P); G.add({ q: p.P, box: boxOf(p.P), cell: p.cell }); drape(p.P, T, (t) => { polys++; tris += t.length - 2; areaOut += areaOf(t); const c = [0, 1].map((k) => t.reduce((s, q) => s + q[k], 0) / t.length), z = t.reduce((s, q) => s + T.h(...q), 0) / t.length; err = Math.max(err, Math.abs(z - T.h(...c))); }); }
const t2 = performance.now(), inside = (q, x, y, e) => q.every((a, i) => { const b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / L > -e; });
const hits = (x, y, e) => { let n = 0; for (const o of G.near([x - 0.01, y - 0.01, x + 0.01, y + 0.01])) if (inside(o.q, x, y, e)) n++; return n; };
let len = 0, hole = 0, off = 0, offBad = 0, twice = 0; const bad = [];
for (const c of P.chains) if (!c.steps) for (let i = 0; i + 1 < c.p.length; i++) { const [a, b] = [c.p[i], c.p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.25)); len += L; for (let k = 0; k < n; k++) for (const w of [0, -0.8, 0.8]) { const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / L * w * c.w / 2, y = a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / L * w * c.w / 2, h = hits(x, y, 0.003); if (w === 0) { if (!h) { hole += L / n; bad.push([x, y]); } } else { off++; if (!h) offBad++; } if (hits(x, y, -0.004) > 1) twice++; } }
// cracks at junctions: a fine lattice around every shared node
let jn = 0, jp = 0, jg = 0; for (const n of P.nodes.values()) { if (n.ch.size < 2 || [...n.ch].some((c) => c.steps)) continue; jn++; const r = Math.min(...[...n.ch].map((c) => c.w / 2)) * 0.9; for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const x = i / 7 * r, y = j / 7 * r; if (Math.hypot(x, y) > r) continue; const p = [n.p[0] + x + 0.0037, n.p[1] + y + 0.0021]; if (![...n.ch].some((c) => c.cells.some((q) => inside(q.q, p[0], p[1], 0)))) continue; jp++; if (!hits(p[0], p[1], 0.003)) jg++; } }
console.log(JSON.stringify({ footpath_m: +len.toFixed(0), uncovered_centre_m: +hole.toFixed(2), uncovered_side_pct: +(100 * offBad / off).toFixed(3), covered_twice_samples: twice, junctions: jn, junction_samples: jp, junction_gap_samples: jg, max_height_error_mm: +(err * 1000).toFixed(4), area_m2: Math.round(areaIn), area_lost_by_draping_m2: +(areaIn - areaOut).toFixed(3), slabs_runs: P.chains.length, pieces: P.pieces.length, polygons: polys, triangles: tris, edge_strips: P.edges.length, corners: P.corners.length, plan_ms: Math.round(t1 - t0), drape_ms: Math.round(t2 - t1) }, null, 1)); if (bad.length) console.log('first holes', bad.slice(0, 5)); fs.rmSync(dir, { recursive: true });
