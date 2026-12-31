// What stands behind buildings or a rise of the ground need not be drawn. Once, at the end of loading, the campus is drawn from straight above into a map of heights, one
// step per metre. A thing is hidden when every line from the eye to its upper edge runs into a building (inside its surveyed outline, below its lowest roof there) or
// into the ground on the way. The question is asked for a circle around the eye, so that an answer stays true for a few steps; whoever has gone further than that
// sees the thing again until it is asked anew. It casts its shadow all the same, unless the whole space the shadow
// falls through is hidden as well and lies more than 60 m away.
import * as THREE from 'three';

const CELL = 2, ROOM = 2.4, UP = 0.7, WIDE = 3, RAYS = 40; // metres: cell of the map; how far the eye may go before an answer is worthless, sideways and up; between two lines at the thing
const pip = (x, y, R) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if (R[i][1] > y !== R[j][1] > y && x < (R[j][0] - R[i][0]) * (y - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };

// tops(x0, y0, w, h) → absolute heights seen from above, one per metre, row by row to the north; ground(x, y) → terrain
export async function heightMap({ buildings, ground, tops, margin = 6 }) {
  const list = buildings.filter((b) => b.bt !== 'roof' && b.h > 4 && b.o?.length > 2); let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9;
  for (const b of list) for (const p of b.o) { X0 = Math.min(X0, p[0]); X1 = Math.max(X1, p[0]); Y0 = Math.min(Y0, p[1]); Y1 = Math.max(Y1, p[1]); }
  X0 = Math.floor(X0 - margin); Y0 = Math.floor(Y0 - margin); const W = Math.ceil((X1 + margin - X0) / CELL), H = Math.ceil((Y1 + margin - Y0) / CELL), id = new Uint8Array(W * H), top = new Float32Array(W * H).fill(-1e9), land = new Float32Array(W * H), w = W * CELL, seen = await tops(X0, Y0, w, H * CELL);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) land[j * W + i] = ground(X0 + (i + 0.5) * CELL, Y0 + (j + 0.5) * CELL) - 0.6;
  list.forEach((b, n) => { let a = 1e9, c = 1e9, d = -1e9, e = -1e9; for (const p of b.o) { a = Math.min(a, p[0]); d = Math.max(d, p[0]); c = Math.min(c, p[1]); e = Math.max(e, p[1]); }
    for (let j = Math.floor((c - Y0) / CELL); j <= (e - Y0) / CELL; j++) for (let i = Math.floor((a - X0) / CELL); i <= (d - X0) / CELL; i++) {
      const x = X0 + i * CELL, y = Y0 + j * CELL, k = j * W + i; if (!pip(x + CELL / 2, y + CELL / 2, b.o)) continue; id[k] = n % 254 + 1;
      if (![[-0.5, -0.5], [CELL + 0.5, -0.5], [-0.5, CELL + 0.5], [CELL + 0.5, CELL + 0.5]].every((q) => pip(x + q[0], y + q[1], b.o))) continue; // the rim: walls stand back, corners are open
      let m = 1e9; for (let v = -1; v <= CELL; v++) for (let u = -1; u <= CELL; u++) { const p = (y - Y0 + v) * w + x - X0 + u; m = Math.min(m, seen[p] ?? -1e9); } if (m > land[k] + 3) top[k] = m - 0.4;
    } });
  return { X0, Y0, W, H, id, top, land };
}

export function makeHide(map) {
  const { X0, Y0, W, H, id, top, land } = map, cell = (x, y) => { const i = Math.floor((x - X0) / CELL), j = Math.floor((y - Y0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  const own = new Set();
  // is the line from (x, y, z) towards a, height t at distance d, stopped before d? Two cells in a row have to stop it
  function stopped(x, y, z, a, t, d) {
    const cx = Math.cos(a) * CELL, cy = Math.sin(a) * CELL, n = Math.floor(d / CELL) - 1, dz = (t - z) / d * CELL; let u = (x - X0) / CELL, v = (y - Y0) / CELL, run = 0; const du = cx / CELL, dv = cy / CELL;
    for (let k = 1; k <= n; k++) { u += du; v += dv; z += dz; const i = u | 0, j = v | 0; if (u < 0 || v < 0 || i >= W || j >= H) { run = 0; continue; } const c = j * W + i; if (z < land[c] || (z < top[c] && !own.has(id[c]))) { if (++run > 1) return true; } else run = 0; }
    return false;
  }
  // s: { x, y, z: middle (z up), r: across, t: top, ids: the buildings it stands in }; from an eye at (x, y, z)
  function hidden(s, x, y, z) {
    const dx = s.x - x, dy = s.y - y, D = Math.hypot(dx, dy), near = D - s.r; if (near < 12 || s.r > RAYS * WIDE / 2) return false;
    own.clear(); for (const i of s.ids) own.add(i); const c = cell(x, y); if (c >= 0 && id[c]) own.add(id[c]);
    const a = Math.atan2(dy, dx), half = Math.asin(Math.min(1, (s.r + 0.5) / D)), n = Math.max(2, Math.ceil(2 * s.r / WIDE)), px = -dy / D * ROOM, py = dx / D * ROOM, t = Math.max(s.t, s.z) + 0.3;
    for (const q of [0, 1, -1]) for (let i = 0; i <= n; i++) if (!stopped(x + px * q, y + py * q, z + UP, a + half * (2 * i / n - 1), t, near - ROOM)) return false;
    return true;
  }
  const spot = (x, y, z, r, t) => { const ids = new Set(); for (let v = -r; v <= r + CELL; v += CELL) for (let u = -r; u <= r + CELL; u += CELL) { const c = cell(x + Math.min(u, r), y + Math.min(v, r)); if (c >= 0 && id[c]) ids.add(id[c]); } return { x, y, z, r, t, ids: [...ids] }; };
  return { hidden, spot, map };
}

// the campus from above, in absolute metres. skip(o): not part of a building
export function topsOf(renderer, scene, skip) {
  return async (x0, y0, w, h) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), out = new Float32Array(w * h), px = new Uint8Array(w * h * 4), cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 900), off = [];
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float vY; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vY = p.y; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying float vY; void main() { float v = clamp((vY + 50.0) / 250.0, 0.0, 0.9999) * 65535.0; gl_FragColor = vec4(floor(v / 256.0) / 255.0, floor(mod(v, 256.0)) / 255.0, 0.0, 1.0); }' });
    cam.position.set(x0 + w / 2, 600, -(y0 + h / 2)); cam.up.set(0, 0, -1); cam.lookAt(x0 + w / 2, 0, -(y0 + h / 2)); cam.updateMatrixWorld();
    scene.traverse((o) => { if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.layers.mask && (!o.isMesh || skip(o))) { off.push([o, o.layers.mask]); o.layers.mask = 0; } });
    const st = [renderer.getRenderTarget(), renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha(), renderer.shadowMap.autoUpdate, renderer.autoClear, scene.overrideMaterial, scene.background, renderer.localClippingEnabled];
    try { renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; scene.overrideMaterial = mat; scene.background = null; renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, cam); }
    finally { for (const [o, m] of off) o.layers.mask = m; renderer.setRenderTarget(st[0]); renderer.setClearColor(st[1], st[2]); [renderer.shadowMap.autoUpdate, renderer.autoClear, scene.overrideMaterial, scene.background] = [st[3], st[4], st[5], st[6]]; }
    try { await renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h, px); } finally { rt.dispose(); mat.dispose(); }
    for (let i = 0; i < out.length; i++) out[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 65535 * 250 - 50; return out;
  };
}

// What can be asked about: single meshes that stay where they are, no larger than a hall
export function standing(scene) {
  const out = [], b = new THREE.Box3(); scene.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || !o.frustumCulled || !o.layers.mask || o.userData.dynamic || o.userData.ranges || o.geometry.part || o.material.uniforms?.mirrorSampler) return; for (let p = o; p; p = p.parent) if (p.isCamera || p.isBone || p.userData.dynamic) return;
    const g = o.geometry; if (!g.boundingBox || g.boundingBox.isEmpty()) return; b.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const r = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2; if (!(r < 58)) return; out.push([o, { x: (b.min.x + b.max.x) / 2, y: -(b.min.z + b.max.z) / 2, z: (b.min.y + b.max.y) / 2, r, t: b.max.y, b: b.min.y }]); }); return out;
}

// Asks for a share of the things every frame, those that were asked longest ago first. out(o): hidden from where the camera is now?
export async function installHide({ renderer, scene, data, TER, things, sun = null }) { // sun: the way the light goes, y up
  const skip = (o) => o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || !o.castShadow || [].concat(o.material).some((m) => m.transparent || m.alphaTest > 0) || /tree|leaf|bark|crowd|stadium-inside/.test(o.name);
  const H = makeHide(await heightMap({ buildings: data.buildings, ground: (x, y) => TER.h(x, y), tops: topsOf(renderer, scene, skip) })), of = new WeakMap(), list = []; let at = 0;
  for (const [o, s] of things) { const m = o.matrixWorld.elements, e = { m, w: [m[0], m[12], m[13], m[14]], s: H.spot(s.x, s.y, s.z, s.r, s.t), q: o.castShadow ? s : null, d: null, x: 1e9, y: 0, z: 0, yes: false, dark: false }; of.set(o, e); list.push(e); }
  // the shadow: from the thing down along the light to 3 m below its foot, under one round lid as high as its top
  const dark = (e, x, y, z) => { const s = e.q; if (!s || !sun || sun.y > -0.05 || Math.hypot(s.x - x, s.y - y) - s.r < 60) return false; if (!e.d) { const k = (s.t - s.b + 3) / -sun.y / 2, u = sun.x * k, v = -sun.z * k; e.d = H.spot(s.x + u, s.y + v, s.z, s.r + Math.hypot(u, v) + 1, s.t); } return H.hidden(e.d, x, y, z); };
  const fits = (e, p) => e.w[1] === e.m[12] && e.w[2] === e.m[13] && e.w[3] === e.m[14] && e.w[0] === e.m[0] && Math.hypot(e.x - p.x, e.y + p.z) < ROOM && p.y - e.z < UP;
  return { H, count: list.length,
    look(p, n = 80) { const x = p.x, y = -p.z, z = p.y; for (let k = Math.min(n, list.length); k--;) { const e = list[at = (at + 1) % list.length]; if (Math.abs(e.x - x) + Math.abs(e.y - y) + Math.abs(e.z - z) < 0.3) continue; e.yes = H.hidden(e.s, x, y, z); e.dark = e.yes && dark(e, x, y, z); e.x = x; e.y = y; e.z = z; } },
    out(o, p) { const e = of.get(o); return !!e && e.yes && fits(e, p); },
    dark(o, p) { const e = of.get(o); return !!e && e.dark && fits(e, p); }, // nor can its shadow be seen
    all(p) { this.look(p, list.length); } };
}
