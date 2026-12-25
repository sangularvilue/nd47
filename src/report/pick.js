// What is under a click? The distance comes from the depth of the picture itself: most triangles are no longer in main memory (src/memory.js),
// and people and trees move on the graphics card, so a ray against the scene's meshes would miss or be wrong.
import * as THREE from 'three';
import { inPoly } from '../geo.js';

// Copies the depth of the last rendered frame into main memory, w × h. Returns distance(px, py) along the view axis, or null without depth.
export function readDepth(renderer, tex, w, h, far) {
  if (!tex) return null;
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), old = renderer.getRenderTarget(), bytes = new Uint8Array(w * h * 4), scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: tex } }, vertexShader: 'out vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'precision highp float; uniform highp sampler2D t; in vec2 v; out vec4 o; void main() { uint b = floatBitsToUint(texture(t, v).r); o = vec4(uvec4(b, b >> 8, b >> 16, b >> 24) & 255u) / 255.0; }' });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
  try { renderer.setRenderTarget(rt); renderer.render(scene, new THREE.Camera()); renderer.readRenderTargetPixels(rt, 0, 0, w, h, bytes); }
  finally { renderer.setRenderTarget(old); rt.dispose(); mat.dispose(); quad.geometry.dispose(); }
  const f = new Float32Array(bytes.buffer), k = Math.log2(far + 1);
  return (x, y) => { x = Math.min(w - 1, Math.max(0, x | 0)); y = Math.min(h - 1, Math.max(0, y | 0)); const d = f[(h - 1 - y) * w + x]; return d > 0 && d < 0.9999 ? 2 ** (d * k) - 1 : Infinity; }; // logarithmic depth, see src/atmosphere.js
}

// u, v: fractions of the picture from its top left corner. → { world, normal, distance } or null for the sky
export function pickPoint(view, u, v) { // view: { w, h, depth, inverse (projection), matrix (camera), position }
  const at = (px, py, d) => { const p = new THREE.Vector3(((px + 0.5) / view.w) * 2 - 1, 1 - ((py + 0.5) / view.h) * 2, 0).applyMatrix4(view.inverse); return p.multiplyScalar(-d / p.z).applyMatrix4(view.matrix); };
  if (!view.depth) return null;
  const px = Math.min(view.w - 1, Math.floor(u * view.w)), py = Math.min(view.h - 1, Math.floor(v * view.h)), d = view.depth(px, py); if (!(d < view.far * 0.6)) return null;
  const P = at(px, py, d), side = (dx, dy) => { // the neighbour whose depth lies closer belongs to the same surface
    const a = view.depth(px + dx, py + dy), b = view.depth(px - dx, py - dy); return Math.abs(a - d) <= Math.abs(b - d) ? at(px + dx, py + dy, a).sub(P) : P.clone().sub(at(px - dx, py - dy, b)); };
  const X = side(2, 0), Y = side(0, -2), n = X.cross(Y).normalize(); if (n.dot(P.clone().sub(view.position)) > 0) n.negate();
  return { world: P, normal: Number.isFinite(n.x) && n.lengthSq() > 0.5 ? n : null, distance: P.distanceTo(view.position) };
}

function toLine(x, y, ring, closed = true) { let b = 1e9; for (let i = 0; i + (closed ? 0 : 1) < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], ex = q[0] - p[0], ey = q[1] - p[1], t = Math.min(1, Math.max(0, ((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey || 1))); b = Math.min(b, Math.hypot(p[0] + ex * t - x, p[1] + ey * t - y)); } return b; }

// The name of the thing at a plan point: from the survey first, because the drawn meshes are merged by material and rarely have names
export function nameThing({ data, people, ground }, x, y, z, up = 1) { // z: height in the world; up: 1 for a level face, 0 for a wall
  const h = z - ground(x, y), near = [];
  if (h < 2.3) { let b = null, bd = 0.55; for (const P of people || []) { const d = Math.hypot(P.x - x, P.y - y); if (d < bd) { bd = d; b = P; } } if (b && h > 0.12) return { kind: 'person', name: 'A person' }; }
  for (const b of data.buildings) { if (b.part && !b.n) continue; const c = b.c || b.o[0], far = Math.sqrt(b.a || 1e4) * 3 + 60; if (Math.abs(c[0] - x) > far || Math.abs(c[1] - y) > far) continue; const inside = inPoly([x, y], b.o, b.hl), d = inside ? 0 : toLine(x, y, b.o); if (d < 1.2 && (h > 0.3 || inside || up < 0.5)) near.push([d, b]); }
  near.sort((p, q) => p[0] - q[0] || !!q[1].n - !!p[1].n);
  if (near.length) { const b = near[0][1]; return { kind: 'building', name: b.n || 'Building ' + b.id }; }
  if (h > 0.4) { let best = -1, bd = 1e9; data.trees.forEach((t, i) => { const d = Math.hypot(t[0] - x, t[1] - y), r = h < 2 ? 0.8 : 1.5 + t[2] * 2.6; if (d < r && d < bd) { bd = d; best = i; } }); if (best >= 0) return { kind: 'tree', name: `Tree at ${data.trees[best][0]}, ${data.trees[best][1]}` }; }
  if (h > 0.35) return { kind: 'object', name: '' };
  const water = data.areas.find((a) => (a.t === 'water' || a.t === 'fountain') && inPoly([x, y], a.o, a.hl)); if (water) return { kind: 'water', name: water.n || 'Water' };
  let road = null, rd = 1; for (const r of data.roads) { const d = toLine(x, y, r.p, false) / ((r.w || 2) / 2 + 0.3); if (d < rd) { rd = d; road = r; } }
  if (road) return { kind: road.f ? 'walk' : 'road', name: road.n || (road.f ? 'Walk' : 'Road') };
  const area = data.areas.filter((a) => inPoly([x, y], a.o, a.hl)).sort((a, b) => !!b.n - !!a.n)[0]; return { kind: 'ground', name: area?.n || (area ? 'Ground, ' + area.t : 'Ground') };
}
// A hint for whoever fixes it: the smallest drawn thing whose bounds hold the point
export function meshAt(scene, P) {
  const s = new THREE.Sphere(), m = new THREE.Matrix4(), box = new THREE.Box3(), pad = 0.05; let best = null, size = 1e9;
  scene.traverseVisible((o) => {
    if (!o.isMesh || o.isBatchedMesh || !o.geometry?.boundingSphere) return; const g = o.geometry;
    if (o.isInstancedMesh) { if (o.count > 20000) return; for (let i = 0; i < o.count; i++) { m.fromArray(o.instanceMatrix.array, i * 16).premultiply(o.matrixWorld); s.copy(g.boundingSphere).applyMatrix4(m); if (s.radius < size && s.center.distanceTo(P) < s.radius + pad) { size = s.radius; best = o; } } return; }
    if (!g.boundingBox) return; box.copy(g.boundingBox).applyMatrix4(o.matrixWorld).expandByScalar(pad); if (!box.containsPoint(P)) return; const r = box.getSize(s.center).length() / 2; if (r < size) { size = r; best = o; }
  });
  if (!best) return ''; const path = [], mat = [].concat(best.material)[0]; for (let o = best; o && o !== scene; o = o.parent) if (o.name) path.unshift(o.name);
  return [path.join('/'), mat?.name || mat?.userData?.key || ''].filter(Boolean).join(' : ').slice(0, 160);
}
