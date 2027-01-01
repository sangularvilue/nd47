// Self-contained additions to the campus. Each src/extras/<name>.js exports
//   async build(ctx) -> null | { update?(dt, camPos, player), stats? }
// ctx: { THREE, scene, T, data, L, world, TER, renderer, camera, sunDir, quality ('ultra'|'high'|'low'), lite (phone), stage (true in stage.html),
//        colliders: push { o: ring, hl?: rings } or { segs: [[a, b], ...] } in plan metres,
//        replaceWalls(buildingId, segs): swap a building's collision outline for wall segments with a door gap,
//        engine: doors that open, steps to climb, E prompts: engine.registerDoor({...}), see src/engine.js (stage.html: __stage.walk() tries it),
//        rooms: push { inside(x, y) -> bool, floorY(x, y) -> world height, exposure? } for walkable interiors at ground level,
//        areas: push { name, inside(x, y) } for location cards }
// A failing module is skipped with a warning; it never stops the campus from loading.
import * as THREE from 'three';
import * as walls from './extras/walls.js';
import * as turf from './extras/turf.js';
import * as walks from './extras/walks.js';
import * as roofs from './extras/roofs.js';
import * as crossroads from './extras/crossroads.js';
import * as doors from './extras/doors.js';
import * as faces from './extras/faces.js';
import * as clothing from './extras/clothing.js';
import * as stadium from './extras/stadium.js';
import { fault } from './health.js';
import * as basilica from './extras/basilica.js';
import * as basilicaFront from './extras/basilica_front.js';
import * as mainhall from './extras/mainhall.js';
import * as statues from './extras/statues.js';
import * as corby from './extras/corby.js';
import * as streetscape from './extras/streetscape.js';
import * as planting from './extras/planting.js';
import * as atmosphere from './extras/atmosphere.js';
import * as people2 from './extras/people2.js';
import * as dressing from './extras/dressing.js';
import * as fountain from './extras/fountain.js';

export const MODULES = { walls, turf, walks, roofs, doors, faces, clothing, stadium, basilica, basilicaFront, mainhall, statues, corby, streetscape, planting, atmosphere, dressing, crossroads, fountain, people2 };

export async function buildExtras(ctx, only = null, onName = () => {}, built = null) {
  Object.assign(ctx, { THREE, colliders: [], walls: new Map(), rooms: [], areas: [] });
  ctx.replaceWalls = (id, segs) => ctx.walls.set(id, segs);
  ctx.after ||= null; // a list: [name, async (ctx) => ...] put there is done once the cast is loaded (src/late.js), with a scene of its own; null: everything is there already
  const live = ctx.live = []; // what is built so far, for modules that stand on others
  for (const [name, mod] of Object.entries(MODULES)) {
    if (only && !only.includes(name)) continue;
    onName(name);
    if (ctx.after && mod.CAST) { ctx.after.push([name, async (late) => { const r = await mod.build({ ...ctx, ...late }); if (r) live.push({ name, ...r }); }]); continue; }
    try { const r = await mod.build(ctx); if (r) live.push({ name, ...r }); } catch (e) { console.warn('extra failed: ' + name, e); fault('without ' + name + ': ' + e.message); }
    await new Promise((r) => setTimeout(r, 0)); await built?.(name);
  }
  return {
    ctx, live,
    room: (x, y) => ctx.rooms.find((r) => r.inside(x, y)) || null,
    update(dt, cam, player) { for (const e of live) if (e.update && !(e.fails > 60)) try { e.update(dt, cam, player); e.fails = 0; } catch (err) { if (!e.fails) { console.error('extra ' + e.name, err); fault(e.name + ': ' + err.message); } e.fails = (e.fails || 0) + 1; } }, // a fault in one part must not stop the picture; one that never recovers is left out
  };
}
