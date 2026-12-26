// The test bench for walks (tools/stage.html?m=walks): the real ground shader and turf under them, plus, with &sample, one 30 m stretch of each kind with a junction.
import { prepareGodQuad } from '../../godquad.js';
import { buildGrass } from '../../grass.js';
import { G, installMaterial } from '../../materials.js';
import { TER } from '../../terrain.js';
import { chains } from './plan.js';
export async function setup(ctx, { loadGround, GroundMaps, setGround, groundMaterial, terrainTiles }) {
  const { data, scene, renderer, lite } = ctx, q = new URLSearchParams(location.search), base = document.createElement('base'); base.href = new URL('../../../', import.meta.url).href; document.head.prepend(base);
  await prepareGodQuad(data); TER.t.carveWater(data.areas.filter((a) => a.t === 'water' || a.t === 'fountain')); { const t = TER.t.texture(); G.terr.value = t.tex; G.terrB.value.copy(t.bounds); }
  const kit = await loadGround(renderer, lite), out = { update() {} }; let trees = data.trees;
  if (q.has('sample')) { // open lawn on the South Quad: a concrete walk with a branch, and a paved court beside it
    const [x, y] = [-60, -420], way = (p, w = 2.6) => ({ t: 'footway', f: 1, w, p: p.map(([a, b]) => [x + a, y + b]), n: '' }), near = (p) => Math.hypot(p[0] - x, p[1] - y) < 60;
    data.roads = [way([[-22, 0], [-8, 0.6], [0, 1.2], [8, 1.2], [22, 0]]), way([[0, 1.2], [7, 9], [12, 20]], 2.6), way([[0, 1.2], [-3, -14]], 1.8)]; data.areas = [{ t: 'plaza', o: [[-22, 6], [-6, 6.4], [-6.3, 14], [-22, 13.6]].map(([a, b]) => [x + a, y + b]), hl: [] }]; data.buildings = data.buildings.filter((b) => !near(b.c)); trees = data.trees = [[x + 5, y - 5, 1, 0], [x - 12, y - 6, 1, 0]];
    out.chains = chains(data, {}); out.squares = data.areas;
  }
  const maps = out.maps = new GroundMaps(data, kit); setGround(kit, maps); const gm = groundMaterial({ lite, tiles: lite }), land = terrainTiles(gm); installMaterial(gm, null); scene.add(land);
  out.finish = (mat) => { for (const m of mat || []) installMaterial(m, null); if (!q.has('nograss')) { const g = buildGrass(scene, maps, lite ? 'lite' : 'ultra'); g.mesh.traverse((o) => { if (o.material) installMaterial(o.material, null); }); out.update = () => { g.update(ctx.camera); land.userData.update(ctx.camera.position); }; } else out.update = () => land.userData.update(ctx.camera.position); };
  return out;
}
