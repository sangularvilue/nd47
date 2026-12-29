// What people who stand do, within some 40 m of the visitor. A party listens to whoever has the word, and the word goes round; stances change; somebody
// comes out of the stream and is let into the horseshoe, somebody says goodbye and walks off with the stream; children run round their parents.
// Everything is done to the body itself (its place, heading, clip), so its shadow does it too. No three.js here: tools/life.mjs.
import { random } from './routes.js'; import { ACTS, PROP, clipFor, isSit } from './acts.js';
const TURN = Math.PI * 2, wrap = (a) => a - Math.round(a / TURN) * TURN, lim = (a, m) => Math.max(-m, Math.min(m, a)), ease = (u) => u * u * (3 - 2 * u), bearing = (P, x, y) => Math.atan2(x - P.x, -(y - P.y)), dist = (P, O) => Math.hypot(P.x - O.x, P.y - O.y);
const FIXED = /^(toss|bag|grill|serve|direct|still)$/, BUSY = /^(phone|call|photo|eat|wave)$/, STANCE = /^(idle|wait|listen|drink|phone|talk)$/, ALONE = /^(walk|walkFast|walkPockets|walkGlad|walkText)$/;
/** blocked(x, y): solid things and beds; stays(x, y): ground somebody may stand on; where(W, ahead, lane) -> [x, y, z, way, gone] on the walk of walker W, or with true the place itself; settle(P, act, x, y, h):
    a walker is now one who stands there; stroll(P, at, lane, speed): the other way about, from where(.., true) on; moved(P): stands elsewhere now; single(P): walks alone, or as the last of three or more; foot(P): sets P.z; sight(x, y) */
export function makeLife({ blocked, stays = () => true, where, settle, stroll, moved, single, foot, time, free = () => true, sight = () => null, seed = 1913 }) {
  const rnd = random(seed), any = (l) => l[(rnd() * l.length) | 0], stir = new Set(), parties = new Set(), movers = new Set(), count = { joins: 0, leaves: 0, runs: 0, words: 0, stances: 0, noway: 0 }; let T = 0, next = 0, event = 2, turn = 0;
  const eye = (P) => P.s * (P.av.child ? 1.1 : 1.62);
  // ---- one clip into another: P.nx is the coming one, P.mix how far it has come (src/avatars.js blends the bones)
  const paceOf = (C, P, v) => (C.speed ? C.fps * v / (C.speed * P.s) : C.fps);
  function act(P, name, { v = 0, time: d = 0.75, keep = false } = {}) {
    if (P.nx) return false; const clips = P.av.anim.clips; let C = P.clip; for (let k = 0; k < 6 && (C === P.clip || !C); k++) C = clips[clipFor(clips, name, v, P.s, rnd(), false)]; if (!C) return false; if (C === P.clip) { if (!keep) P.act = name; return true; }
    P.nx = { clip: C, row: C.row, frames: C.frames, rate: v ? paceOf(C, P, v) : C.fps * (0.92 + rnd() * 0.16), phase: 0 }; P.nx.phase = (((v ? 0 : rnd() * C.frames) - time() * P.nx.rate) % C.frames + C.frames) % C.frames; P.mix = 0.001; P.mixed = d; P.act = name; stir.add(P); return true;
  }
  function blend(P, dt) { if (!P.nx) return; P.t0 = Math.min(1, (P.t0 || 0) + dt / P.mixed); P.mix = Math.max(0.001, ease(P.t0)); if (P.t0 >= 1) { const N = P.nx; P.clip = N.clip; P.row = N.row; P.frames = N.frames; P.rate = N.rate; P.phase = N.phase; P.nx = null; P.mix = P.t0 = 0; } stir.add(P); }
  // the step goes with the way made, also while the clips change
  function tempo(P, v) { const t = time(); for (const c of [P, P.nx]) if (c && (c.clip.speed || 0) > 0) { const r = paceOf(c.clip, P, Math.max(v, 0.12)), f = c.phase + t * (c.rate - r); c.phase = f - Math.floor(f / c.frames) * c.frames; c.rate = r; } }
  // ---- looking: P.aim [first, second, -, pitch] is where P.gaze goes
  function lookAt(P, O, second = null) { if (!P.gaze || BUSY.test(P.act) || isSit(P.act)) return; const r = wrap(bearing(P, O.x, O.y) - P.h), q = second ? wrap(bearing(P, second.x, second.y) - P.h) : r * 0.8; P.aim = [lim(r, 1.1) || 0.02, lim(q, 1.1) || 0.02, 0, O.av ? lim(Math.atan2(eye(P) - eye(O), Math.max(0.4, dist(P, O))), 0.45) * 0.8 : 0]; }
  function gaze(P, dt) { const G = P.gaze, A = P.aim; if (!A) return; if (P.late > 0) { P.late -= dt; return; } let far = 0; const k = 1 - Math.exp(-dt * 4.5); for (const j of [0, 1, 3]) { const d = A[j] - G[j]; G[j] += d * k; far = Math.max(far, Math.abs(d)); } if (far < 0.01) P.aim = null; stir.add(P); }
  // ---- parties: who stands together and looks at one another
  const joined = (P, O) => { const d = dist(P, O); return d < 1.75 && Math.abs(wrap(bearing(P, O.x, O.y) - P.h0)) < 1.5 && Math.abs(wrap(bearing(O, P.x, P.y) - O.h0)) < 1.5; };
  function gather(near) {
    const old = new Set(parties), left = new Set(near.filter((P) => P.act !== 'ground')); parties.clear();
    for (const P of left) { left.delete(P); const who = [P]; for (let i = 0; i < who.length && who.length < 8; i++) for (const O of left) if (who.length < 8 && joined(who[i], O)) { left.delete(O); who.push(O); }
      let G = who.map((O) => O.party).find((g) => g && old.has(g)); if (G) old.delete(G); else G = { word: who.find((O) => O.act === 'talk') || null, until: T + 1 + rnd() * 6, met: T, quiet: T + rnd() * 20 }; G.who = who; for (const O of who) O.party = G; centre(G); parties.add(G); }
  }
  function centre(G) { const n = G.who.length; G.x = G.who.reduce((s, P) => s + P.x, 0) / n; G.y = G.who.reduce((s, P) => s + P.y, 0) / n; G.r = Math.max(0.5, ...G.who.map((P) => Math.hypot(P.x - G.x, P.y - G.y))); }
  const still = (G) => G.who.filter((P) => !P.free);
  function word(G) { // somebody else has it now
    const who = still(G), able = who.filter((P) => !P.av.child && !BUSY.test(P.act) && P !== G.word && !P.nx); if (who.length < 2 || !able.length) { G.until = T + 2; return; }
    const bare = able.filter((P) => !P.prop), S = bare.length && rnd() < 0.85 ? any(bare) : any(able), was = G.word; G.word = S; G.until = T + 3.5 + rnd() * 7.5; count.words++; if (was && was.act === 'talk' && !was.free) act(was, 'listen', { time: 0.9 }); if (!S.prop) act(S, 'talk', { time: 0.6 });
    for (const P of who) { if (P === S) { const O = any(who.filter((q) => q !== S)); P.late = 0; lookAt(P, O, any(who.filter((q) => q !== S))); continue; } P.late = 0.15 + rnd() * 0.8; lookAt(P, S, rnd() < 0.6 ? S : any(who.filter((q) => q !== P))); }
    if (who.length > 2 && rnd() < 0.16) { const P = any(who); if (P !== S && !P.prop && !P.av.child && !BUSY.test(P.act)) act(P, 'laugh'); }
  }
  function stance(P, G) { // the weight goes to the other foot, and the body a little way round to whom it listens to
    P.shift = T + 8 + rnd() * 16; if (P.nx || P.free || P.up) return; const name = P.act === 'laugh' || P.act === 'wave' ? 'listen' : P.act; if (!STANCE.test(name) || P.prop !== (PROP[name] || 0)) return; if (!act(P, name)) return; count.stances++;
    const O = G.word && G.word !== P ? G.word : null, to = O ? bearing(P, O.x, O.y) : P.h0 + (rnd() - 0.5) * 0.7; P.to = P.h0 + lim(wrap(to - P.h0), 0.32);
  }
  // ---- on their way: a line on the ground, the speed on it, the heading along it
  function line(a, ha, b, hb) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, d * 0.9), pts = []; for (let k = 0; k <= 28; k++) { const u = k / 28, u2 = u * u, u3 = u2 * u, p = 2 * u3 - 3 * u2 + 1, q = u3 - 2 * u2 + u, r = 3 * u2 - 2 * u3, s = u3 - u2; pts.push([p * a[0] + r * b[0] + m * (q * Math.sin(ha) + s * Math.sin(hb)), p * a[1] + r * b[1] - m * (q * Math.cos(ha) + s * Math.cos(hb))]); } return pts; }
  let all = [], eyes = []; // everybody near; the visitor and their eyes
  const open = (pts, P, room = 0.5) => pts.every(([x, y], k) => (k < 2 || !blocked(x, y)) && eyes.every((e) => Math.hypot(e[0] - x, e[1] - y) > 1.1) && all.every((O) => { if (O === P || O.w) return true; const d = Math.hypot(O.x - x, O.y - y); return d > room || (k < 3 && d > 0.36); }));
  function go(P, pts, o) { const at = [0]; for (let k = 1; k < pts.length; k++) at.push(at[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); P.free = { pts, at, s: 0, v: 0, wait: 0, ...o }; P.to = null; movers.add(P); }
  function on(P, dt) {
    const F = P.free, L = F.at[F.at.length - 1]; if (F.hold > 0) { F.hold -= dt; return; } if (F.name) { if (!act(P, F.name, { v: F.pace, time: 0.45 })) return; F.name = null; if (P.gaze) P.aim = [(rnd() - 0.5) * 0.7, 0.02, 0, 0]; }
    let k = F.k || 1; while (k < F.at.length - 1 && F.at[k] < F.s) k++; F.k = k; const a = F.pts[k - 1], b = F.pts[k], u = (F.s - F.at[k - 1]) / (F.at[k] - F.at[k - 1] || 1), way = Math.atan2(b[0] - a[0], -(b[1] - a[1])), off = wrap(way - P.h), rest = L - F.s;
    let want = F.stop ? Math.min(F.pace, Math.sqrt(2 * 0.9 * Math.max(0, rest)) + 0.05) : F.pace; if (Math.abs(off) > 0.8) want = Math.min(want, 0.3); let near = false;
    for (const O of all) { if (O === P) continue; const dx = O.x - P.x, dy = O.y - P.y, ahead = dx * Math.sin(way) - dy * Math.cos(way), side = dx * Math.cos(way) + dy * Math.sin(way); if (O.w || O.free ? ahead > 0.1 && ahead < 0.9 && Math.abs(side) < 0.42 : false) near = true; } for (const e of eyes) { const dx = e[0] - P.x, dy = e[1] - P.y; if (dx * Math.sin(way) - dy * Math.cos(way) > 0 && Math.hypot(dx, dy) < 0.9) near = true; }
    if (near && (F.wait += dt) < 3) want = Math.min(want, 0.12); F.v += lim(want - F.v, (want > F.v ? 1.3 : 2.4) * dt); F.s = Math.min(L, F.s + F.v * dt); tempo(P, F.v);
    P.x = a[0] + (b[0] - a[0]) * Math.min(1, u); P.y = a[1] + (b[1] - a[1]) * Math.min(1, u); const last = F.stop && rest < 0.35; if (last && !F.still) { F.still = true; } if (F.still && F.rest) { if (act(P, F.rest, { time: 0.55 })) F.rest = null; }
    const aim = last && F.h != null ? F.h : way; P.h += lim(wrap(aim - P.h), 2.8 * dt * Math.min(1, 0.35 + Math.abs(wrap(aim - P.h)))); foot(P); stir.add(P);
    if (rest < 0.02 && (!F.stop || (!P.nx && !F.rest && (F.h == null || Math.abs(wrap(F.h - P.h)) < 0.06)))) { P.free = null; movers.delete(P); P.shift = T + 4 + rnd() * 8; if (F.h != null) P.h0 = P.h; F.done?.(P); }
  }
  const outward = (P, G) => bearing({ x: G.x, y: G.y }, P.x, P.y);
  // somebody who walks alone knows these people
  const some = (l) => { const o = []; while (l.length && o.length < 4) o.push(l.splice((rnd() * l.length) | 0, 1)[0]); return o; };
  function join(R, cx, cy) {
    const at = (o) => Math.hypot(o.x - cx, o.y - cy), to = [...parties].filter((g) => g.who.length > 1 && g.who.length < 7 && !g.busy && T > g.quiet && at(g) < R - 2), from = all.filter((P) => P.w && P.slow > 0.9 && !P.off && ALONE.test(P.act) && !P.eng && at(P) < R && single(P)); let tries = 6;
    while (from.length && tries > 0) { const P = from.splice((rnd() * from.length) | 0, 1)[0]; for (const G of to.filter((g) => dist(g, P) < 13 && Math.abs(wrap(bearing(P, g.x, g.y) - P.way)) < 1.7).sort((a, b) => dist(a, P) - dist(b, P)).slice(0, 3)) { tries--; if (joins(P, G)) return true; } } count.noway++; return false;
  }
  function joins(P, G) {
    const spots = [];
    for (let k = 0; k < 20; k++) { const a = k / 20 * TURN, r = G.r + 0.08, x = G.x + Math.sin(a) * r, y = G.y - Math.cos(a) * r; if (all.every((O) => O.w || Math.hypot(O.x - x, O.y - y) > 0.66) && !blocked(x, y) && stays(x, y, G)) spots.push([x, y]); }
    for (const q of spots.sort((a, b) => Math.hypot(a[0] - P.x, a[1] - P.y) - Math.hypot(b[0] - P.x, b[1] - P.y)).slice(0, 5)) { const o = Math.abs(wrap(bearing(P, ...q) - P.way)); if (o > 2) continue; const h = bearing({ x: q[0], y: q[1] }, G.x, G.y), pts = line([P.x, P.y], P.way, q, h); if (!open(pts, P, 0.48)) continue;
      const v = P.speed, text = P.act === 'walkText', name = text ? 'phone' : 'listen'; settle(P, name, q[0], q[1], h); P.h = P.way; go(P, pts, { v, pace: v, stop: true, h, rest: name, done: () => { G.busy = false; G.until = Math.min(G.until, T + 1.5); if (!G.who.includes(P)) G.who.push(P); P.party = G; centre(G); count.joins++; } }); P.h0 = h; G.busy = true; G.quiet = T + 25;
      still(G).forEach((O) => { O.late = 0.3 + rnd() * 1.2; lookAt(O, { x: q[0], y: q[1] }); }); const f = still(G).filter((O) => !O.prop && !O.nx && !BUSY.test(O.act) && O !== G.word); if (f.length && rnd() < 0.5) greet(any(f), 'listen'); return true; } return false;
  }
  function greet(P, then) { if (act(P, 'wave', { time: 0.4 })) P.after = [T + 1.7, then]; }
  // and somebody has to go
  const leave = (R, cx, cy) => free() && count.leaves < count.joins + 5 && some([...parties].filter((g) => g.who.length > 2 && !g.busy && T > g.quiet && Math.hypot(g.x - cx, g.y - cy) < R - 2)).some((G) => leaves(G, R, cx, cy));
  function leaves(G, R, cx, cy) {
    const P = any(still(G).filter((O) => !O.av.child && !O.prop && !O.nx && O !== G.word && !O.held && !BUSY.test(O.act))); if (!P) return false;
    const W = all.filter((O) => O.w && !O.eng && !O.off && dist(O, P) < 12).sort((a, b) => dist(a, P) - dist(b, P)).slice(0, 5);
    for (const O of W) for (const on of [4, 7, 2]) { const v = 1.05 + rnd() * 0.3, lane = Math.max(0.35, Math.min(1.4, O.lane)), q = where(O, on, lane); if (q[4] || where(O, on + 14, lane)[4] || Math.hypot(q[0] - cx, q[1] - cy) > R + 3) continue; for (const b of [0, 0.8, -0.8]) { const a = outward(P, G) + b; if (Math.abs(wrap(bearing(P, q[0], q[1]) - a)) > 2) continue; const pts = line([P.x, P.y], a, q, q[3]); if (!open(pts, P)) continue;
      const at = where(O, on, lane, true); go(P, pts, { hold: 1.5, pace: v, name: 'walk', stop: false, done: () => { stroll(P, at, lane, v); G.who = G.who.filter((g) => g !== P); P.party = null; centre(G); G.busy = false; count.leaves++; } }); greet(P, null); G.busy = true; G.quiet = T + 25; G.until = Math.max(G.until, T + 2.5); for (const g of still(G)) { g.late = 0.2 + rnd() * 0.6; lookAt(g, P); } const f = still(G).filter((g) => !g.prop && !g.nx && !BUSY.test(g.act) && g !== G.word); if (f.length && rnd() < 0.6) greet(any(f), 'listen'); return true; } } count.noway++; return false;
  }
  // children have had enough of standing
  function run(R, cx, cy) {
    const kids = all.filter((P) => !P.w && !P.free && !P.nx && P.av.child && !P.held && !P.up && P.act !== 'ground' && P.party?.who.some((O) => !O.av.child) && !P.party.busy && Math.hypot(P.x - cx, P.y - cy) < R - 3 && T > (P.tired || 0)); if (!kids.length) return false; const P = any(kids), G = P.party, a0 = outward(P, G), h = P.h0;
    for (const way of rnd() < 0.5 ? [1, -1] : [-1, 1]) for (const r of [0.75, 1.15]) { const pts = [], r0 = Math.hypot(P.x - G.x, P.y - G.y), r1 = G.r + r; for (let k = 0; k <= 44; k++) { const u = k / 44, e = ease(Math.min(1, Math.min(u, 1 - u) * 5)), a = a0 + way * TURN * u, q = r0 + (r1 - r0) * e; pts.push([G.x + Math.sin(a) * q * (1 + 0.12 * e * Math.sin(a * 2)), G.y - Math.cos(a) * q]); }
      if (!open(pts, P, 0.44)) continue; for (const O of [P, ...kids.filter((k) => k !== P && k.party === G).slice(0, 1)]) { const own = O === P ? pts : (() => { const d = [O.x - P.x, O.y - P.y]; return pts.map(([x, y], k) => { const e = 1 - ease(Math.min(1, Math.min(k, 44 - k) / 8)); return [x + d[0] * e, y + d[1] * e]; }); })(); if (O !== P && !open(own, O, 0.4)) continue; start(O, own, O.h0, O === P ? 0 : 0.7); } return true; }
    for (let k = 0; k < 8; k++) { const a = a0 + (rnd() - 0.5) * 1.6, d = 2.5 + rnd() * 3, q = [P.x + Math.sin(a) * d, P.y - Math.cos(a) * d], ha = a + (rnd() - 0.5) * 1.2, out = line([P.x, P.y], a, q, ha), home = line(q, ha + 2.4, [P.x, P.y], h); if (!open(out, P) || !open(home, P) || !stays(...q, G)) continue; // off, and back again
      const x = P.x, y = P.y; go(P, out, { pace: 1.45 + rnd() * 0.3, name: 'walkSkip', stop: true, rest: 'idle', h: ha, done: () => { moved(P); P.out = T + 2 + rnd() * 3; P.back = () => { const l = line([P.x, P.y], P.h + 2.4, [x, y], h); if (open(l, P, 0.4)) start(P, l, h, 0); else P.out = T + 2; }; } }); return true; }
    P.tired = T + 10; return false;
  }
  function start(P, pts, h, hold) { P.out = 0; go(P, pts, { hold, pace: 1.45 + rnd() * 0.35, name: 'walkSkip', stop: true, rest: 'idle', h, done: () => { P.h0 = h; P.tired = T + 14 + rnd() * 25; count.runs++; moved(P); } }); }
  // near: the records within reach; reach: how far bodies go. -> those whose clip, look or place has changed
  function update(near, dt, cx, cy, reach, posts = []) {
    T += dt; stir.clear(); all = near; eyes = posts; const R = Math.min(40, reach - 10); for (const P of movers) if (!near.includes(P)) { movers.delete(P); if (P.party) P.party.busy = false; P.free = P.nx = null; } if (R < 5) return stir;
    if (T > next) { next = T + 1.5; const here = near.filter((P) => !P.w && !P.free && !isSit(P.act) && !FIXED.test(P.act) && Math.hypot(P.x - cx, P.y - cy) < R); for (const P of here) { P.h0 ??= P.h; P.shift ??= T + rnd() * 18; } gather(here); }
    for (const G of parties) { if (T > G.until) word(G); if (G.word && T > (G.glance || 0)) { G.glance = T + 1.6 + rnd() * 2.4; const who = still(G); if (who.length > 2 && who.includes(G.word) && !G.word.free) lookAt(G.word, any(who.filter((P) => P !== G.word)), any(who)); const see = who.length && rnd() < 0.3 ? any(who) : null, to = see && see !== G.word && sight(see.x, see.y); if (to && Math.abs(wrap(bearing(see, ...to) - see.h)) < 1.3) lookAt(see, G.word, { x: to[0], y: to[1] }); else if (who.length === 1) { const by = near.filter((P) => P.w && dist(P, who[0]) < 7); if (by.length) lookAt(who[0], any(by), any(by)); } } // whoever waits alone watches those who come by
      for (const P of G.who) if (!P.free && T > P.shift) stance(P, G); }
    for (const P of near) { if (P.nx) blend(P, dt); if (P.after && T > P.after[0] && !P.nx) { const [, n] = P.after; P.after = null; if (n && !P.free) act(P, n); } if (P.aim) gaze(P, dt); if (P.out && T > P.out && !P.free && !P.nx) P.back(); if (P.to != null && !P.free) { const d = wrap(P.to - P.h); P.h += lim(d, 0.4 * dt); if (Math.abs(d) < 0.01) P.to = null; stir.add(P); P.turned = true; } }
    for (const P of [...movers]) on(P, dt);
    if (T > event) { const k = turn++ % 4, f = [join, leave, run, k ? leave : join][k]; event = T + (f(R, cx, cy) ? 2.2 + rnd() * 3 : 0.5); }
    return stir;
  }
  return { update, stir, parties, movers, count };
}
