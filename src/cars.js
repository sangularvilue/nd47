// Parked cars: eight generic, badge-free models (CC BY, see README), one instanced draw per model and detail level. The shader paints them:
// clearcoat over metallic flake, dusty sills, tinted glass you can see seats and daylight through, blank plates.
import * as THREE from 'three';
import { TER } from './terrain.js';
import { patch } from './materials.js';

const DIR = 'assets/cars/';
// [colour, weight, flake]: what stands in a Midwestern car park
const PAINT = [['#e4e5e3', 23, 0.05], ['#0b0c0e', 19, 0.25], ['#4a4e53', 17, 0.5], ['#a3a7aa', 14, 0.65], ['#14223f', 8, 0.35], ['#5e0f12', 8, 0.3], ['#234669', 4, 0.45], ['#7e7663', 3, 0.5], ['#1f3527', 2, 0.35], ['#7c3410', 1, 0.4], ['#c8c2b2', 1, 0.3]];
const KINDS = [['suv', 27], ['sedan', 20], ['pickup', 15], ['minivan', 11], ['hatchback', 9], ['wagon', 7], ['compact', 5], ['coupe', 4]];
const pick = (r, list) => { let v = r * list.reduce((s, q) => s + q[1], 0); for (const q of list) if ((v -= q[1]) <= 0) return q; return list[0]; };

async function load(name, lite) {
  const b = await (await fetch(`${DIR}${name}.bin`)).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), T = { Int16Array, Int8Array, Uint16Array }, [P, N, U, ...lods] = H.parts.map(([t, o, l]) => new T[t](b, 4 + n + o, l));
  const map = await new THREE.TextureLoader().loadAsync(`${DIR}${name}${lite ? '_s' : ''}.webp`); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const pos = new Float32Array(P.length); for (let i = 0; i < P.length; i++) pos[i] = P[i] / 10000; const kind = new Uint8Array(N.length / 4); for (let i = 0; i < kind.length; i++) kind[i] = Math.round(N[i * 4 + 3] / 40);
  return { name, map, cabin: H.cabin, size: H.size, lods, attrs: { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(N, 4, true), uv: new THREE.BufferAttribute(U, 2, true), aKind: new THREE.BufferAttribute(kind, 1) } };
}
export const loadCars = (lite) => Promise.all(KINDS.map(([k]) => load(k, lite).catch((e) => { console.warn('car failed', k, e); return null; })));

function paint(mat, car, coat) {
  return patch(mat, 'car' + (coat ? 1 : 0), (sh) => {
    sh.uniforms.uCab0 = { value: new THREE.Vector3(...car.cabin.slice(0, 3)) }; sh.uniforms.uCab1 = { value: new THREE.Vector3(...car.cabin.slice(3)) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; attribute vec4 aLook; varying float vKind; varying vec4 vLook; varying vec3 vCarP, vCarV;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vKind = aKind; vLook = aLook; vCarP = position; { mat4 im = modelMatrix * instanceMatrix; vec3 d = (im * vec4(position, 1.0)).xyz - cameraPosition; vCarV = d * mat3(im); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uCab0, uCab1; varying float vKind; varying vec4 vLook; varying vec3 vCarP, vCarV; float crPaint, crGlass, crDirt, crMetal, crLamp;
      float crH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float crN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(crH(i), crH(i + vec2(1, 0)), f.x), mix(crH(i + vec2(0, 1)), crH(i + 1.0), f.x), f.y); }
      // look through the cabin: seats and headrests against the daylight in the windows opposite
      vec3 crCabin(vec3 p, vec3 d) {
        vec3 a = uCab0 + vec3(0.10, 0.02, 0.05), b = uCab1 - vec3(0.10, 0.05, 0.05), t3 = (mix(a, b, step(0.0, d)) - p) / (sign(d) * max(abs(d), vec3(1e-4))); float t = max(0.0, min(t3.x, t3.z)); vec3 q = p + d * t;
        vec3 c = q.y > a.y && q.y < b.y ? mix(vec3(0.05, 0.05, 0.045), vec3(0.17, 0.20, 0.235), smoothstep(a.y, b.y, q.y)) * smoothstep(a.y, a.y + 0.05, q.y) * smoothstep(b.y, b.y - 0.05, q.y) + 0.008 : vec3(0.008);
        float mid = (a.z + b.z) * 0.5;
        for (int i = 0; i < 2; i++) { float z = mid + (i == 0 ? 0.28 : -0.62), s = (z - p.z) / d.z; if (s > 0.0 && s < t) { vec3 r = p + d * s; float x = abs(r.x); vec2 e = max(abs(vec2(x - 0.37, r.y - a.y + 0.12)) - vec2(0.14, 0.12), 0.0), k = max(abs(vec2(x - 0.37, r.y - a.y - 0.16)) - vec2(0.06, 0.02), 0.0); float cv = max(1.0 - smoothstep(0.075, 0.1, length(e)), 1.0 - smoothstep(0.055, 0.075, length(k))); c = mix(c, vec3(0.016, 0.015, 0.014) * (1.0 + 1.5 * smoothstep(a.y, b.y, r.y)), cv); } }
        return c; }`)
      .replace('#include <map_fragment>', `
        vec4 tx = texture2D(map, vMapUv); float al = tx.a; crGlass = vKind > 0.5 && vKind < 1.5 ? 1.0 : 0.0; float plate = step(1.5, vKind); crPaint = (1.0 - crGlass) * (1.0 - plate) * smoothstep(0.80, 0.95, al); crMetal = (1.0 - crGlass) * (1.0 - plate) * (1.0 - smoothstep(0.5, 0.68, al)) * smoothstep(0.3, 0.45, al); crLamp = (1.0 - crGlass) * (1.0 - plate) * (1.0 - smoothstep(0.3, 0.42, al));
        vec2 dp = vec2(vCarP.z * 2.3 + vLook.a * 91.0, vCarP.y * 2.6 + vCarP.x * 1.7); float splash = 1.0 - smoothstep(0.06, 0.62, vCarP.y - crN(dp) * 0.2);
        crDirt = clamp(splash * 0.5 + crN(dp * 5.0) * 0.06 + 0.02, 0.0, 1.0) * vLook.a * (1.0 - plate) * (1.0 - crLamp * 0.6);
        vec3 cc = mix(tx.rgb * mix(1.0, 1.5, crMetal), vLook.rgb * vLook.rgb * tx.r * 1.17, crPaint);
        if (crGlass > 0.5) cc = vec3(0.012);
        if (plate > 0.5) { vec2 u = vMapUv; float e = min(min(u.x, 1.0 - u.x) * 2.0, min(u.y, 1.0 - u.y)); cc = mix(vec3(0.05, 0.10, 0.30), vec3(0.40, 0.44, 0.48), smoothstep(0.03, 0.05, e)); }
        diffuseColor.rgb = mix(cc, vec3(0.17, 0.155, 0.13), crDirt * 0.6 * (1.0 - crGlass * 0.6));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.72, 0.34, crPaint); roughnessFactor = mix(roughnessFactor, 0.24, crMetal); roughnessFactor = mix(roughnessFactor, 0.12, crLamp); roughnessFactor = mix(roughnessFactor, 0.03, crGlass); roughnessFactor = mix(roughnessFactor, 0.85, crDirt * 0.7);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = crPaint * vFlakeK() * (1.0 - crDirt) + crMetal * 0.9 * (1.0 - crDirt);')
      .replace('void main() {', 'float vFlakeK() { float m = max(vLook.r, max(vLook.g, vLook.b)); return m > 0.9 ? 0.04 : 0.38; }\nvoid main() {')
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (crGlass > 0.5) totalEmissiveRadiance += crCabin(vCarP, normalize(vCarV)) * 0.9 * (1.0 - crDirt * 0.6);');
    if (coat) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat = max(crPaint, crLamp) * (1.0 - crDirt * 0.8); material.clearcoatRoughness = 0.04 + crDirt * 0.4;');
  });
}

// cars: [x, y, heading, r0, r1] with two random numbers for colour and shape
export function buildCars(cars, scene, models, { lod = [24, 80], cap = 60, shadowFar = true, coat = true } = {}) {
  const M = new Map(models.filter(Boolean).map((m) => [m.name, m])); if (!M.size) return { count: 0, update() {}, sizes: {} };
  const kinds = KINDS.filter((k) => M.has(k[0])), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  const all = cars.map(([x, y, h, r0, r1], i) => {
    const g = TER.h(x, y); n.set(TER.h(x - 1, y) - TER.h(x + 1, y), 2, TER.h(x, y + 1) - TER.h(x, y - 1)).normalize(); // sit on the slope
    q.setFromUnitVectors(up, n).multiply(qs.setFromAxisAngle(up, h + Math.PI / 2)); const m = new THREE.Matrix4().compose(p.set(x, g + 0.045, -y), q, one), col = pick(r0, PAINT); c.set(col[0]);
    const f = 0.9 + ((i * 7919) % 97) / 97 * 0.2, dirt = ((i * 104729) % 101) / 101; return { x, y, k: pick(r1, kinds)[0], m, look: [c.r * f, c.g * f, c.b * f].map((v) => Math.min(255, Math.round(Math.sqrt(v) * 255))).concat(Math.round((0.10 + dirt * dirt * dirt * 0.9) * 255)) };
  });
  const sets = {};
  for (const [name, car] of M) {
    const list = all.filter((a) => a.k === name), near = coat ? paint(new THREE.MeshPhysicalMaterial({ map: car.map, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.35 }), car, true) : null, far = paint(new THREE.MeshStandardMaterial({ map: car.map, envMapIntensity: 1.35 }), car, false);
    sets[name] = { list, L: car.lods.map((ix, l) => { const g = new THREE.InstancedBufferGeometry(); for (const k in car.attrs) g.setAttribute(k, car.attrs[k]); g.setIndex(new THREE.BufferAttribute(ix, 1)); const size = Math.max(1, l === 0 ? Math.min(cap, list.length) : list.length), look = new THREE.InstancedBufferAttribute(new Uint8Array(size * 4), 4, true); g.setAttribute('aLook', look);
      const m = new THREE.InstancedMesh(g, l === 0 && near ? near : far, size); m.castShadow = l < 2 || shadowFar; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); return { m, look, size, n: 0 }; }) };
  }
  // the ground under a car never sees the sky
  const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 v; void main() { v = uv * 2.0 - 1.0; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec2 v; void main() {\n#include <logdepthbuf_fragment>\n vec2 e = smoothstep(vec2(1.0), vec2(0.62, 0.8), abs(v)); gl_FragColor = vec4(0.0, 0.0, 0.0, e.x * e.y * 0.78); }' }), Math.min(500, Math.max(1, all.length))); sh.frustumCulled = false; sh.renderOrder = 2; scene.add(sh);
  const last = new THREE.Vector3(1e9, 0, 0), m4 = new THREE.Matrix4(), big = {}; for (const [k, car] of M) big[k] = new THREE.Matrix4().makeTranslation(0, 0.012, (car.size[3] * 2 + car.size[2]) / 2).multiply(new THREE.Matrix4().makeScale(car.size[0] * 1.06, 1, car.size[2] * 1.02));
  return { count: all.length, sizes: Object.fromEntries([...M].map(([k, v]) => [k, v.size])), all, update(cam) {
    if (last.distanceToSquared(cam) < 6) return; last.copy(cam); let bn = 0;
    for (const k in sets) { const { list, L } = sets[k]; for (const b of L) b.n = 0;
      for (const a of list) { const d = Math.hypot(a.x - cam.x, a.y + cam.z); let l = d < lod[0] ? 0 : d < lod[1] ? 1 : 2; if (l === 0 && L[0].n >= L[0].size) l = 1; const b = L[l]; a.m.toArray(b.m.instanceMatrix.array, b.n * 16); b.look.array.set(a.look, b.n * 4); b.n++; if (d < 110 && bn < sh.instanceMatrix.count) sh.setMatrixAt(bn++, m4.multiplyMatrices(a.m, big[k])); }
      for (const b of L) { b.m.count = b.n; b.m.visible = b.n > 0; b.m.instanceMatrix.needsUpdate = b.look.needsUpdate = true; } }
    sh.count = bn; sh.instanceMatrix.needsUpdate = true;
  } };
}
