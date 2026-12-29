// How walkers near the visitor get on with one another. Whoever comes up behind somebody slower settles into their pace, at a gap that breathes, and
// after a while makes up their mind: past them, when there is room beside them, or stay. A pace once taken is kept for a second or more. A party
// decides as one. A stop is taken with both feet down, and the stride slows with the walk, so feet stay where they are put. A pause is taken off
// the walk itself: nobody has to catch up, but for the few centimetres by which companions stopped apart. No three.js here: tools/test_crowd.mjs.
import { random, soft } from './routes.js';

// Who is `side` metres right and `back` behind: where the walk narrows people draw together and drop back (where() in routes.js); each gets a place
// behind the others that keeps them apart at every width. Changes p.who[].back, returns the lane of the first
const NARROW = [0.35, 0.5, 0.7, 0.95, 1.25, 1.6, 2.1, 2.8, 4];
// A party too wide for its walk goes in rows: hand in hand stays together, whoever comes behind walks in the gap between those before them, not on their heels
export function rows(rnd, p, room) {
  const w = Math.max(...p.who.map((q) => q.side)); if (w <= room + 0.12) return p; const hold = (q) => /Hand|Kid/.test(q.act), units = []; for (const q of p.who) { const l = units[units.length - 1]; if (l && l.length === 1 && hold(q) && hold(l[0])) l.push(q); else units.push([q]); }
  let back = 0, x = 0, row = 0, any = false; for (const u of units) { const wide = u.length > 1 ? u[1].side - u[0].side : 0; if (any && x + wide > room + 0.05) { row++; back += 1.05 + rnd() * 0.7; x = row % 2 ? Math.min(0.38, Math.max(0, room - wide)) : 0; } const x0 = u[0].side, b0 = Math.min(...u.map((q) => q.back)), late = u.length > 1 ? 0 : rnd() * 0.3; for (const q of u) { q.side = x + q.side - x0; q.back = back + q.back - b0 + late; } x += wide + 0.7 + rnd() * 0.08; any = true; }
  return p;
}
export function abreast(rnd, c, p) {
  c.wide ||= (() => { const l = []; for (let k = 0; k < c.len; k += 4) l.push(c.samples[k * 4 + 3]); return l.sort((a, b) => a - b)[Math.floor(l.length * 0.3)]; })();
  rows(rnd, p, Math.max(0.4, c.wide - (c.open ? 0.15 : 0.25)));
  const w = Math.max(...p.who.map((q) => q.side)), lane = c.open ? 0.15 + rnd() * Math.max(0, c.wide - w - 0.15) : p.who.some((q) => /Hand|Kid/.test(q.act)) ? 0.08 + rnd() * Math.max(0.05, c.wide - w - 0.35) /* near the edge people are drawn together, and hands would pass each other */ : 0.25 + rnd() * Math.max(0.05, c.wide - w - 0.2);
  const spot = (q, w) => { const off = lane + q.side, x = off / (1 + (off / w) ** 4) ** 0.25; return [x, q.back + Math.min(5, (off - x) * 1.1)]; }, hold = (q) => /Hand|Kid/.test(q.act);
  for (let k = 1; k < p.who.length; k++) { const q = p.who[k]; if (hold(q) && hold(p.who[k - 1])) continue; for (let t = 0; t < 24; t++) { let hit = false; for (let j = 0; j < k && !hit; j++) for (const w of NARROW) { const a = spot(q, w), b = spot(p.who[j], w); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.56) { hit = true; break; } } if (!hit) break; q.back += 0.15; } }
  return lane;
}

const REACH = 18, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), near = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by)), hands = (P) => /Hand|Kid/.test(P.act);
// iP: 4 numbers a person, the third the metres along the walk; lead: person -> first of their party; behind: metres after that one; put(P): places a
// body by iP, its lane and P.off, the metres it has stepped aside of that; room(P): how wide the walk is there; time(): the clock of the clips.
// blocked(x, y): a trunk, a lamp, a bench, a hedge or a bed, where nobody steps aside to. P.way: where the walk leads, P.h: where the body faces
export function makeSteer({ iP, lead, behind, live, put, room, time, blocked = () => false }) {
  const close = [], groups = new Map(), rnd = random(4747); let tick = 0, T = 0;
  function pace(P, v) { const t = time(), r = P.rate0 * v, f = P.phase + t * (P.rate - r); P.phase = f - Math.floor(f / P.frames) * P.frames; P.rate = r; P.slow = v; P.retimed = P.moved = true; }
  // goal: the share of their own pace a party has settled on, since when; seen: when somebody slower was last in front
  function group(L) { let G = groups.get(L); if (!G) groups.set(L, G = { tick: 0, who: [], goal: 1, since: 9, seen: -9, calm: 0, shift: 0, keep: 0, tried: rnd() * 2, pass: rnd(), round: 0, met: -9 }); return G; }
  // is there a way past on this side: nobody, for some metres, where the party would be
  function free(G, by) {
    for (const P of G.who) { const l = P.home + by; if (l < -0.5 || l > room(P) + 0.1) return false; const s = Math.sin(P.way), c = Math.cos(P.way), d = l - P.lane;
      for (const O of close) { if (lead[O.i] === lead[P.i]) continue; const dx = O.x - P.x, dy = O.y - P.y, ahead = dx * s - dy * c, side = dx * c + dy * s; if (ahead > -1.2 && ahead < 5 && Math.abs(side - d) < 0.62) return false; } }
    return true;
  }
  // how fast the visitor and their eyes go, evened out over a third of a second
  const last = [], moved = (i, x, y, dt) => { const V = last[i] ||= { x, y, u: 0, v: 0 }, dx = x - V.x, dy = y - V.y, k = Math.min(1, dt * 3); if (Math.hypot(dx, dy) > 1.5) V.u = V.v = 0; else if (dt > 0) { V.u += (dx / dt - V.u) * k; V.v += (dy / dt - V.v) * k; } V.x = x; V.y = y; return V; };
  // the ground beside the walk, `off` metres aside and as far ahead: is anything in the way there
  const stuck = (P, off, ahead = 0) => { const s = Math.sin(P.way), c = Math.cos(P.way), d = off - (P.off || 0); return blocked(P.x + c * d + s * ahead, P.y + s * d - c * ahead); };
  const back = (P, dt) => { if (P.off) P.off = near(P.off, 0, 0.35 * dt); };
  return function steer(out, dt, cx, cy, eyes, me) {
    close.length = 0; tick++; T += dt;
    for (const P of out) { if (P.eng) continue; if (P.w) { if (P.slow < 1) iP[P.i * 4 + 2] -= P.speed * dt * (1 - P.slow); put(P); }
      const d2 = (P.x - cx) ** 2 + (P.y - cy) ** 2; if (d2 < REACH * REACH || (P.busy && d2 < (REACH + 2) ** 2)) close.push(P); else if (P.busy) { back(P, dt); P.turn = near(P.turn || 0, 0, dt); if (P.slow < 1) pace(P, Math.min(1, P.slow + dt * 0.5)); else if (!P.turn && !P.off) P.busy = false; } }
    for (const P of close) if (P.w) { P.busy = true; const G = group(lead[P.i]); if (G.tick !== tick) { G.tick = tick; G.who.length = 0; G.gap = 9; G.u = 9; G.most = G.plan = 1; G.push = 0; G.dodge = 0; G.x = G.y = 0; } G.x = (G.x * G.who.length + P.x) / (G.who.length + 1); G.y = (G.y * G.who.length + P.y) / (G.who.length + 1); G.who.push(P); }
    const guest = me && me.level == null, posts = []; if (guest) posts.push([me.x, me.y, 0.8, 1, moved(0, me.x, me.y, dt)]); if (eyes) posts.push([eyes[0], eyes[1], 0.75, 0, moved(1, eyes[0], eyes[1], dt)]);
    for (const P of close) {
      if (!P.w) continue; const s = Math.sin(P.way), c = Math.cos(P.way), G = group(lead[P.i]), v = P.speed; let push = P.apart = 0;
      for (const O of close) { if (O === P) continue; if (lead[O.i] === lead[P.i]) { // companions who go round something do not go through one another
          if (!(P.off || O.off) || hands(P) || hands(O)) continue; const dx = O.x - P.x, dy = O.y - P.y, side = dx * c + dy * s, b = Math.abs(side); if (b < 0.55 && Math.abs(dx * s - dy * c) < 0.5) P.apart += (side > 0.02 || (side > -0.02 && O.i > P.i) ? -1 : 1) * (1 - b / 0.55) * 1.6; continue; } const dx = O.x - P.x, dy = O.y - P.y; if (dx * dx + dy * dy > 16) continue;
        const ahead = dx * s - dy * c, side = dx * c + dy * s, b = Math.abs(side), left = side > 0 || (side === 0 && O.i > P.i) ? -1 : 1; if (b > 0.9 || ahead < -0.5) continue;
        if (O.w && Math.cos(O.way - P.way) > 0.5) { // the same way: what counts is the pace they mean to keep, not every step of theirs
          const H = group(lead[O.i]), first = (H.x - G.x) * s - (H.y - G.y) * c; if (b < 0.5 && ahead > -0.5 && (first > 0.05 || (first > -0.05 && lead[O.i] > lead[P.i]))) { const u = O.speed * H.goal; /* of two parties mixed up one is the first, for all of them */ if (ahead - 0.6 * Math.max(0, v - u) < G.gap - 0.6 * Math.max(0, v - G.u)) { G.gap = ahead; G.u = u; } }
          if (Math.abs(ahead) < 0.7 && b < 0.65) push += left * (1 - b / 0.65) * 1.2; // shoulder to shoulder: a little apart
        } else if (ahead > -0.3 && ahead < 3.5 && b < 0.75) { // across or against: both give way to the side; whoever has the other close before them slows
          push += left * (1 - b / 0.75) * (1 - Math.max(0, ahead) / 3.5) * 2; if (O.i > P.i && b < 0.35 && ahead > 0 && ahead < 1) if (!O.w || Math.cos(O.way - P.way) > -0.5) G.most = Math.min(G.most, O.w ? 0.6 : ahead < 0.55 ? 0 : 0.6); } }
      // the visitor, and the eyes behind them: one long obstacle, passed on the side that has room and on no other. Who holds hands goes round together
      // where the visitor comes from the side: the quickest pace that leaves both them and their eyes room to pass, before or behind
      const X = posts.filter(([x, y, , , V]) => { const l = Math.hypot(V.u, V.v); return l > 0.6 && Math.abs(V.u * s - V.v * c) < 0.8 * l && (x - P.x) ** 2 + (y - P.y) ** 2 < 49; }); if (X.length) { let best = -1, to = 1; for (const f of [1, 0.6, 0.35, 0]) { let room = 9; for (const [x, y, , , V] of X) { const dx = x - P.x, dy = y - P.y, u = V.u - f * v * s, w = V.v + f * v * c, t = clamp(-(dx * u + dy * w) / (u * u + w * w || 1), 0, 3.5); room = Math.min(room, Math.hypot(dx + u * t, dy + w * t)); } if (room > best + 0.1) { best = room; to = f; } if (room > 0.75) break; } if (to < G.plan) G.plan = to; }
      P.dodge = 0; for (const [x, y, r, body, V] of posts) { const dx = x - P.x, dy = y - P.y, ahead = dx * s - dy * c, side = dx * c + dy * s;
        if (ahead < -0.6 || ahead > 7 || Math.abs(side) > r + 0.3) continue;
        const K = hands(P) ? G : P; if (!K.round || T - K.met > 3) { let lo = 9, hi = -9; for (const Q of K === G ? G.who : [P]) { const l = soft(Q.lane, room(Q)); lo = Math.min(lo, l); hi = Math.max(hi, l); } const own = soft(P.lane, room(P)) + (P.off || 0); let R = -9, L = -9; for (const [px, py, pr] of posts) { const at = own + (px - P.x) * c + (py - P.y) * s; R = Math.max(R, at + pr); L = Math.max(L, pr - at); } R -= lo; L += hi; const shut = (d) => (stuck(P, (P.off || 0) + d) || stuck(P, (P.off || 0) + d, Math.max(0, ahead)) ? 9 : 0); K.round = R + 9 * Math.max(0, hi + R - room(P) - 0.6) + shut(R) < L + 9 * Math.max(0, L - lo - 0.7) + shut(-L) ? 1 : -1; }
        K.met = T; const need = side + K.round * r; if (need * K.round > 0 && Math.abs(need) > Math.abs(P.dodge)) P.dodge = need; if (K === G && Math.abs(P.dodge) > Math.abs(G.dodge)) G.dodge = P.dodge; if (body && !X.length && ahead > 0 && ahead < 0.9 && Math.abs(need) > 0.45) G.most = Math.min(G.most, Math.hypot(dx, dy) < 0.4 ? 0 : 0.5); }
      P.near = push; if (Math.abs(push) > Math.abs(G.push)) G.push = push;
    }
    for (const [L, G] of groups) {
      if (G.tick !== tick) { if (tick - G.tick > 600) groups.delete(L); continue; }
      const v = G.who[0].speed, lo = 0.7 + 0.25 * v; G.since += dt; const set = (g) => { G.goal = clamp(g, 0, 1); G.since = 0; };
      if (G.plan < G.goal) { set(G.plan); G.let = true; G.seen = T; } else if (G.let && G.plan > G.goal && G.since > 0.8) { set(G.plan); G.let = G.plan < 1; }
      else if (G.most < G.goal && (G.goal < 1 || G.since > 4 || G.most < 0.55)) { set(G.most); G.seen = T; G.calm = 0; }
      else if (G.gap < 4 && (G.u < v * 0.98 || G.gap < lo)) { // somebody before them who is slower
        G.seen = T; const u = G.u / v, stand = G.u < 0.2; let g = G.goal;
        if (G.gap < 0.45 || (stand && G.gap < 0.85)) g = Math.min(g, stand ? 0 : Math.max(0.25, u * 0.6)); else if (G.gap < lo) g = Math.min(g, Math.max(0.35, u * 0.9)); else if (G.gap < lo + 1.2 * Math.max(0.2, G.goal - u) * v) g = Math.min(g, u); // closing in: into their pace
        if (g < G.goal - 0.04) { if (G.since > 2.5 || g < G.goal - 0.4 || (G.gap < 0.45 && G.since > 1.2)) set(g); G.calm = 0; }
        // the gap has grown too wide: a little quicker again, not at once
        else if (G.gap > lo + 0.9 && u > G.goal + 0.05) { if ((G.calm += dt) > 1.5 && G.since > 3) { set(Math.min(1, u)); G.calm = 0; } } else G.calm = 0;
        // past, or not: thought over once every few seconds, and then done
        if (!G.shift && (G.tried -= dt) < 0) { G.tried = 3 + 3 * rnd(); if (G.pass < 0.75) { const a = rnd() < 0.5 ? 0.85 : -0.85, by = [a, -a, a * 1.5, -a * 1.5].find((b) => free(G, b)); if (by) { G.shift = by; G.keep = 6; } } }
      } else if (G.goal < 1 && G.since > 2.5 && T - G.seen > (G.goal < 0.3 ? 0.7 : 3)) set(1);
      if (G.shift && (G.keep -= dt) < 0) { G.keep = 1.5; if (free(G, 0)) G.shift = 0; }
    }
    for (const P of close) {
      if (!P.w) continue; const L = lead[P.i], G = groups.get(L), a = P.i * 4;
      if (P.wait > 1.5 ? G.goal >= 0.3 : P.slow > 0) P.wait = 0; else P.wait += dt; const goal = P.wait > 1.5 ? Math.max(0.45, G.goal) : G.goal; // long enough: round it
      // sideways: like the walk itself without jerks, and the body turns with it. Round the visitor a step off the walk is allowed
      const by = hands(P) ? G.dodge : P.dodge, push = hands(P) ? G.push : P.near + 0.3 * G.push, side = by ? 0 : clamp(clamp((P.home + G.shift - P.lane) * 0.6, -0.4, 0.4) * Math.max(0, 1 - 4 * Math.abs(push)) + push, -0.5, 0.5), go = Math.min(1, P.slow * 1.6); P.drift = near(P.drift || 0, side * go, 1.6 * dt);
      const l = clamp(P.lane + P.drift * dt, -0.6, Math.max(2.4, P.home + 1.3)); if (Math.abs(l - P.lane) > 1e-5) { P.lane = l; P.moved = true; }
      const in0 = soft(P.lane, room(P)), o = P.off || 0; P.step = near(P.step || 0, (by ? clamp(by * 2 + P.near + P.apart, -1, 1) : T - (hands(P) ? G.met : P.met ?? -9) < 1 ? 0 : clamp(-o * 0.7 + P.apart, -0.4, 0.4)) * go, 2 * dt); P.off = clamp(o + P.step * dt, Math.min(o, -1.2 - in0), Math.max(o, room(P) + 1 - in0));
      if (P.off && Math.abs(P.off) >= Math.abs(o) && (stuck(P, P.off) || stuck(P, P.off, 0.7) || stuck(P, P.off, 1.4))) { P.step = -Math.sign(P.off) * Math.min(0.8, Math.abs(o) * 2) * go; P.off = near(o, 0, Math.abs(P.step) * dt); } // no room for that here: back in time
      if (!by && Math.abs(P.off) < 0.004 && Math.abs(P.step) < 0.01) P.off = P.step = 0;
      P.turn = 0.8 * Math.atan2(P.drift + P.step, Math.max(0.5, P.speed * P.slow));
      if (goal < 0.3) { if (P.slow > 0) { const k = P.frames / (P.clip.strides || 1) / 2, f = (time() * P.rate + P.phase) / k, e = Math.abs(f - Math.round(f)); pace(P, P.slow <= 0.4 && e < 0.06 ? 0 : Math.max(0.35, P.slow - dt * 1.6)); } }
      else if (Math.abs(P.slow - goal) > 1e-4) pace(P, near(P.slow, goal, dt * (goal > P.slow ? 0.35 : goal < P.slow - 0.3 ? 1.2 : 0.4)));
      if (P.slow === 1 && L !== P.i && live.get(L)?.slow === 1) { const d = iP[L * 4 + 2] - behind[P.i] - iP[a + 2]; if (Math.abs(d) > 0.004 && Math.abs(d) < 3) { iP[a + 2] += clamp(d, -0.08 * dt, 0.08 * dt); P.moved = true; } }
    }
  };
}
