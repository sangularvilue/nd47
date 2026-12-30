// Interaction and simulation: doors, people who use them, the player's body and the E prompt. No three.js in here: meshes are only turned and moved.
//
//   const engine = createEngine({ base: (x, y, level) => ground height, walls: (level) => Collider | null });
//   const door = engine.registerDoor({
//     x, y, out: [nx, ny],            middle of the opening on the wall line, unit normal towards the outside (plan metres)
//     width, height,                  clear opening
//     type: 'hinged' | 'sliding' | 'revolving'      (default hinged; revolving: width = drum diameter, wings: 3 | 4)
//     leaves: 1 | 2, hinge: 'left' | 'right'        jamb the single leaf hangs on, seen from outside
//     swing: 'both' | 'in' | 'out'    both (default) opens away from whoever comes; max: opening angle in degrees (95)
//     meshes: [leaf0, leaf1]          left leaf first, as built when closed: an Object3D with its origin on the hinge line, or { mesh: InstancedMesh, id }
//                                     (the InstancedMesh itself must not be moved or turned), or an array of either for a leaf in several parts
//     onMove(door, leaf, value)       instead of, or as well as, meshes: angle about +y in radians, or slide 0..1
//     auto, sense, hold               opens by sensor at `sense` metres, stays open `hold` seconds after the last person
//     level, inside                   floor on each side (null = outdoors); leave both out for a door outdoors or into a ctx.rooms room
//     pocket: 1.6                     a shut vestibule this deep behind the door, for buildings without an interior (model it dark)
//     beside: 0.35                    with a pocket: from the opening to its side walls
//     recess: 0.3                     with a pocket: how far the frame stands before the leaves; outlines across the way are cut there too
//     locked, manual, prompt, wallGap: false        stays shut / opens by E only / shows an E prompt / do not cut the building's wall
//   });                               -> door.state, door.openness, door.locked, door.use()
//   engine.addGround({ x0, x1, y0, y1, h(x, y) }) and engine.addSteps({ x, y, dir, width, n, rise, run, landing, z }): things to walk up
//   engine.addUse({ x, y, r, label, act(player), when?(), level? }): an E prompt
// Doors, ground and steps must be registered while the campus is being built (extras: ctx.engine.registerDoor); walls are cut once, afterwards.
import { Solid, Ground, AgentGrid, moveBody, fall, cutWalls } from './engine/solid.js';
import { DoorSet, clamp } from './engine/doors.js';
import { land } from './engine/land.js';
import { Walkers } from './engine/walkers.js';

export const TICK = 1 / 60;

export function createEngine({ base, walls, seed = 47 }) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const solids = new WeakMap(), solid = (level) => { const c = walls(level); if (!c) return null; let q = solids.get(c); if (!q) solids.set(c, q = new Solid(c.polys, level == null ? 6 : 3)); return q; };
  const me = { id: 1, x: 0, y: 0, z: 0, zs: 0, vz: 0, px: 0, py: 0, pz: 0, r: 0.35, level: null, wx: 0, wy: 0, shoved: 0 };
  const e = {
    time: 0, me, focus: { x: 0, y: 0 }, bodies: [null, me], grid: new AgentGrid(1024), doors: new DoorSet(), ground: new Ground(base), solid, rnd, uses: [], probes: [], prompt: null, onPrompt: null, pose: null, ticks: 0,
  };
  const walkers = e.walkers = new Walkers(e); let acc = 0, ox = NaN, oy = NaN, ol = null, spd = 0, near = null, nearT = 0, crowd = [], close = [], closeT = 0;

  e.registerDoor = (o) => { const d = e.doors.add(o); if (o.prompt || o.manual || o.locked) e.uses.push({ x: d.x, y: d.y, r: 1.5, door: d, level: d.levels, label: () => (d.locked ? 'Locked' : d.opened ? 'Close door' : 'Open door'), act: () => d.use() }); return d; };
  e.removeDoor = (d) => { e.doors.remove(d); e.uses = e.uses.filter((u) => u.door !== d); };
  e.addGround = (g) => e.ground.add(g); e.addSteps = (g) => e.ground.addSteps(g); e.addUse = (u) => { e.uses.push(u); return u; }; e.addProbe = (f) => e.probes.push(f);
  // the outdoor wall lists with a gap at every registered door, plus the doors' own walls
  e.cutWalls = (polys) => { const l = e.doors.list.filter((d) => d.levels[0] == null || d.levels[1] == null), fixed = l.flatMap((d) => d.fixedSegs()), out = cutWalls(polys, l.filter((d) => d.wallGap)); if (fixed.length) out.push({ segs: fixed }); return out; };
  e.move = (vx, vy) => { me.wx = vx; me.wy = vy; };
  // everyone else on campus: { x, y, h, w?: { speed } }. Those near the player are solid to it and open doors.
  e.setCrowd = (list) => { crowd = list; closeT = 0; };
  e.place = (x, y, level, z = base(x, y, level)) => { me.x = me.px = x; me.y = me.py = y; me.level = level ?? null; me.z = me.zs = me.pz = e.ground.at(x, y, me.level, z); me.vz = 0; };
  // a jump: the feet go on top of the steps, not under them
  e.land = (x, y, level) => { if (level != null) return e.place(x, y, level); const q = land(x, y, solid(null), e.ground); e.place(q.x, q.y, null, q.z); };

  function tick(h) {
    const g = e.grid; g.clear(); g.add(me.x, me.y, me.wx, me.wy, me.r, me.level, 1, 1);
    for (const w of walkers.list) if (!w.far && !w.hidden) g.add(w.x, w.y, w.wx, w.wy, w.r, w.level, w.id, 3);
    if ((closeT -= h) <= 0) { closeT = 0.5; close.length = 0; for (const P of crowd) if (!P.eng && !P.up && (P.x - me.x) ** 2 + (P.y - me.y) ** 2 < 900) { close.push(P); if (close.length > 500) break; } }
    for (const P of close) { if (P.eng) continue; const v = P.w ? P.w.speed : 0; g.add(P.x, P.y, Math.sin(P.h) * v, -Math.cos(P.h) * v, 0.24, null, 0, 2); }
    e.doors.update(h, e);
    // player
    me.r = me.level == null ? 0.35 : 0.3; // room doors are narrow
    me.px = me.x; me.py = me.y; me.pz = me.zs; const wall = solid(me.level);
    if (!e.pose) {
      let vx = me.wx, vy = me.wy; if (me.shoved > 0) { me.shoved -= h; vx = vy = 0; }
      const x = me.x, y = me.y; moveBody(me, vx * h, vy * h, wall, e.ground, e.doors);
      const n = g.query(me.x, me.y, 0.8); let ax = 0, ay = 0; // people give a little, the player gives the rest
      for (let q = 0; q < n; q++) { const i = g.out[q]; if (g.id[i] === 1 || g.level[i] !== (me.level == null ? -100 : me.level)) continue; const b = e.bodies[g.id[i]], dx = me.x - (b ? b.x : g.x[i]), dy = me.y - (b ? b.y : g.y[i]), d = Math.hypot(dx, dy), R = me.r + g.r[i] - 0.08; if (d < R && d > 1e-4) { ax += dx / d * (R - d); ay += dy / d * (R - d); } }
      const l = Math.hypot(ax, ay); if (l > 1e-5) { const m = Math.min(l, Math.max(1.2, Math.hypot(vx, vy)) * h); moveBody(me, ax / l * m, ay / l * m, wall, e.ground, e.doors); }
      fall(me, e.ground, h); me.zs += (me.z - me.zs) * Math.min(1, 14 * h); if (Math.abs(me.z - me.zs) > 0.6 && me.vz === 0) me.zs = me.z - Math.sign(me.z - me.zs) * 0.6;
      spd += (Math.min(Math.hypot(me.x - x, me.y - y) / h, Math.hypot(me.wx, me.wy) + 0.05) - spd) * Math.min(1, 14 * h);
    } else {
      const p = e.pose; p.t += h; const k = p.up ? 1 - Math.min(1, p.t / 0.6) : Math.min(1, p.t / 0.7), q = k * k * (3 - 2 * k); me.x = p.from[0] + (p.to[0] - p.from[0]) * q; me.y = p.from[1] + (p.to[1] - p.from[1]) * q; p.k = q; spd = 0;
      if (!p.up && p.t > 0.7 && Math.hypot(me.wx, me.wy) > 0.3) { p.up = true; p.t = 0; } if (p.up && p.t >= 0.6) e.pose = null;
    }
    for (let i = walkers.list.length; i--;) { const w = walkers.list[i]; if (w) walkers.step(w, h); }
    e.time += h; e.ticks++;
  }
  function look(player, active) {
    let best = null, bs = 1e9; if (active && !e.pose) {
      for (const f of e.probes) { const u = f(player); if (u && bs > 5) { best = u; bs = 5; } }
      const fx = Math.sin(player.h), fy = -Math.cos(player.h);
      for (const u of e.uses) { const dx = u.x - player.x, dy = u.y - player.y, d = Math.hypot(dx, dy); if (d > (u.r || 1.5) || (Array.isArray(u.level) ? !u.level.includes(player.level) : (u.level ?? null) !== player.level) || (u.when && !u.when(player))) continue; const a = d > 0.3 ? (dx * fx + dy * fy) / d : 1; if (a < 0) continue; const v = d + (1 - a); if (v < bs) { bs = v; best = u; } }
    }
    near = best; const label = e.pose && active ? (e.pose.up ? null : 'Stand up') : best ? (typeof best.label === 'function' ? best.label() : best.label) : null;
    if (label !== e.prompt) { e.prompt = label; e.onPrompt?.(label); }
  }
  e.use = (player) => { if (e.pose) { if (!e.pose.up) { e.pose.up = true; e.pose.t = 0; } return true; } look(player, true); if (!near) return false; near.act(player); nearT = 0; return true; };
  // sit down at (x, y) facing h; getting up returns to where the player stood
  e.sit = (x, y, h, player) => { player.h = h; e.pose = { kind: 'sit', from: [me.x, me.y], to: [x, y], h, t: 0, k: 0, up: false }; };

  // Advance by dt in fixed ticks and write the interpolated player back. Same dt sequence, same result.
  e.update = (dt, player, { focus = null, active = false } = {}) => {
    if (player.x !== ox || player.y !== oy) { e.pose = null; if (Math.hypot(player.x - ox, player.y - oy) < 1.5 && player.level === ol) e.place(player.x, player.y, player.level, me.z); else e.land(player.x, player.y, player.level); spd = 0; } else if (player.level !== ol) { if (Math.abs(base(me.x, me.y, player.level) - me.z) > 1) e.place(player.x, player.y, player.level); else me.level = player.level; } // someone moved the player: jump. Pushed a little: the feet stay on the porch they stood on. Only the floor changed: keep walking
    e.focus.x = focus ? focus.x : me.x; e.focus.y = focus ? focus.y : me.y;
    acc = Math.min(acc + dt, 0.15); let n = 0; while (acc >= TICK - 1e-9) { tick(TICK); acc -= TICK; n++; }
    if (acc < 0) acc = 0; const k = clamp(acc / TICK, 0, 1); player.x = me.px + (me.x - me.px) * k; player.y = me.py + (me.y - me.py) * k; player.z = me.pz + (me.zs - me.pz) * k; player.speed = spd; player.seat = e.pose ? e.pose.k : 0; ox = player.x; oy = player.y; ol = player.level;
    e.doors.sync(k);
    for (const w of walkers.list) { const P = w.person; if (!P) continue; if (w.hidden) { P.x = 1e7; continue; } P.x = w.px + (w.x - w.px) * k; P.y = w.py + (w.y - w.py) * k; P.z = w.pz + (w.zs - w.pz) * k; P.h = w.h; const v = w.sp < 0.12 ? 0 : Math.max(0.5, w.sp); if (w.gait < 0 || (v === 0) !== (w.gait === 0) || Math.abs(v - w.gait) > 0.18) { w.gait = v; e.onGait?.(P, v); } }
    if ((nearT -= dt) <= 0) { nearT = 0.1; look(player, active); } return n;
  };
  e.counts = () => ({ doors: e.doors.list.length, awake: e.doors.live.length, walkers: walkers.list.length, ...walkers.stats });
  return e;
}
