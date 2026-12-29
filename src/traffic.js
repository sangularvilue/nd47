// Slow game-day traffic on the roads round the stadium: nose to tail, stop and go, brake lights. A car keeps its distance, and stops short of a place where
// people cross while somebody is on it or about to be, or while there is no room behind it: nobody stops on the walk, nobody drives through a family.
// Same models and paint as the parked cars, moved by dt alone.
import { buildCars } from './cars.js';
import { random } from './crowd/routes.js';
import { openPart } from './traffic_plan.js';
import * as THREE from 'three';

const ROADS = { 'Joyce Drive': [15, 26], 'Holy Cross Drive': [28, 32], 'Leahy Drive': [45, 50], 'Saint Joseph Drive': [60, 60], 'Library Circle': [55, 55] }, LANE = 1.72; // metres per car, along the drawn direction and against it
export function buildTraffic({ data, scene, models, carOpts = {}, TER, routes, masses, centre, share = 1, seed = 13 }) {
  const rnd = random(seed), api = { empty: 0 }, runs = [], list = [], grid = new Map(), key = (x, y) => Math.floor(x / 4) + ',' + Math.floor(y / 4);
  for (const r of data.roads) { const gap = !r.f && ROADS[r.n], way = gap && openPart(r); if (!way || way.every((p) => Math.hypot(p[0] - centre[0], p[1] - centre[1]) > 620)) continue;
    for (const dir of [0, 1]) { const p = dir ? [...way].reverse() : way, L = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), len = Math.floor(L.reduce((a, b) => a + b, 0)); if (len < 100) continue; const P = new Float32Array((len + 1) * 5); let i = 0, b = 0;
      for (let k = 0; k <= len; k++) { while (i < L.length - 1 && k > b + L[i]) b += L[i++]; const t = Math.min(1, (k - b) / L[i]), dx = (p[i + 1][0] - p[i][0]) / L[i], dy = (p[i + 1][1] - p[i][1]) / L[i]; P.set([p[i][0] + (p[i + 1][0] - p[i][0]) * t + dy * LANE, p[i][1] + (p[i + 1][1] - p[i][1]) * t - dx * LANE, dx, dy, 0], k * 5); }
      for (let r = 0; r < 4; r++) for (let k = 1; k < len; k++) for (let c = 0; c < 4; c++) P[k * 5 + c] = (P[k * 5 - 5 + c] + 2 * P[k * 5 + c] + P[k * 5 + 5 + c]) / 4;
      // no car moves within 6 m of a group that stands: the lane is cut there, and what is left too short stays empty
      let from = -1; for (let k = 0; k <= len + 1; k++) { const bad = k > len || masses.standing(P[k * 5], P[k * 5 + 1], 8.5, 3); if (!bad) { if (from < 0) from = k; continue; } if (from >= 0 && k - 1 - from >= 70) fill(P.slice(from * 5, k * 5), k - 1 - from, gap[dir]); else if (from >= 0) api.empty += k - from; if (k <= len) api.empty++; from = -1; } } }
  function fill(P, len, gap) { let mode = -1, paint = -1;
    const run = { P, len, cars: [], cross: [], id: runs.length }; for (let k = 0; k <= len; k++) { P[k * 5 + 4] = TER.h(P[k * 5], P[k * 5 + 1]); const g = key(P[k * 5], P[k * 5 + 1]); if (!grid.has(g)) grid.set(g, []); grid.get(g).push([run, k]); }
    let s = len - 4 - rnd() * 20; const n = Math.floor(len / gap * share); for (let k = 0; k < n && s > 6; k++) { run.cars.push({ i: list.length, s, v: 0, top: 2.6 + rnd() * 2.6, off: (rnd() - 0.5) * 0.3, idle: rnd(), brake: 1, lit: 0 }); let a = rnd(), b = rnd(); if (Math.abs(a - mode) < 0.2) a = (a + 0.37) % 1; if (Math.abs(b - paint) < 0.12) b = (b + 0.29) % 1; mode = a; paint = b; /* never the same car twice running */ list.push([P[0] + k * 9, P[1] + run.id * 20, 0, a, b]); s -= gap * (0.55 + (rnd() < 0.25 ? 1.8 : 0) + rnd() * 0.6); } runs.push(run);
  }
  // ---- where the lines of the walkers cross
  const near = (x, y, f) => { const i = Math.floor(x / 4), j = Math.floor(y / 4); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const q of grid.get(a + ',' + b) || []) f(q[0], q[1]); };
  for (const c of routes.circuits) { const D = c.samples, on = new Map(); for (let k = 0; k < c.len; k++) near(D[k * 4], D[k * 4 + 1], (run, s) => { const d = Math.hypot(run.P[s * 5] - D[k * 4], run.P[s * 5 + 1] - D[k * 4 + 1]); if (d > 1.6) return; let l = on.get(run); if (!l) on.set(run, l = []); const e = l[l.length - 1]; if (e && k - e.b < 6) { e.b = k; if (d < e.d) { e.d = d; e.s = s; } } else l.push({ a: k, b: k, d, s }); });
    for (const [run, l] of on) for (const e of l) { if (e.b - e.a > 16) continue; let x = run.cross.find((q) => Math.abs(q.s - e.s) < 5); if (!x) run.cross.push(x = { s: e.s, lines: [], busy: false, at: -1 }); x.lines.push([c.base, c.len, (e.a + e.b) / 2]); } }
  for (const r of runs) r.cross.sort((a, b) => a.s - b.s);
  if (!list.length || !models?.some(Boolean)) return { count: 0, runs, empty: api.empty, update() {} };
  const root = new THREE.Group(); root.name = 'traffic'; scene.add(root); const C = buildCars(list, root, models, { ...carOpts, beyond: 600 }), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  for (const r of runs) for (const c of r.cars) c.half = (C.sizes[C.all[c.i].k]?.[2] || 4.7) / 2;
  let clock = 0; const busy = (x) => { if (clock - x.at < 0.2 && x.at >= 0) return x.busy; x.at = clock; x.busy = x.lines.some(([base, len, s0]) => masses.anyone(base, len, s0 - 5.5, s0 + 3)); return x.busy; };
  function drive(r, dt, cam) {
    const L = r.cars; for (let k = 0; k < L.length; k++) { const c = L[k], lead = k ? L[k - 1] : null; let room = lead ? lead.s - lead.half - c.s - c.half - 1.7 : 1e3; const nose = c.s + c.half;
      for (const x of r.cross) { const d = x.s - 2.6 - nose; if (d < -0.6) continue; if (d > 16) break; if (busy(x) || (lead && lead.s - lead.half < x.s + 3.2 + c.half * 2 && lead.v < 0.6)) { room = Math.min(room, d); break; } }
      room = Math.min(room, r.len - 3 - nose); const want = room < 0.4 ? 0 : Math.min(c.top, room * 0.55); c.idle = c.v < 0.05 && want > 0.3 ? c.idle - dt : 0.3 + ((c.i * 37) % 10) / 12; const a = c.v < 0.05 && c.idle > 0 ? 0 : Math.max(-3.2, Math.min(1.0, (want - c.v) * 1.6)); // a driver takes a moment to notice that it goes on
      c.v = Math.max(0, c.v + a * dt); c.s += c.v * dt; if (a < -0.25 || c.v < 0.2) c.lit = 0.35; else c.lit -= dt; c.brake = c.lit > 0 ? 1 : 0; }
    // at the end a car turns off and another comes in at the start, but not under the viewer's eyes
    const c = L[0], last = L[L.length - 1], P = r.P, far = (k) => Math.hypot(P[k * 5] - cam.x, P[k * 5 + 1] + cam.z) > 130; if (c && L.length > 1 && c.s + c.half > r.len - 5 && last.s > 14 && far(0) && far(r.len)) { L.shift(); c.s = 4; c.v = 2; L.push(c); }
  }
  return { count: list.length, empty: api.empty, runs, group: root, all: C.all, update(dt, cam) {
    dt = Math.min(dt, 0.1); clock += dt; if (dt > 0) for (const r of runs) drive(r, dt, cam);
    for (const r of runs) for (const c of r.cars) { const P = r.P, at = (s, k) => { s = Math.max(0, Math.min(r.len - 0.001, s)); const i = Math.floor(s) * 5, f = s - Math.floor(s); return P[i + k] + (P[i + 5 + k] - P[i + k]) * f; }, ax = at(c.s - 1.4, 0), ay = at(c.s - 1.4, 1), bx = at(c.s + 1.4, 0), by = at(c.s + 1.4, 1), l = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / l, dy = (by - ay) / l, x = (ax + bx) / 2 + dy * c.off, y = (ay + by) / 2 - dx * c.off, h = at(c.s, 4), a = C.all[c.i], e = (at(c.s + 2, 4) - at(c.s - 2, 4)) / 4;
      n.set(-dx * e, 1, dy * e).normalize(); q.setFromUnitVectors(up, n).multiply(qs.setFromAxisAngle(up, Math.atan2(dy, dx) + Math.PI / 2)); a.x = x; a.y = y; a.m.compose(v3.set(x, h + 0.045, -y), q, one); a.brake = c.brake; }
    C.update(cam, true);
  } };
}
