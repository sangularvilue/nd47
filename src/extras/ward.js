// Stage only: people out of the mixed wardrobe. ?n=24 how many, ?seed=, ?codes=code,code  ?walk=1  ?h=heading  ?lod=0..2  ?sex=man|woman  ?top= ?outer= ?bottom= fixes a garment, ?row=per row  ?shade=n the last n columns in shade
import * as THREE from 'three';
import { loadWardrobe, person } from '../people2/wardrobe.js';
import { outfit, encode, decode, rng } from '../people2/outfit.js';
import { shared, place, loadPerson, campusHeads } from './people2.js';
import { faceData, skullOf } from '../people2/extras.js';
export async function build(ctx) {
  if (!ctx.stage) return null; const Q = new URLSearchParams(location.search), S = shared(ctx.sunDir), n = +(Q.get('n') ?? 24), per = +(Q.get('row') ?? 12), X = 400, Y = -300, h = +(Q.get('h') ?? 0), lod = +(Q.get('lod') ?? 0), r = rng(+(Q.get('seed') ?? 47)), W = {}, kit = await campusHeads(ctx); kit.uT.value = 4.2;
  const list = Q.get('codes')?.split(',').map(decode) || Array.from({ length: n }, () => outfit(r, Q.get('sex') ? { sex: Q.get('sex') } : {})); for (const o of list) for (const k of ['top', 'outer', 'bottom', 'skirt', 'build', 'shoes']) if (Q.has(k)) o[k] = k === 'shoes' ? +Q.get(k) : Q.get(k);
  const F = await faceData(), adults = { man: [], woman: [] }; for (const k in kit.avatars) if (/_Adult_/.test(k) && F[k]) adults[/^Male/.test(k) ? 'man' : 'woman'].push(k);
  for (const s of new Set(list.map((o) => o.sex))) { W[s] = await loadWardrobe(s, S, { tile: +(Q.get('tile') ?? 512) }); W[s].hand = (await loadPerson(s, S)).H.head.hand; }
  const t0 = performance.now(), log = []; let tris = 0, seen = { man: 0, woman: 0 };
  for (const [i, o] of list.entries()) { const w = W[o.sex], heads = adults[o.sex], name = Q.get('head') || heads[(seen[o.sex]++ * 5 + 2) % heads.length], q = rng(o.seed);
    if (Q.has('style')) o.style = +Q.get('style') + (Q.has('styles') ? i : 0); else if (q() < 0.45) o.style = o.sex === 'man' ? (q() * 5) | 0 : 5 + ((q() * 10) | 0); if (o.sex === 'man' && (Q.has('beard') || q() < 0.3)) o.beard = 0.15 + q() * 0.85; if (Q.has('hat')) o.hat = Q.get('hat');
    const P = person(w, o, kit, F, name, w.hand, { lod }); tris += P.tris; const c = i % per, k = Math.floor(i / per), x = X + (c - (per - 1) / 2) * +(Q.get('dx') ?? 0.8), y = Y + k * +(Q.get('dy') ?? 1.6); place(P, [{ x, y, z: ctx.TER.h(x, y) - 0.02, h: h + (Q.has('turn') ? c * 0.55 : 0), pose: Q.has('walk') ? (i * 0.29) % 1 : 'stand', row: P.row }], ctx.scene); log.push(encode(o) + ':' + name.slice(-2)); }
  const sh = +(Q.get('shade') ?? 0), dx = +(Q.get('dx') ?? 0.8); if (sh) { const x = X + (per - 1 - (sh - 1) - (per - 1) / 2 + (sh - 1) / 2) * dx, b = new THREE.Mesh(new THREE.PlaneGeometry(sh * dx, 12), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })), c = new THREE.Vector3(x, ctx.TER.h(x, Y) + 1, -Y); b.position.copy(c).addScaledVector(ctx.sunDir, 9); b.lookAt(c); b.castShadow = true; ctx.scene.add(b); } // the last columns stand in open shade: an unseen wall between them and the sun
  console.warn('tops', Object.keys(F).filter((k) => kit.avatars[k]).map((k) => k.replace('_Adult', '') + ':' + skullOf(kit.avatars[k], k, F[k]).top.toFixed(3)).join(' ')); console.warn('ward', list.length, 'people', Math.round(performance.now() - t0), 'ms', tris, 'triangles', log.join(' ')); const { finalize } = await import('../materials.js'); finalize(ctx.scene, null); return {};
}
