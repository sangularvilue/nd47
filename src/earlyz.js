// The logarithmic depth buffer writes gl_FragDepth, and a shader that writes depth cannot be skipped by the GPU's early depth test: every
// hidden leaf, blade and brick is fully shaded and then thrown away. Two cases do not need the write:
//  - shadow maps are orthographic, where the logarithmic path writes the depth the pixel already has
//  - a triangle that is small for its distance: logarithmic depth set per vertex is then as good as per pixel
// Import this before any material is compiled. earlyZ(material) switches one material; earlyZScene() finds the ones that qualify.
import * as THREE from 'three';
import { gone } from './memory.js';

const C = THREE.ShaderChunk;
if (!/VERTEX_DEPTH/.test(C.logdepthbuf_fragment)) {
  C.logdepthbuf_fragment = '#if !defined( DEPTH_PACKING ) && !defined( VERTEX_DEPTH )\n' + C.logdepthbuf_fragment + '\n#endif';
  C.logdepthbuf_pars_vertex += '\n#if defined( USE_LOGDEPTHBUF ) && defined( VERTEX_DEPTH )\n\tuniform float logDepthBufFC;\n#endif';
  C.logdepthbuf_vertex += '\n#if defined( USE_LOGDEPTHBUF ) && defined( VERTEX_DEPTH )\n\tif ( isPerspectiveMatrix( projectionMatrix ) ) gl_Position.z = ( log2( max( 1e-6, gl_Position.w + 1.0 ) ) * logDepthBufFC - 1.0 ) * gl_Position.w;\n#endif';
}

export function earlyZ(m) { if (m.defines?.VERTEX_DEPTH !== undefined) return m; m.defines = { ...(m.defines || {}), VERTEX_DEPTH: '' }; m.needsUpdate = true; return m; }

// Longest triangle edge of a geometry, from an even sample of its triangles
const edges = new WeakMap();
export function longestEdge(g) {
  let d = edges.get(g); if (d !== undefined) return d; d = 0; const p = g.attributes.position, ix = g.index; if (!p) return Infinity; if (gone.has(p) || gone.has(ix)) return edges.get(p) ?? Infinity; /* another geometry with the same corners was measured before they went */
  const n = (ix ? ix.count : p.count) / 3 | 0, step = Math.max(1, Math.floor(n / 2500)), at = (i) => (ix ? ix.getX(i) : i);
  for (let t = 0; t < n; t += step) for (let k = 0; k < 3; k++) { const a = at(t * 3 + k), b = at(t * 3 + (k + 1) % 3); d = Math.max(d, (p.getX(a) - p.getX(b)) ** 2 + (p.getY(a) - p.getY(b)) ** 2 + (p.getZ(a) - p.getZ(b)) ** 2); }
  d = Math.sqrt(d); edges.set(g, d); edges.set(p, Math.max(d, edges.get(p) || 0)); return d;
}

// Materials used only on finely divided things. `cards` are camera-facing (one depth across the card), so their size does not matter.
const CARDS = /impost|imposter/i, NEVER = /ground|facade|water/i;
export function earlyZScene(scene, maxEdge = 0.45) {
  const worst = new Map(), out = [];
  scene.traverse((o) => {
    if (!o.isMesh) return; for (const m of [].concat(o.material)) {
      if (!m.isMeshStandardMaterial) continue; const key = m.userData.key || ''; if (NEVER.test(key)) { worst.set(m, Infinity); continue; } if (CARDS.test(key)) { if (!worst.has(m)) worst.set(m, 0); continue; }
      let s = o.matrixWorld.getMaxScaleOnAxis(); if (o.isInstancedMesh) { const e = o.instanceMatrix.array; let q = 1; for (let i = 0, c = Math.min(o.count, 200) * 16; i < c; i += 16) q = Math.max(q, e[i] ** 2 + e[i + 1] ** 2 + e[i + 2] ** 2, e[i + 4] ** 2 + e[i + 5] ** 2 + e[i + 6] ** 2); s *= Math.sqrt(q); }
      worst.set(m, Math.max(worst.get(m) || 0, longestEdge(o.geometry) * s));
    }
  });
  for (const [m, d] of worst) if (d <= maxEdge) { earlyZ(m); out.push([m.userData.key || m.name || '', d]); }
  return out;
}
