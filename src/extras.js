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
import * as basilica from './extras/basilica.js';
import * as basilicaFront from './extras/basilica_front.js';
import * as statues from './extras/statues.js';
import * as corby from './extras/corby.js';
import * as streetscape from './extras/streetscape.js';
import * as planting from './extras/planting.js';
import * as atmosphere from './extras/atmosphere.js';
import * as people2 from './extras/people2.js';
import * as dressing from './extras/dressing.js';

export const MODULES = { walls, turf, walks, roofs, doors, faces, clothing, stadium, basilica, basilicaFront, statues, corby, streetscape, planting, atmosphere, dressing, crossroads, people2, ward: { build: (c) => c.stage ? import('./extras/ward.js').then((m) => m.build(c)) : null }, motion2: { build: (c) => c.stage ? import('./extras/motion2.js').then((m) => m.build(c)) : null }, pair: { build: (c) => c.stage ? import('./extras/pair.js').then((m) => m.build(c)) : null }, kit: { build: (c) => c.stage ? import('./extras/kit.js').then((m) => m.build(c)) : null } };

export async function buildExtras(ctx, only = null, onName = () => {}) {
  Object.assign(ctx, { THREE, colliders: [], walls: new Map(), rooms: [], areas: [] });
  ctx.replaceWalls = (id, segs) => ctx.walls.set(id, segs);
  const live = ctx.live = []; // what is built so far, for modules that stand on others
  for (const [name, mod] of Object.entries(MODULES)) {
    if (only && !only.includes(name)) continue;
    onName(name);
    try { const r = await mod.build(ctx); if (r) live.push({ name, ...r }); } catch (e) { console.warn('extra failed: ' + name, e); }
    await new Promise((r) => setTimeout(r, 0));
  }
  return {
    ctx, live,
    room: (x, y) => ctx.rooms.find((r) => r.inside(x, y)) || null,
    update(dt, cam, player) { for (const e of live) if (e.update) e.update(dt, cam, player); },
  };
}
