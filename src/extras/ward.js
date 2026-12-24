// Stage only: people out of the mixed wardrobe. ?n=24 how many, ?seed=, ?codes=code,code  ?walk=1  ?h=heading  ?lod=0..2  ?sex=man|woman  ?top= ?outer= ?bottom= fixes a garment, ?row=per row
import * as THREE from 'three';
import { loadWardrobe, dress } from '../people2/wardrobe.js';
import { outfit, encode, decode, rng } from '../people2/outfit.js';
import { shared, place, loadPerson, campusHeads } from './people2.js';
import { makeHead } from '../people2/head.js';
export async function build(ctx) {
  if (!ctx.stage) return null; const Q = new URLSearchParams(location.search), S = shared(ctx.sunDir), n = +(Q.get('n') ?? 24), per = +(Q.get('row') ?? 12), X = 400, Y = -300, h = +(Q.get('h') ?? 0), lod = +(Q.get('lod') ?? 0), r = rng(+(Q.get('seed') ?? 47)), W = {}, kit = await campusHeads(ctx); kit.uT.value = 4.2;
  const list = Q.get('codes')?.split(',').map(decode) || Array.from({ length: n }, () => outfit(r, Q.get('sex') ? { sex: Q.get('sex') } : {})); for (const o of list) for (const k of ['top', 'outer', 'bottom', 'skirt', 'build', 'shoes']) if (Q.has(k)) o[k] = k === 'shoes' ? +Q.get(k) : Q.get(k);
  for (const s of new Set(list.map((o) => o.sex))) { W[s] = await loadWardrobe(s, S); W[s].head = (await loadPerson(s, S)).H.head; }
  const t0 = performance.now(), log = []; let tris = 0;
  for (const [i, o] of list.entries()) { const w = W[o.sex], P = dress(w, o, { lod }), e = w.H.anim[P.name].eye, f = w.H.anim[o.sex].eye, H = w.head; P.H.head = { ...H, shift: [H.shift[0], H.shift[1] - (e[2] - f[2]), H.shift[2] + e[1] - f[1]] }; if (!Q.has('nohead')) P.head = makeHead(kit.avatars[H.name], P, false); tris += P.tris; const c = i % per, k = Math.floor(i / per), x = X + (c - (per - 1) / 2) * +(Q.get('dx') ?? 0.8), y = Y + k * 1.6; place(P, [{ x, y, z: ctx.TER.h(x, y) - 0.02, h: h + (Q.has('turn') ? c * 0.55 : 0), pose: Q.has('walk') ? (i * 0.29) % 1 : 'stand', row: P.row }], ctx.scene); log.push(encode(o)); }
  console.warn('ward', list.length, 'people', Math.round(performance.now() - t0), 'ms', tris, 'triangles', log.join(' ')); const { finalize } = await import('../materials.js'); finalize(ctx.scene, null); return {};
}
