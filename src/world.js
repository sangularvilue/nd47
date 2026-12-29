// Builds the OSM-derived world: ground, land areas, roads, generic buildings, trees.
import { fenceRuns, FENCE_H } from './signature/fences.js';
import * as THREE from 'three';
import { addDetail, patch, facadePatch, MIRROR_CLIP, limestone } from './materials.js';
import { GroundMaps, setGround, groundMaterial, terrainTiles, curbs, kerbTop, Paint, decal } from './ground.js';
import { smoothRoads, clearTrunks } from './roads.js';
import { lotBays, BAY as STALL } from './bays.js';
import { tiled } from './ranges.js';
import { waterSurface, waveTexture } from './water.js';
import { shoreline, thicketFloor } from './lakeshore.js';
import { buildTrees } from './foliage.js';
import { SURF } from './surface.js';
import { TER, baseOf, drapeTriangles } from './terrain.js';
import { OPEN, openRect, PIER, uSnap } from './windows.js';
import { brickSkin as wallBrick, wallSkin } from './extras/walls.js';
import { roofSkin, plainGlass, furnishPanes } from './masonry.js';
import { buildFitted, buildDoors, facadeOf } from './buildings.js';
import { posts, prepareSignature, solids } from './signature.js';
import { MAIN, mainOutline, mainSolids } from './signature/mainwalk.js';
import { outdoorGround, outdoorParts } from './signature/outdoors.js';
import { drawMid } from './signature/midquad.js';
import { stepanSolids, stepanRoof, stepanWalls } from './signature/stepan.js';
import { brickTint } from './halls.js';
import { ownsDoor, placeDoors } from './extras/doors.js';
import { IDS as CROSSROADS, settle as settleCrossroads } from './extras/crossroads/table.js';
import { doorCut } from './library.js';
import { unseen } from './slim.js';
import { GeoBuilder, W, area, centroid, capPoly, obb, inset, outset, norm, hash1, mulberry, pip, inPoly } from './geo.js';

// Small parts in tiles of `size` metres, drawn only while the camera is within `far` metres of the tile; they throw no shadow
// a mapped fence as straight runs, left open where a road or a walk goes through
function openRuns(p, roads) {
  const out = []; for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i], r = [p[i + 1][0] - a[0], p[i + 1][1] - a[1]], L = Math.hypot(...r); if (L < 0.05) continue; const at = (t) => [a[0] + r[0] * t, a[1] + r[1] * t], gaps = [];
    for (const w of roads) for (let j = 0; j + 1 < w.p.length; j++) { const c = w.p[j], s = [w.p[j + 1][0] - c[0], w.p[j + 1][1] - c[1]], k = r[0] * s[1] - r[1] * s[0]; if (Math.abs(k) < 1e-6) continue; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; if (t < 0 || t > 1 || u < 0 || u > 1) continue; const h = Math.min(8 / L, (w.w / 2 + 0.6) * Math.hypot(...s) / Math.abs(k)); gaps.push([t - h, t + h]); }
    let t = 0; for (const [g0, g1] of gaps.sort((x, y) => x[0] - y[0])) { if (g0 > t) out.push([at(t), at(g0)]); t = Math.max(t, g1); } if (t < 1) out.push([at(t), at(1)]);
  } return out;
}
export function nearOnly(gb, mat, size, far, trim = (g) => g) {
  return gb.count ? splitTiles(trim(gb.build()), size).map((g) => { g.computeBoundingSphere(); const l = new THREE.LOD(), m = new THREE.Mesh(g, mat), c = g.boundingSphere.center; l.position.copy(c); m.position.copy(c).negate(); m.receiveShadow = true; l.addLevel(m, 0); l.addLevel(new THREE.Object3D(), far + g.boundingSphere.radius); return l; }) : [];
}

// Split a non-indexed geometry into square tiles by triangle centroid, so off-screen tiles are culled.
export function splitTiles(g, size) {
  const P = g.attributes.position.array, n = P.length / 9, buckets = new Map();
  for (let t = 0; t < n; t++) {
    const cx = (P[t * 9] + P[t * 9 + 3] + P[t * 9 + 6]) / 3, cz = (P[t * 9 + 2] + P[t * 9 + 5] + P[t * 9 + 8]) / 3;
    const k = Math.floor(cx / size) + ',' + Math.floor(cz / size);
    (buckets.get(k) || buckets.set(k, []).get(k)).push(t);
  }
  if (buckets.size <= 1) return [g];
  const out = [...buckets.values()].map(() => new THREE.BufferGeometry());
  for (const [name, a] of Object.entries(g.attributes)) { // one attribute after the other, each let go once it is dealt out
    const s = a.itemSize * 3, src = a.array; let b = 0;
    for (const tris of buckets.values()) {
      const dst = new src.constructor(tris.length * s); let i = 0; for (const t of tris) for (let k = t * s, e = k + s; k < e; k++) dst[i++] = src[k];
      out[b++].setAttribute(name, new THREE.BufferAttribute(dst, a.itemSize, a.normalized));
    }
    g.deleteAttribute(name);
  }
  for (const ng of out) ng.computeBoundingSphere();
  g.dispose();
  return out;
}
// facade kinds: 0 ND brick, 1 house, 2 commercial brick, 3 concrete, 4 metal, 5 library granite, 6 stadium, 7 modern academic, 8 tall-sash hall, 9 great-hall window, 10 kept for the single plain sash, 11 pairs of narrow windows
const BAY = [[3.4, 3.9], [3.6, 3.0], [4.2, 4.0], [5.0, 3.2], [4.0, 4.0], [3.2, 3.2], [8, 9], [4.4, 4.1], [2.9, 3.9], [4.8, 9.6], [2.9, 3.9], [3.3, 3.6], [2.9, 3.9], [2.9, 3.9]];
const HOUSE_COLS = [[0.95, 0.94, 0.9], [0.8, 0.82, 0.84], [0.62, 0.7, 0.8], [0.93, 0.87, 0.68], [0.7, 0.76, 0.66], [0.85, 0.8, 0.72], [0.55, 0.5, 0.48], [0.9, 0.9, 0.92]];
export const SPECIAL = new Set(['Notre Dame Stadium', 'Stepan Center']);

// The country beyond the survey, as it looks from the air: woods in autumn colours, pasture, stubble and ploughed fields in a square northern Indiana grid.
// Painted on the ground, because out there a tree is smaller than a pixel. Invented, like the trees below: nothing out there is mapped.
function farLand(mat, [x0, y0, x1, y1]) {
  return patch(mat, 'farland', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    float fh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float fn(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + 1.0), f.x), f.y); }`)
    .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
    { vec2 fp = vec2(vGP.x, -vGP.z), fo = max(vec2(${x0.toFixed(1)}, ${y0.toFixed(1)}) - fp, fp - vec2(${x1.toFixed(1)}, ${y1.toFixed(1)})); float fd = length(max(fo, 0.0)), fpx = length(fwidth(fp)) * 0.5;
      vec2 fc = fp / vec2(402.0, 201.0), fi = floor(fc), fe = min(fract(fc), 1.0 - fract(fc)) * vec2(402.0, 201.0); float fk = fh(fi + 3.0);
      vec3 field = fk < 0.3 ? vec3(0.060, 0.100, 0.022) : fk < 0.6 ? vec3(0.230, 0.180, 0.085) : fk < 0.8 ? vec3(0.150, 0.110, 0.062) : vec3(0.105, 0.125, 0.040); field *= 0.85 + 0.3 * fn(fp / 37.0);
      float big = 0.55 * fn(fp / 610.0 + 7.0) + 0.30 * fn(fp / 190.0) + 0.15 * fn(fp / 47.0), wood = smoothstep(0.47, 0.52, big + 0.06 * smoothstep(900.0, 3500.0, fd)); wood = max(wood, 0.85 * smoothstep(9.0, 4.0, min(fe.x, fe.y) - 3.0 * fn(fp / 13.0))); // hedgerows between the fields
      vec2 tc = fp / 9.0 + 0.7 * vec2(fn(fp / 6.0), fn(fp / 6.0 + 9.0)), ti = floor(tc), tf = fract(tc) - 0.5; float th = fh(ti), near = 1.0 - smoothstep(2.0, 7.0, fpx), dome = 1.15 - 1.5 * dot(tf, tf) + 0.35 * dot(tf, vec2(-0.5, -0.86));
      { float town = 1.0 - smoothstep(1100.0, 1900.0, fd); field = mix(field, vec3(0.075, 0.105, 0.030) * (0.8 + 0.4 * fn(fp / 23.0)), town); wood *= 1.0 - 0.75 * town; } // lawns and yards round the city's houses (src/signature/beyond.js)
      vec3 crown = th < 0.36 ? vec3(0.085, 0.105, 0.028) : th < 0.62 ? vec3(0.250, 0.165, 0.035) : th < 0.82 ? vec3(0.200, 0.095, 0.030) : th < 0.9 ? vec3(0.150, 0.045, 0.025) : vec3(0.040, 0.060, 0.028);
      vec3 mean = vec3(0.150, 0.110, 0.031) * (0.75 + 0.5 * fn(fp / 83.0)); crown = mix(mean * 0.72, crown * clamp(dome, 0.25, 1.2), near); // past a few hundred metres only the mixture is left
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(field, crown, wood), smoothstep(60.0, 420.0, fd + 160.0 * (fn(fp / 71.0) - 0.5))); }`); });
}

// Woods and street trees beyond the survey edge, thinning towards the horizon (set dressing only: nothing out there is mapped).
export function outskirts([x0, y0, x1, y1], n) {
  const rng = mulberry(90210), out = [], noise = (x, y) => Math.sin(x / 310 + 1.3) * Math.cos(y / 270) + 0.6 * Math.sin(x / 97 + y / 131) + 0.4 * Math.sin(y / 53 - x / 71);
  for (let i = 0; i < n * 12 && out.length < n; i++) {
    const d = 12 + Math.pow(rng(), 1.7) * 2600, s = rng() * 4 | 0, W = x1 - x0 + 2 * d, H = y1 - y0 + 2 * d;
    const [x, y] = s === 0 ? [x0 - d + rng() * W, y0 - d] : s === 1 ? [x0 - d + rng() * W, y1 + d] : s === 2 ? [x0 - d, y0 - d + rng() * H] : [x1 + d, y0 - d + rng() * H];
    if (noise(x, y) + rng() * 1.2 < 0.35) continue;
    out.push([x, y, 0.75 + rng() * 0.6, rng() < 0.12 ? 1 : 0]);
  }
  return out;
}

export function buildWorld(data, T, scene, env) {
  prepareSignature(data); const out = { colliders: [], named: [], roofs: [], mirrorHide: [] };
  const matOpts = { roughness: 0.92, metalness: 0.0 };

  smoothRoads(data); clearTrunks(data); // before anything is laid along a street
  // ---------------- ground ----------------
  const S = T.scan;
  // tint helper for scans: target colour + the scan's average luminance
  const tintOf = (id, hex) => (S && S[id] ? { color: new THREE.Color(hex), avgL: 0.2126 * S[id].avg.r + 0.7152 * S[id].avg.g + 0.0722 * S[id].avg.b } : null);
  // one surface for lawns, woods, walks, roads and shores (ground.js); only courts, sand and the running track are laid on top
  const maps = out.maps = new GroundMaps(data, T.ground2); setGround(T.ground2, maps);
  const groundMat = groundMaterial({ lite: T.lite, cave: TER.h(-104, 2.8) - 0.1, tiles: T.lite });
  const land = terrainTiles(groundMat); scene.add(land);
  // Beyond the survey: rings that carry the edge grade outward, then settle to the regional level, so there is no seam and no void
  {
    const [x0, y0, x1, y1] = data.bounds, rim = [], cr = 40;                     // perimeter with rounded corners: [x, y, nx, ny]
    const run = (ax, ay, bx, by, nx, ny) => { const L = Math.hypot(bx - ax, by - ay), n = Math.ceil(L / 14); for (let i = 0; i < n; i++) rim.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n, nx, ny]); };
    const fan = (x, y, a0) => { for (let i = 0; i < 10; i++) { const a = a0 + i / 10 * Math.PI / 2; rim.push([x, y, Math.cos(a), Math.sin(a)]); } };
    run(x0, y0, x1, y0, 0, -1); fan(x1, y0, -Math.PI / 2); run(x1, y0, x1, y1, 1, 0); fan(x1, y1, 0); run(x1, y1, x0, y1, 0, 1); fan(x0, y1, Math.PI / 2); run(x0, y1, x0, y0, -1, 0); fan(x0, y0, Math.PI);
    const D = [-9, 0, cr, 160, 420, 900, 1800, 4000, 9000, 26000], pos = [], uv = [], idx = [], n = rim.length;
    D.forEach((d, k) => rim.forEach(([x, y, nx, ny]) => {
      const X = x + nx * d, Y = y + ny * d, e = TER.h(Math.min(x1 - 6, Math.max(x0 + 6, X)), Math.min(y1 - 6, Math.max(y0 + 6, Y))), f = Math.min(1, Math.max(0, (d - 900) / 3100));
      pos.push(X, (k ? e - 0.03 : e - 0.4) * (1 - f) + 3 * f, -Y); uv.push(X / 24, Y / 24);
    }));
    for (let k = 0; k + 1 < D.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n + i, b = k * n + j, c = a + n, e = b + n; idx.push(a, c, b, b, c, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const mat = farLand(groundMaterial({ lite: T.lite }), data.bounds); mat.side = THREE.DoubleSide;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
  // Drape a flat GeoBuilder onto the terrain (y values become offsets above grade)
  const draped = (gb, maxLen = 6) => {
    const d = drapeTriangles(gb.pos.view(), gb.uv.view(), TER.t, maxLen * (T.lite ? 3 : 2));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
    g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  };
  out.draped = draped;
  // wrap a draped geometry into culled tile meshes; returns a Group so callers can keep treating it as one object
  const tileMeshes = (g, mat) => { const grp = new THREE.Group(); for (const t of splitTiles(g, 560)) { const m = new THREE.Mesh(t, mat); m.receiveShadow = true; grp.add(m); } return grp; };

  // ---------------- laid surfaces ----------------
  const AREA = { playground: [0x5a3a30, 0.95], sand: [0x947b53, 1], track: [0x6e332a, 0.9], court: [0x34564a, 0.8] }, waterPolys = data.areas.filter((a) => a.t === 'water' || a.t === 'fountain');
  for (const [t, [color, roughness]] of Object.entries(AREA)) {
    const gb = new GeoBuilder(); for (const a of data.areas) if (a.t === t && !a.col) capPoly(gb, a.o, a.hl, t === 'sand' ? 0.11 : 0.02, 4, [1, 1, 1], true);
    if (t === 'sand' && gb.count) { const id = 'rock_boulder_dry', tn = tintOf(id, color); scene.add(tileMeshes(draped(gb, 0.75), decal(tn ? addDetail(new THREE.MeshStandardMaterial(S.set(id, 0.5, { color: 0xffffff, normalScale: new THREE.Vector2(0.35, 0.35) })), 5.3, 0.6, tn) : new THREE.MeshStandardMaterial({ color, roughness })))); continue; } // raked sand: the grain of the weathered rock scan already loaded, no joints, close to the ground's own bumps
    if (gb.count) scene.add(tileMeshes(draped(gb, 1.6), decal(addDetail(new THREE.MeshStandardMaterial(S && S.concrete_pavement ? S.set('concrete_pavement', 1, { color: new THREE.Color(color).multiplyScalar(1.8) }) : { color, roughness }), 4.3, 0.3))));
  }

  // ---------------- water ----------------
  {
    const pos = [], idx = [];
    // One mirror for the big lakes at their real level; ponds/pools elsewhere get glossy standard water (no extra pass)
    const big = waterPolys.filter((a) => Math.abs(area(a.o)) > 20000);
    const lakeW = big.reduce((s2, a) => s2 + Math.abs(area(a.o)), 0) || 1;
    const planeY = big.length ? big.reduce((s2, a) => s2 + (a.level ?? 0) * Math.abs(area(a.o)), 0) / lakeW : 0;
    const mirrored = waterPolys.filter((a) => Math.abs((a.level ?? 0) - planeY) < 2.5);
    const pool = data.areas.find((a) => a.n === 'Hesburgh Library Reflecting Pool');
    const glossy = waterPolys.filter((a) => !mirrored.includes(a)), grown = (a) => (a.o.length > 20 ? outset(a.o, 1.6) : a.o); // reach under the bank: the shore is where the ground rises through the water
    {
      const gb = new GeoBuilder();
      for (const a of glossy) if (T.lite || (a !== pool && a.n !== 'Clark Memorial Fountain')) capPoly(gb, grown(a), a.hl, (a.level ?? 0) + (a.o.length > 20 ? 0 : 0.02), 6, [1, 1, 1]);
      const gm = new THREE.Mesh(gb.build(), new THREE.MeshStandardMaterial({ color: 0x18241c, roughness: 0.05, metalness: 0.0, normalMap: waveTexture(), normalScale: new THREE.Vector2(0.06, 0.06) }));
      gm.receiveShadow = true; scene.add(gm);
    }
    for (const a of mirrored) {
      const contour = grown(a).map((p) => new THREE.Vector2(p[0], p[1]));
      const holes = (a.hl || []).map((r) => (inset(r, 1.6) || r).map((p) => new THREE.Vector2(p[0], p[1])));
      let faces; try { faces = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { continue; }
      const base = pos.length / 3;
      for (const v of contour.concat(...holes)) pos.push(v.x, v.y, (a.level ?? 0) - planeY);
      for (const [i, j, k] of faces) idx.push(base + i, base + j, base + k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    g.setIndex(idx);
    const water = waterSurface(g, planeY, env, { lite: T.lite, hide: out.mirrorHide });
    scene.add(water);
    out.water = water;
    // the library's reflecting pool: a black-bottomed mirror with a granite kerb
    if (pool) {
      const lv = pool.level ?? 0, r = pool.o, c = pool.c || r.reduce((q, p) => [q[0] + p[0] / r.length, q[1] + p[1] / r.length], [0, 0]);
      if (!T.lite) { const pg = new THREE.ShapeGeometry(new THREE.Shape(r.map((p) => new THREE.Vector2(p[0], p[1])))); const pw = waterSurface(pg, lv + 0.02, env, { chop: 0.22, deep: 0x060a0b, bed: false, max: 0.94, near: [c[0], c[1], 190], hide: out.mirrorHide }); out.pool = pw; scene.add(pw); }
      const kb = new GeoBuilder(), out2 = outset(r, 0.62), top = Math.max(...out2.map((p) => TER.h(p[0], p[1]))) + 0.4; for (let i = 0; i < r.length; i++) { const j2 = (i + 1) % r.length, V = (p, y) => [p[0], y, -p[1]], L = Math.hypot(r[j2][0] - r[i][0], r[j2][1] - r[i][1]), uv = [[0, 0], [L, 0], [L, 0.6], [0, 0.6]], q = (A, B, C, D) => kb.quad(A, B, C, D, ...uv, [1, 1, 1]); q(V(out2[i], top - 1.4), V(out2[j2], top - 1.4), V(out2[j2], top), V(out2[i], top)); q(V(out2[i], top), V(out2[j2], top), V(r[j2], top), V(r[i], top)); q(V(r[i], top), V(r[j2], top), V(r[j2], lv - 0.3), V(r[i], lv - 0.3)); }
      const km = new THREE.Mesh(kb.build(), limestone(new THREE.MeshStandardMaterial({ color: 0x94827a, roughness: 0.6, side: THREE.DoubleSide }))); km.castShadow = km.receiveShadow = true; scene.add(km);
    }
    thicketFloor(maps); const shore = shoreline(waterPolys.filter((a) => a.o.length > 20 && a.level != null), scene, T, data.trees); out.updateShore = shore.update;
    out.waterPolys = waterPolys;
  }

  // ---------------- road furniture: curbs, paint, rails ----------------
  {
    const cb = T.lite ? null : curbs(maps, groundMat); if (cb) { scene.add(cb); const top = kerbTop(maps); SURF.add(top); SURF.kerb = (x, y) => { const r = maps.at(x, y)[1]; return r > -0.14 && r < 0.34 && [0, 0.12, 0.24].some((o) => top(x + o, y, 0) > 0.03 || top(x - o, y, 0) > 0.03 || top(x, y + o, 0) > 0.03 || top(x, y - o, 0) > 0.03); }; }
    out.updateGround = (cam) => { land.userData.update(cam, T.lite ? 80 : 150); out.updateShore?.(cam); if (cb) cb.userData.update(cam); };
    const paint = new Paint(T.lite), clear = (x, y, own) => !crossings.some((c) => Math.hypot(c.x - x, c.y - y) < 3.2) && !(joins.get(Math.round(x / 6) + ',' + Math.round(y / 6)) || []).some(([jx, jy, w, id]) => id !== own && Math.hypot(jx - x, jy - y) < w);
    const crossings = data.props.filter((p) => p.k === 'crossing'), MAIN = ['primary', 'secondary', 'tertiary', 'trunk'], joins = new Map(), big = data.roads.filter((r) => !r.f && r.w >= 5);
    for (const r of big) for (const p of [r.p[0], r.p.at(-1)]) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = (Math.round(p[0] / 6) + i) + ',' + (Math.round(p[1] / 6) + j); (joins.get(k) || joins.set(k, []).get(k)).push([p[0], p[1], r.w / 2 + 3.5, r]); }
    const runs = (r, off, dash, w, col) => { // follow the road, breaking at junctions and crosswalks
      let s = 0; for (let i = 0; i + 1 < r.p.length; i++) {
        const [ax, ay] = r.p[i], [bx, by] = r.p[i + 1], L = Math.hypot(bx - ax, by - ay); if (L < 0.01) continue; const ux = (bx - ax) / L, uy = (by - ay) / L, at = (t) => [ax + ux * t - uy * off, ay + uy * t + ux * off];
        for (let t = 0; t < L; t += 1.5) { const e = Math.min(L, t + 1.5), m = at((t + e) / 2); if (dash && (s + t) % 12 > 3) continue; if (clear(m[0], m[1], r) && maps.at(m[0], m[1])[1] < -0.25) paint.line(at(t), at(e), w, col); } s += L;
      }
    };
    for (const r of data.roads) {
      if (r.f || r.gq) continue;
      if (MAIN.includes(r.t)) { runs(r, 0.11, false, 0.1, 1); runs(r, -0.11, false, 0.1, 1); if (r.w >= 13) for (const o of [-3.6, 3.6]) runs(r, o, true, 0.1, 0); for (const o of [-1, 1]) runs(r, o * (r.w / 2 - 0.45), false, 0.1, 0); }
      else if (r.t === 'unclassified') { runs(r, 0.1, false, 0.1, 1); runs(r, -0.1, false, 0.1, 1); }
    }
    for (const c of crossings) { const w = Math.max(4, c.w || 7), dx = Math.cos(c.a), dy = Math.sin(c.a); if (w < 6.5) continue; for (const s of [-1, 1]) { const o = [c.x + dx * s * 3.1, c.y + dy * s * 3.1], half = s > 0 ? [0.3, w / 2 - 0.5] : [-w / 2 + 0.5, -0.3]; const P = (t) => [o[0] - dy * t, o[1] + dx * t]; if (maps.at(...P((half[0] + half[1]) / 2))[1] < -0.3) paint.line(P(half[0]), P(half[1]), 0.4, 0); } } // stop bars
    const done = new Set(), once = (a, b) => { const k = Math.round((a[0] + b[0]) * 1.5) + ',' + Math.round((a[1] + b[1]) * 1.5); for (const i of [0, -1, 1]) for (const j of [0, -1, 1]) { const [u, v] = k.split(',').map(Number); if (done.has((u + i) + ',' + (v + j))) return; } done.add(k); paint.line(a, b, 0.1, 0); };
    for (const list of lotBays(data).values()) for (const [x, y, hx, hy] of list) { const P = (d, w) => [x + hx * d - hy * w, y + hy * d + hx * w]; for (const s of [-1, 1]) once(P(-STALL.d / 2, s * STALL.w / 2), P(STALL.d / 2, s * STALL.w / 2)); once(P(STALL.d / 2, -STALL.w / 2), P(STALL.d / 2, STALL.w / 2)); }
    const pm = T.lite ? paint.mesh() : tiled(paint.mesh(), 64); pm.receiveShadow = true; pm.renderOrder = 1; pm.userData.sight = { mirror: false }; scene.add(pm);
    const rail = new Paint(); for (const p of data.rails) for (let i = 0; i + 1 < p.length; i++) rail.line(p[i], p[i + 1], 4, 0);
    if (rail.x.length) { const m = rail.mesh(); m.material = decal(new THREE.MeshStandardMaterial({ color: 0x5a5048, roughness: 1 })); m.receiveShadow = true; scene.add(m); }
  }

  // ---------------- buildings ----------------
  {
    const walls = Array.from({ length: BAY.length }, () => new GeoBuilder());
    const roofs = { slate: new GeoBuilder(), tile: new GeoBuilder(), copper: new GeoBuilder(), shingle: new GeoBuilder(), flat: new GeoBuilder(), lead: new GeoBuilder() };
    const trim = new GeoBuilder(true), fine = new GeoBuilder(true), units = new GeoBuilder(), plain = new GeoBuilder(), plainRed = new GeoBuilder(), siding = new GeoBuilder(), detail = new GeoBuilder(true);
    const gbs = { walls, roofs, trim, fine, detail, units, plain, plainRed, siding, blend: new GeoBuilder(), mixed: new GeoBuilder(), glass: new GeoBuilder(), bay: BAY, cells: out.windows = [], base: 0, lite: !!T.lite }; if (T.lite) gbs.fine = detail; // phones: one builder for all that shows only close by
    settleCrossroads(data); // the student centre's three blocks are drawn in src/extras/crossroads.js
    data.doorKits = placeDoors(data, TER); for (const s of data.doorKits) { const b = data.buildings.find((q) => q.id === s.id); (b.portals || (b.portals = [])).push(s); } // src/extras/doors.js draws these
    for (const d of data.doors || []) { const b = data.buildings.find((q) => q.id === d[5]); if (b && !ownsDoor(d, b)) (b.doors || (b.doors = [])).push(d); }
    const kindOf = (b) => {
      if (b.n === 'Hesburgh Library' || [1185999646, 1185987280, 1188681935].includes(b.id)) return 5;
      return b.k;
    };
    const allB = () => [...walls, ...Object.values(roofs), trim, fine, units, plain, plainRed, siding, detail, gbs.blend, gbs.mixed, gbs.glass];
    let pend = null;
    const flush = () => { if (!pend) return; const [marks, base] = pend; allB().forEach((g, i) => { for (let k = marks[i] + 1; k < g.pos.length; k += 3) g.pos.a[k] += base; }); pend = null; };
    const wingBoxes = (b) => {
      const ca = Math.cos(b.ax), sa = Math.sin(b.ax);
      for (const [cx, cy, p, q, turn] of b.m) { const hu = turn ? q : p, hv = turn ? p : q; for (const o of solids(b, [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [cx + i * hu * ca - j * hv * sa, cy + i * hu * sa + j * hv * ca]))) out.colliders.push({ o, n: b.n, id: b.id }); }
      for (const o of posts(b)) out.colliders.push({ o, n: o.low ? '' : b.n, id: b.id }); // '': low, the camera looks over it
    };
    for (const b of data.buildings) {
      flush();
      if (SPECIAL.has(b.n)) { if (b.n !== 'Stepan Center') out.colliders.push({ o: b.o, hl: b.n === 'Notre Dame Stadium' ? [] : b.hl, n: b.n }); if (b.n === 'Stepan Center') { pend = [allB().map((g) => g.pos.length), baseOf(b)]; stepanWalls(gbs, brickTint(b.id)); scene.add(stepanRoof(baseOf(b))); for (const o of stepanSolids()) out.colliders.push({ o, n: b.n, id: b.id }); } continue; }
      if (data.libDoor && (b.id === 16109833 || b.id === 1185999646)) { out.colliders.push({ o: b.o, hl: b.hl, n: b.n, id: b.id }); if (b.n) out.named.push({ n: b.n, c: b.c, a: b.a }); out.roofs.push({ b, top: b.h }); continue; } // built in libext.js
      if (b.gq || CROSSROADS.has(b.id)) { if (b.m) wingBoxes(b); if (b.gq && b.mid) { pend = [allB().map((g) => g.pos.length), baseOf(b)]; drawMid(b, gbs, brickTint(b.id)); /* a porch before a baked wall */ } out.colliders.push({ o: b.id === MAIN ? mainOutline(b.o) : b.o, hl: b.hl, n: b.n, id: b.id }); if (b.id === MAIN) for (const o of mainSolids()) out.colliders.push({ o, n: '', id: b.id }); out.named.push({ n: b.n, c: b.c, a: b.a }); out.roofs.push({ b, top: b.h }); continue; }
      pend = [allB().map((g) => g.pos.length), baseOf(b)];
      const rng = mulberry(b.id | 0);
      const kind = kindOf(b);
      const [bw, fh] = BAY[kind];
      let tint;
      if (kind === 0) { const j = 0.98 + rng() * 0.04; tint = brickTint(b.id).map((v) => v * j); } // halls.js
      else if (kind === 1) tint = HOUSE_COLS[(rng() * HOUSE_COLS.length) | 0];
      else if (kind === 2) { const j = rng() * 0.15; tint = [1 - j, 0.95 - j, 0.95 - j]; }
      else tint = [0.95 + rng() * 0.05, 0.95 + rng() * 0.05, 0.95 + rng() * 0.05];
      if (b.m) {
        gbs.bowl = gbs.bowl || data.buildings.find((q) => q.n === 'Notre Dame Stadium')?.o; gbs.base = baseOf(b); gbs.soft = (x, y) => { const q = maps.at(x, y); return q[0] > 0.4 && q[1] > 0.4 && q[2] > 0.3; }; buildFitted(b, gbs, tint);
        // every wing is a closed box down to the ground, so nobody slips through a seam between two walls
        wingBoxes(b);
        if (b.n) out.named.push({ n: b.n, c: b.c, a: b.a });
        out.roofs.push({ b, top: b.h });
        continue;
      }
      let h = b.h, mh = b.mh || (b.part ? 0 : -2.5);
      if (b.rs === 'dome' && b.rh) h = Math.max(mh + 2, h - b.rh);
      if (b.n === 'Hesburgh Library') h = 10;
      if (b.n === 'Joyce Athletic Center') h = 10;
      const oriented = obb(b.o);
      const fill = oriented ? b.a / oriented.A : 0;
      // decide roof
      let roof = 'flat', rtex = 'flat';
      const pick = rng();
      if (b.rs === 'dome') roof = 'dome';
      else if (b.n === 'Basilica of the Sacred Heart') { roof = 'gable'; rtex = 'slate'; }
      else if (b.n === 'Main Building') { roof = 'mansard'; rtex = 'lead'; }
      else if (kind === 1 && b.bt !== 'garage' && b.bt !== 'shed' && b.bt !== 'garages' && fill > 0.7 && oriented.hv < 12) { roof = pick < 0.55 ? 'gable' : 'hip'; rtex = 'shingle'; }
      else if (kind === 0 && !b.part && b.bt !== 'roof') {
        rtex = pick < 0.55 ? 'slate' : pick < 0.9 ? 'tile' : 'copper';
        if (b.rc) rtex = /green|#4|#5[0-9a-f]9/i.test(b.rc) ? 'copper' : rtex;
        if (fill > 0.86 && oriented && oriented.hv < 15 && b.a < 3500 && b.h < 25) roof = oriented.hu / oriented.hv > 1.5 ? 'gable' : 'hip';
        else if (b.a < 14000 && b.hl.length === 0 && b.h < 30) roof = 'mansard';
      }
      // LiDAR says flat (lr 0) or gives the real rise (lr > 0); -1 keeps the heuristics above
      if (b.lr === 0 && roof !== 'dome') roof = 'flat';
      else if (b.lr > 0 && roof === 'flat' && b.bt !== 'roof' && !b.part) {
        roof = fill > 0.84 && oriented && oriented.hv < 16 ? (oriented.hu / oriented.hv > 1.5 ? 'gable' : 'hip') : b.hl.length === 0 ? 'mansard' : 'flat';
        if (rtex === 'flat') rtex = kind === 1 ? 'shingle' : pick < 0.6 ? 'slate' : 'tile';
      }
      if (b.bt === 'roof') { mh = Math.max(mh, h - 0.6); }

      // --- walls
      const gbw = b.blankBrick ? plain : walls[kind]; // bare: brick without windows, its own scale
      const rings = [b.o, ...b.hl];
      for (const ring of rings) {
        let u = 0;
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], c = ring[(i + 1) % ring.length];
          const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
          const bays = b.blankBrick ? L / 1.6 : Math.max(1, Math.round(L / bw));
          const v0 = mh / (b.blankBrick ? 1.6 : fh), v1 = h / (b.blankBrick ? 1.6 : fh);
          const cut = data.libDoor && (b.id === 16109833 || b.id === 1185999646) ? doorCut(data.libDoor, a, c) : null;
          if (!cut) gbw.quad(W(a, mh), W(c, mh), W(c, h), W(a, h), [u, v0], [u + bays, v0], [u + bays, v1], [u, v1], tint);
          else {
            const [s0, s1] = cut, at = (s) => [a[0] + (c[0] - a[0]) * s / L, a[1] + (c[1] - a[1]) * s / L], uu = (s) => u + bays * s / L, oh = data.libDoor.height + 0.45;
            const piece = (sa, sb, y0, y1) => { if (sb - sa < 0.01 || y1 <= y0) return; gbw.quad(W(at(sa), y0), W(at(sb), y0), W(at(sb), y1), W(at(sa), y1), [uu(sa), y0 / fh], [uu(sb), y0 / fh], [uu(sb), y1 / fh], [uu(sa), y1 / fh], tint); };
            piece(0, s0, mh, h); piece(s1, L, mh, h); piece(s0, s1, oh, h);
          }
          u += bays;
        }
      }
      if (b.bt !== 'roof') out.colliders.push({ o: b.o, hl: b.hl, n: b.n, id: b.id });
      if (b.n) out.named.push({ n: b.n, c: b.c, a: b.a });

      // --- roof
      const stone = kind === 0 ? [0.74, 0.7, 0.62] : kind === 1 ? [0.85, 0.85, 0.85] : [0.62, 0.61, 0.59];
      if (roof === 'gable' || roof === 'hip') {
        const o = oriented, ov = kind === 1 ? 0.45 : 0.35;
        const pitch = b.n === 'Basilica of the Sacred Heart' ? 1.05 : kind === 1 ? 0.6 + rng() * 0.2 : 0.75 + rng() * 0.25;
        const rise = b.lr > 0 ? Math.min(b.lr, o.hv * 1.6) : Math.min(o.hv * pitch, kind === 1 ? 4.5 : 12);
        const P = (su, sv) => [o.c[0] + o.u[0] * su + o.v[0] * sv, o.c[1] + o.u[1] * su + o.v[1] * sv];
        const HU = o.hu + ov, HV = o.hv + ov, eh = h - ov * pitch * 0.6;
        const c0 = P(-HU, -HV), c1 = P(HU, -HV), c2 = P(HU, HV), c3 = P(-HU, HV);
        const rl = roof === 'gable' ? HU : Math.max(0, o.hu - o.hv);
        const r0 = P(-rl, 0), r1 = P(rl, 0);
        const rg = roofs[rtex], top = h + rise;
        const ctr = [o.c[0], h - 1, -o.c[1]];
        const add = (A, B, C, ua, ub, uc) => triOut(rg, A, B, C, ua, ub, uc, ctr, [1, 1, 1]);
        const s = 4, sl = Math.sqrt(1 + pitch * pitch);
        const U = (p, hh) => [((p[0] - o.c[0]) * o.u[0] + (p[1] - o.c[1]) * o.u[1]) / s, ((hh - eh) * sl / pitch) / s];
        // long sides
        add(W(c0, eh), W(c1, eh), W(r1, top), U(c0, eh), U(c1, eh), U(r1, top));
        add(W(c0, eh), W(r1, top), W(r0, top), U(c0, eh), U(r1, top), U(r0, top));
        add(W(c2, eh), W(c3, eh), W(r0, top), U(c2, eh), U(c3, eh), U(r0, top));
        add(W(c2, eh), W(r0, top), W(r1, top), U(c2, eh), U(r0, top), U(r1, top));
        if (roof === 'hip') {
          const V = (p, hh) => [((p[0] - o.c[0]) * o.v[0] + (p[1] - o.c[1]) * o.v[1]) / s, ((hh - eh) * sl / pitch) / s];
          add(W(c1, eh), W(c2, eh), W(r1, top), V(c1, eh), V(c2, eh), V(r1, top));
          add(W(c3, eh), W(c0, eh), W(r0, top), V(c3, eh), V(c0, eh), V(r0, top));
        } else {
          // gable end walls in facade material + thin roof edge
          const E = (p, hh) => [((p[0] - o.c[0]) * o.v[0] + (p[1] - o.c[1]) * o.v[1]) / bw, hh / fh];
          const g0 = P(-o.hu, -o.hv), g1 = P(-o.hu, o.hv), gr0 = P(-o.hu, 0), g2 = P(o.hu, -o.hv), g3 = P(o.hu, o.hv), gr1 = P(o.hu, 0);
          triOut(gbw, W(g0, h), W(g1, h), W(gr0, top - 0.3), E(g0, h), E(g1, h), E(gr0, top), ctr, tint);
          triOut(gbw, W(g2, h), W(g3, h), W(gr1, top - 0.3), E(g2, h), E(g3, h), E(gr1, top), ctr, tint);
          // underside of overhang so gables don't look hollow
          triOut(gbw, W(c0, eh), W(c3, eh), W(r0, top), E(c0, eh), E(c3, eh), E(r0, top), ctr, tint);
          triOut(gbw, W(c1, eh), W(c2, eh), W(r1, top), E(c1, eh), E(c2, eh), E(r1, top), ctr, tint);
        }
        // ceiling cap under roof (in case footprint pokes outside the OBB-based roof)
        capPoly(roofs.flat, b.o, b.hl, h - 0.05, 4, [0.6, 0.6, 0.6]);
        out.roofs.push({ b, top });
      } else if (roof === 'mansard') {
        const d = b.lr > 0 ? Math.min(7, Math.max(1.6, b.lr * 0.9)) : Math.min(4, Math.max(1.6, Math.sqrt(b.a) * 0.09));
        let ins = inset(b.o, d), dd = d;
        if (!ins) { ins = inset(b.o, (dd = d * 0.55)); }
        const rise = b.n === 'Main Building' ? 5 : b.lr > 0 ? b.lr * (dd / d) : dd * 0.95;
        if (ins) {
          const rg = roofs[rtex];
          const ov = outset(b.o, 0.3);
          const eh = h - 0.2;
          for (let i = 0; i < b.o.length; i++) {
            const j = (i + 1) % b.o.length;
            const L = Math.hypot(b.o[j][0] - b.o[i][0], b.o[j][1] - b.o[i][1]) / 4;
            rg.quad(W(ov[i], eh), W(ov[j], eh), W(ins[j], h + rise), W(ins[i], h + rise), [0, 0], [L, 0], [L, rise / 3], [0, rise / 3], [1, 1, 1]);
          }
          capPoly(rg, ins, [], h + rise, 4, [0.82, 0.82, 0.82]);
          // ridge trim
          addBand(trim, ins, h + rise, h + rise + 0.35, 0.15, stone);
          out.roofs.push({ b, top: h + rise });
        } else { roof = 'flat'; }
      }
      if (roof === 'flat') {
        { const v = 0.62 + rng() * 0.32, warm = rng() * 0.06; capPoly(roofs.flat, b.o, b.hl, h, 4, [v + warm, v + warm * 0.5, v]); }
        if (b.blankBrick) addBand(trim, b.o, h, h + 0.32, 0.12, [0.60, 0.555, 0.46]);
        else if (b.bt !== 'roof' && kind !== 1) {
          const ph = kind === 0 ? 0.9 : 0.6;
          addBand(trim, b.o, h - (kind === 0 ? 0.6 : 0.3), h + ph, 0.25, stone);
          for (const hl of b.hl) addBand(trim, hl, h - 0.3, h + ph, 0.2, stone);
        }
        // rooftop mechanical units
        if (b.a > 700 && kind !== 1 && b.bt !== 'roof' && !b.blankBrick) {
          const n = Math.min(5, 1 + (b.a / 2500) | 0);
          for (let k = 0; k < n; k++) {
            const o = oriented; if (!o) break;
            const su = (rng() - 0.5) * o.hu * 1.2, sv = (rng() - 0.5) * o.hv * 1.2;
            const p = [o.c[0] + o.u[0] * su + o.v[0] * sv, o.c[1] + o.u[1] * su + o.v[1] * sv];
            if (!pip(p, b.o)) continue;
            box(units, p, o.u, 1.5 + rng() * 3, 1.2 + rng() * 2, h, h + 1.2 + rng() * 1.5, [0.75, 0.76, 0.78]);
          }
        }
        if (b.ph > 0 && b.hl.length === 0) {
          let best = null;
          for (let d = 1.5; d < 40; d *= 1.25) { const r = inset(b.o, d); if (!r) break; best = r; if (Math.abs(area(r)) / b.a <= b.phF) break; }
          if (best) {
            const top = h + b.ph; let u = 0;
            for (let i = 0; i < best.length; i++) { const a2 = best[i], c2 = best[(i + 1) % best.length]; const L2 = Math.hypot(c2[0] - a2[0], c2[1] - a2[1]); const bays = Math.max(1, Math.round(L2 / bw)); gbw.quad(W(a2, h), W(c2, h), W(c2, top), W(a2, top), [u, 0], [u + bays, 0], [u + bays, b.ph / fh], [u, b.ph / fh], tint); u += bays; }
            capPoly(roofs.flat, best, [], top, 4, [0.8, 0.8, 0.8]);
            addBand(trim, best, top - 0.3, top + 0.6, 0.2, stone);
          }
        }
        out.roofs.push({ b, top: h });
      }
      if (roof === 'dome') {
        const c = centroid(b.o), r = Math.sqrt(b.a / Math.PI);
        const R = (r * r + b.rh * b.rh) / (2 * b.rh), flat = b.rh < r * 0.6, g = new THREE.SphereGeometry(1, flat ? 72 : 40, 14, 0, Math.PI * 2, 0, flat ? Math.asin(r / R) : Math.PI / 2);
        if (flat) { g.scale(R, R, R); g.translate(0, b.rh - R, 0); } else g.scale(r, b.rh, r); g.translate(c[0], h + baseOf(b), -c[1]); // a low dome is a cap of a sphere
        const col = new THREE.Color(b.rc || '#d8d7c5');
        out.extraMeshes = out.extraMeshes || [];
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.1 }));
        m.castShadow = m.receiveShadow = true; scene.add(m);
        capPoly(roofs.flat, b.o, b.hl, h, 4, [1, 1, 1]);
      }
    }
    flush(); outdoorParts(gbs, data, out); // src/signature/outdoors.js
    const doorB = { trim: new GeoBuilder(true), wood: new GeoBuilder(), glass: gbs.glass };
    buildDoors((data.doors || []).filter((d) => { const b = data.buildings.find((q) => q.id === d[5]); return !b?.gq && !ownsDoor(d, b); }), new Map(data.buildings.map((b) => [b.id, b])), doorB, baseOf, TER.h);
    const mk = (gb, mat, cast = true, less = (g) => g) => { if (!gb.count) return; mat.shadowSide = THREE.DoubleSide; /* one-sided shells must stop the low sun on whichever face it meets, or it shines through to the window jambs */ for (const g of splitTiles(less(gb.build()), 520)) { const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; scene.add(m); } };
    const sc = (id, hex, tile) => (S && S[id] ? { id, scan: S[id], tint: hex ? new THREE.Color(hex) : S[id].avg.clone(), tile } : null);
    // ND's blended buff brick; limestone trim
    const ashlar = sc('sandstone_blocks_08', '#c0b7a3', 3.2), BUFF = { mix: 'south' }, RED = { mix: 'red' };
    T.ashlar = ashlar;
    [...walls, gbs.mixed].forEach((gb, i) => { const k = gb === gbs.mixed ? 0 : i; /* the same windows in the lively brick: same program, other colours */ if (T.facade[k]) mk(gb, facadePatch(new THREE.MeshStandardMaterial({ map: T.facade[k].map, roughnessMap: T.facade[k].mask, normalMap: T.facade[k].normal, vertexColors: true, roughness: 1, metalness: 0.0, envMapIntensity: 1.0 }), { bay: BAY[k][0], floor: BAY[k][1], depth: k === 9 ? 12 : 5.5, stone: k === 0 || k === 9 ? 1 : 0, key: k + (OPEN[k] ? 'o' : ''), open: OPEN[k] ? openRect(k) : null, pier: PIER[k], snap: uSnap, brick: gb === gbs.mixed ? { mix: 'blend' } : k === 2 ? RED : BUFF, lime: ashlar })); });
    // windowless brick (gables, parapets, slivers): UVs are metres / 1.6
    mk(plain, wallBrick(new THREE.MeshStandardMaterial({ vertexColors: true }), BUFF)); mk(plainRed, wallBrick(new THREE.MeshStandardMaterial({ vertexColors: true }), { ...RED, key: 'r' })); mk(gbs.blend, wallBrick(new THREE.MeshStandardMaterial({ vertexColors: true }), { mix: 'blend' }));
    mk(siding, new THREE.MeshStandardMaterial({ map: T.siding.map, normalMap: T.siding.normal, vertexColors: true, roughness: 0.85 }));
    const ROOF_SCAN = { slate: 'roof_slates_03', tile: 'clay_roof_tiles_02', shingle: 'grey_roof_01', flat: 'concrete_pavement' };
    for (const [k, gb] of Object.entries(roofs)) mk(gb, roofSkin(new THREE.MeshStandardMaterial(ROOF_SCAN[k] && S?.[ROOF_SCAN[k]] ? S.set(ROOF_SCAN[k], k === 'flat' ? 1.2 : 1, { vertexColors: true, color: 0xffffff }) : { map: T.roof[k].map, roughnessMap: T.roof[k].mask, normalMap: T.roof[k].normal, vertexColors: true, roughness: 1, metalness: k === 'lead' || k === 'copper' ? 0.35 : 0 }), k));
    const trimM = limestone(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), true);
    const less = T.lite ? (g) => unseen(g, (x, z) => TER.h(x, -z)) : (g) => g;
    mk(trim, trimM, !!T.ultra, less); mk(doorB.trim, trimM);
    outdoorGround(scene, data, out, { stone: trimM, tiles: splitTiles, lite: T.lite, earth: S?.rock_boulder_dry && tintOf('rock_boulder_dry', 0xffffff) ? decal(addDetail(new THREE.MeshStandardMaterial(S.set('rock_boulder_dry', 0.5, { color: 0xffffff, vertexColors: true, roughness: 1, roughnessMap: null, normalScale: new THREE.Vector2(0.35, 0.35) })), 5.3, 0.6, tintOf('rock_boulder_dry', 0xffffff))) : null, mat: decal(S?.concrete_pavement ? addDetail(new THREE.MeshStandardMaterial(S.set('concrete_pavement', 1, { color: 0xffffff, vertexColors: true })), 4.3, 0.3, tintOf('concrete_pavement', 0xffffff)) : new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true })) });
    scene.add(...nearOnly(fine, trimM, 48, T.lite ? 40 : 70), ...nearOnly(detail, trimM, T.lite ? 96 : 64, T.lite ? 80 : 120, less)); // detail: thin parts of the signature halls
    mk(doorB.wood, new THREE.MeshStandardMaterial({ map: T.wood.map, normalMap: T.wood.normal, roughnessMap: T.wood.mask, vertexColors: true, side: THREE.DoubleSide }));
    mk(doorB.glass, plainGlass(new THREE.MeshStandardMaterial({ color: 0x1a2024, vertexColors: true, roughness: 0.06, side: THREE.DoubleSide })), true, furnishPanes);
    mk(units, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.6, metalness: 0.3 }));
  }

  // ---------------- fences ----------------
  {
    const f = new GeoBuilder(), wire = new GeoBuilder(), rw = new GeoBuilder(), cap = new GeoBuilder(true);
    for (const bar of data.barriers) {
      const p = bar.p; const hgt = bar.t === 'fence' ? 1.6 : bar.h || 1.0; if (bar.t === 'retaining_wall') { retaining(rw, cap, p, hgt); continue; } if (bar.t === 'fence') continue;
      for (const [q0, q1] of openRuns(p, data.roads)) {
        const p = [q0, q1], i = 0, L = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]);
        const g0 = TER.h(p[i][0], p[i][1]), g1 = TER.h(p[i + 1][0], p[i + 1][1]);
        f.quad(W(p[i], g0 - 0.2), W(p[i + 1], g1 - 0.2), W(p[i + 1], g1 + hgt), W(p[i], g0 + hgt), [0, 0], [L / 2, 0], [L / 2, 1], [0, 1], bar.t === 'fence' ? [0.2, 0.22, 0.2] : [0.40, 0.36, 0.29]);
      }
    }
    for (const [p, q] of fenceRuns(data)) { // wire; its posts, and what stops people: src/signature/lots.js
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 3)), P = (k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n];
      for (let k = 0; k < n; k++) { const a = P(k), b = P(k + 1), ga = TER.h(...a), gb = TER.h(...b); wire.quad(W(a, ga), W(b, gb), W(b, gb + FENCE_H), W(a, ga + FENCE_H), [k * L / n, 0], [(k + 1) * L / n, 0], [(k + 1) * L / n, FENCE_H], [k * L / n, FENCE_H], [1, 1, 1]); }
    }
    const m = new THREE.Mesh(f.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, transparent: false }));
    m.castShadow = true; if (f.count) scene.add(m);
    if (wire.count) { const mw = patch(new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.7, metalness: 0.2, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'wire', (sh) => { // diamonds of 6 cm, far off only their mean
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWire;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWire = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWire;').replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        { vec2 q = vec2(vWire.x + vWire.y, vWire.x - vWire.y) / 0.085, w = fwidth(q) + 1e-4, d = abs(fract(q) - 0.5); vec2 l = 1.0 - smoothstep(vec2(0.045), vec2(0.045) + w, 0.5 - d); diffuseColor.a = mix(max(l.x, l.y), 0.24, smoothstep(0.3, 0.8, max(w.x, w.y))); }`); }); const o = new THREE.Mesh(wire.build(), mw); o.receiveShadow = true; o.renderOrder = 2; scene.add(o); }
    if (rw.count) for (const [g, mat] of [[rw, wallSkin(new THREE.MeshStandardMaterial({ color: 0xd2ccc2 }), { kind: 'tooled', key: 'rw' })], [cap, limestone(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), true)]]) { const o = new THREE.Mesh(g.build(), mat); if (g === rw) o.geometry.deleteAttribute('color'); o.castShadow = o.receiveShadow = true; scene.add(o); }
  }

  // ---------------- trees ----------------
  out.trees = T.skipTrees ? null : buildTrees(data.trees, scene, T);
  return out;
}

// Low wall of coursed limestone with a coping that throws the rain clear, mitred round the bends. rw: faces, uv in metres; cap: coping
// Assumed: height, thickness and stone. The survey gives only the line of these walls.
function retaining(rw, cap, p, hgt, t = 0.19, over = 0.05, ct = 0.11, col = [0.42, 0.388, 0.325]) {
  const n = p.length, dir = []; for (let i = 0; i + 1 < n; i++) { const x = p[i + 1][0] - p[i][0], y = p[i + 1][1] - p[i][1], l = Math.hypot(x, y) || 1; dir.push([x / l, y / l, l]); }
  const off = p.map((q, i) => { const a = dir[Math.max(0, i - 1)], b = dir[Math.min(n - 2, i)], x = -a[1] - b[1], y = a[0] + b[0], k = Math.min(1.6, 2 / Math.max(0.5, x * x + y * y)); return [x * k, y * k]; });
  const at = (i, o, e = 0) => { const d = i ? dir[n - 2] : dir[0]; return [p[i][0] + off[i][0] * o + d[0] * e, p[i][1] + off[i][1] * o + d[1] * e]; }, H = p.map((q) => TER.h(q[0], q[1]) + hgt); let u = 0;
  for (let i = 0; i + 1 < n; i++) { const L = dir[i][2], e0 = i ? 0 : -over, e1 = i + 2 < n ? 0 : over, y0 = H[i], y1 = H[i + 1], g0 = y0 - hgt - 0.4, g1 = y1 - hgt - 0.4, ends = [i ? 0 : 1, i + 2 < n ? 0 : 1];
    for (const s of [-1, 1]) { const [a, b, ya, yb, ga, gb] = s < 0 ? [at(i, -t), at(i + 1, -t), y0, y1, g0, g1] : [at(i + 1, t), at(i, t), y1, y0, g1, g0], [ca, cb] = s < 0 ? [at(i, -t - over, e0), at(i + 1, -t - over, e1)] : [at(i + 1, t + over, e1), at(i, t + over, e0)], [ia, ib] = s < 0 ? [at(i, 0, e0), at(i + 1, 0, e1)] : [at(i + 1, 0, e1), at(i, 0, e0)], [ua, ub] = s < 0 ? [u, u + L] : [u + L, u], fl = s < 0 ? ends : [ends[1], ends[0]];
      rw.quad(W(a, ga), W(b, gb), W(b, yb - ct), W(a, ya - ct), [ua, ga], [ub, gb], [ub, yb - ct], [ua, ya - ct]);
      cap.face(W(ca, ya - ct), W(cb, yb - ct), W(cb, yb - 0.02), W(ca, ya - 0.02), col, [...fl, 1, 1]); cap.face(W(ca, ya - 0.02), W(cb, yb - 0.02), W(ib, yb), W(ia, ya), col, [...fl, 1, 0]); cap.face(W(a, ya - ct), W(b, yb - ct), W(cb, yb - ct), W(ca, ya - ct), col, [...fl, 0, 1]); }
    u += L; }
  for (const i of [0, n - 1]) { const s = i ? 1 : -1, a = at(i, -t * s), b = at(i, t * s), y = H[i], g = y - hgt - 0.4, e = over * s, c = at(i, -(t + over) * s, e), d = at(i, (t + over) * s, e); rw.quad(W(a, g), W(b, g), W(b, y - ct), W(a, y - ct), [0, g], [2 * t, g], [2 * t, y - ct], [0, y - ct]); cap.face(W(c, y - ct), W(d, y - ct), W(d, y - 0.02), W(c, y - 0.02), col); }
}

function triOut(gb, a, b, c, ua, ub, uc, ref, color) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const mx = (a[0] + b[0] + c[0]) / 3 - ref[0], my = (a[1] + b[1] + c[1]) / 3 - ref[1], mz = (a[2] + b[2] + c[2]) / 3 - ref[2];
  if (nx * mx + ny * my + nz * mz < 0) gb.tri(a, c, b, ua, uc, ub, color); else gb.tri(a, b, c, ua, ub, uc, color);
}
// Vertical band around a ring from y0..y1, pushed outward by d (cornice / parapet) with a top cap.
export function addBand(gb, ring, y0, y1, d, color) {
  const o = outset(ring, d), i2 = inset(ring, 0.3) || ring;
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    gb.quad(W(o[i], y0), W(o[j], y0), W(o[j], y1), W(o[i], y1), [0, 0], [1, 0], [1, 1], [0, 1], color);
    gb.quad(W(o[i], y1), W(o[j], y1), W(i2[j], y1), W(i2[i], y1), [0, 0], [1, 0], [1, 1], [0, 1], color);
    gb.quad(W(i2[i], y1), W(i2[j], y1), W(i2[j], y0 + 0.2), W(i2[i], y0 + 0.2), [0, 0], [1, 0], [1, 1], [0, 1], color.map((c) => c * 0.8));
    gb.quad(W(o[j], y0), W(o[i], y0), W(ring[i], y0), W(ring[j], y0), [0, 0], [1, 0], [1, 1], [0, 1], color.map((c) => c * 0.7));
  }
}
export function box(gb, p, u, w, d, y0, y1, color) {
  const v = [-u[1], u[0]];
  const C = (su, sv) => [p[0] + u[0] * su + v[0] * sv, p[1] + u[1] * su + v[1] * sv];
  const c = [C(-w / 2, -d / 2), C(w / 2, -d / 2), C(w / 2, d / 2), C(-w / 2, d / 2)];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; gb.quad(W(c[i], y0), W(c[j], y0), W(c[j], y1), W(c[i], y1), [0, 0], [1, 0], [1, 1], [0, 1], color); }
  gb.quad(W(c[0], y1), W(c[1], y1), W(c[2], y1), W(c[3], y1), [0, 0], [1, 0], [1, 1], [0, 1], color);
}

