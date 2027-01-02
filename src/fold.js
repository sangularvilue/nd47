// Fewer shader programs: each one costs a phone's browser memory and compile time several times over (source, translation, pipeline states).
// Materials whose shaders differ only in things that do not change the picture are brought to the same settings just before everything is compiled.
import * as THREE from 'three';
import { SOURCE, LIFT } from './materials.js';

const COLOR = 14; // the vertex attribute slot of `color` in every program; what a geometry without colours reads there is set to white once, below
export function foldContext(renderer) {
  const gl = renderer.getContext(), link = gl.linkProgram.bind(gl); gl.linkProgram = (p) => { gl.bindAttribLocation(p, COLOR, 'color'); link(p); }; gl.vertexAttrib4f(COLOR, 1, 1, 1, 1);
}
const own = (m) => { try { return (SOURCE.get(m)?.text()[0].match(/\battribute\s+\w+\s+[^;]+/g) || []).join().split(',').filter(Boolean).length; } catch (e) { return 99; } }; // attributes the patches add; sixteen is all there is
const dot = (srgb, ...c) => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

export function foldScene(scene, lite = true) { // lite false: a computer keeps the cheaper depth per corner where it is good enough
  const users = new Map(), out = { single: 0, solid: 0, colour: 0, maps: 0, numbers: 0, bare: 0, depth: 0 };
  scene.traverse((o) => { if (o.material && (o.isMesh || o.isPoints || o.isLine)) for (const m of [].concat(o.material)) { const l = users.get(m); if (l) l.push(o); else users.set(m, [o]); } });
  const white = dot(true, 255, 255, 255, 255), one = dot(false, 255, 255, 255, 255), flat = dot(false, 128, 128, 255, 255);
  // colours nobody asks for: off the geometry, which also saves the memory
  const wanted = new Map(); for (const [m, list] of users) for (const o of list) if (o.geometry.attributes.color) wanted.set(o.geometry, wanted.get(o.geometry) || !!m.vertexColors || !m.isMeshStandardMaterial || !!o.isBatchedMesh || own(m) > 0);
  for (const [g, w] of wanted) if (!w && !g.isInstancedBufferGeometry && !g.part) { g.deleteAttribute('color'); out.bare++; }
  for (const [m, list] of users) {
    if (m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass) { m.forceSinglePass = true; out.single++; }   // three draws these twice, back then front, with a program for each
    if (!m.isMeshStandardMaterial || !m.userData.installed) continue; const plain = !m.isMeshPhysicalMaterial && SOURCE.get(m)?.plain;
    if (!m.transparent && m.blending === THREE.NormalBlending && !m.alphaToCoverage) { m.blending = THREE.NoBlending; out.solid++; } // the same for the graphics card, without a define of its own
    if (!m.vertexColors && own(m) < 5 && !list.some((o) => o.geometry.attributes.color)) { m.vertexColors = true; out.colour++; }
    if (plain) { m.map ||= white; m.normalMap ||= flat; m.roughnessMap ||= one; m.emissiveMap ||= white; out.maps++; }
    m.needsUpdate = true;
  }
  out.numbers = numbers([...users.keys()].filter((m) => SOURCE.has(m)));
  // depth per corner or per pixel (src/earlyz.js): one shader in both forms only costs; per pixel is right for all
  const kin = new Map(); if (lite) for (const [m, list] of users) if (m.isMeshStandardMaterial && m.userData.installed) { const k = [m.customProgramCacheKey(), m.side, m.transparent, m.vertexColors, !!m.map, !!m.normalMap, !!m.roughnessMap, !!m.emissiveMap, m.alphaTest > 0, m.type, list[0].isInstancedMesh].join(), l = kin.get(k); if (l) l.push(m); else kin.set(k, [m]); }
  for (const l of kin.values()) { const v = l.filter((m) => m.defines?.VERTEX_DEPTH !== undefined); if (!v.length || v.length === l.length) continue; for (const m of v) { const { VERTEX_DEPTH, ...rest } = m.defines; m.defines = rest; m.needsUpdate = true; } out.depth++; }
  return out;
}

// Shader texts that are the same but for the numbers written into them: the numbers that differ become uniforms, and the text is one.
const NUM = /(?<![\w.])(?:\d+\.\d*|\.\d+)(?:e-?\d+)?(?![\w.])/g;
let id = 0; // never the same name twice: what comes later (src/late.js) is folded on its own, and three.js takes two materials with one name for one shader
function numbers(mats) {
  const groups = new Map(); let folded = 0;
  for (const m of mats) { let t; try { t = SOURCE.get(m).text(); } catch (e) { continue; } const all = t.join('\u0000'), n = all.match(NUM) || [], k = all.replace(NUM, '#'), g = groups.get(k); if (g) g.push([m, all, n]); else groups.set(k, [[m, all, n]]); }
  for (const g of groups.values()) {
    const texts = new Set(g.map((q) => q[1])); if (texts.size < 2) continue;
    const at = g[0][2].map((v, i) => i).filter((i) => g.some((q) => q[2][i] !== g[0][2][i])); if (at.length > 40) continue;
    const where = new Set(at), name = 'num' + id++; let ok = true; { let i = 0; for (const line of g[0][1].split('\n')) { const n = (line.match(NUM) || []).length; let hit = false; for (let k = 0; k < n; k++) if (where.has(i++)) hit = true; if (hit && /\bconst\b(?!\s+in\b)/.test(line) && !simple(line)) ok = false; } } if (!ok) continue;
    for (const [m, , n] of g) LIFT.set(m, { name, put: lift(at, at.map((i) => +n[i]), n) });
    folded += texts.size - 1;
  }
  return folded;
}
const simple = (line) => { const q = /^\s*const \w+ (\w+) = ([^;]*);\s*$/.exec(line); if (!q) return null; let d = 0; for (const c of q[2]) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) return null; } return q; };
const lift = (at, values, expect) => (sh) => {
  let i = 0; const where = new Map(at.map((k, j) => [k, j])), head = `uniform highp float uNum[${at.length}];\n`;
  const go = (t) => t.split('\n').map((line) => { let hit = false; const l = line.replace(NUM, (v) => { const j = where.get(i++); if (j === undefined) return v; if (v !== expect[i - 1]) console.error('fold: the shader text has changed', v, expect[i - 1]); hit = true; return `uNum[${j}]`; }); const q = hit && /\bconst\b(?!\s+in\b)/.test(l) ? simple(l) : null; return q ? `#define ${q[1]} (${q[2]})` : l; }).join('\n');
  sh.vertexShader = head + go(sh.vertexShader); sh.fragmentShader = head + go(sh.fragmentShader); sh.uniforms.uNum = { value: values };
};
