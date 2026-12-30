// node tools/light/world.mjs OUT : what the light model needs to know of the campus as the game lays it out today, after every step that moves, adds or takes out something:
// OUT.world.json { trees, areas, roads, buildings } and OUT.ground.f32, the ground on scene.py's 1 m grid (metres over DATUM, row 0 in the south). For tools/light/scene.py.
import fs from 'node:fs'; import { campus } from '../nodeworld.mjs';
const out = process.argv[2], { data, TER } = await campus(), [X0, Y0, X1, Y1] = data.bounds, W = X1 - X0, H = Y1 - Y0, G = new Float32Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) G[j * W + i] = TER.h(X0 + i + 0.5, Y0 + j + 0.5);
const flat = (a) => a.map(([x, y]) => [x, y]);
fs.writeFileSync(out + '.ground.f32', Buffer.from(G.buffer));
fs.writeFileSync(out + '.world.json', JSON.stringify({ trees: data.trees.map((t) => [t[0], t[1], t[2], t[3] ? 1 : 0]), areas: data.areas.map((a) => ({ t: a.t, o: flat(a.o), hl: (a.hl || []).map(flat) })), roads: data.roads.map((r) => ({ f: r.f, w: r.w, p: flat(r.p) })),
  buildings: data.buildings.map((b) => ({ id: b.id, n: b.n || '', bt: b.bt, h: b.h, g: b.g ?? null, o: flat(b.o), hl: (b.hl || []).map(flat), w: b.w, m: b.m })) }));
console.log(`${data.trees.length} trees, ${data.areas.length} areas, ${data.roads.length} roads, ${data.buildings.length} buildings`); process.exit(0);
