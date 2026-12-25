// Parked cars. SUV, pickup and sedan are our own (src/cars_near.js, tools/cars); the other generic, badge-free models are CC BY (see README), one instanced draw per model and detail level. The shader paints them:
// clearcoat over metallic flake, dusty sills, dark glass that mirrors sky and trees by angle over a visible cabin, plates with made-up numbers.
import * as THREE from 'three';
import { TER } from './terrain.js';
import { patch } from './materials.js';
import { loadNear, openGate, carLevels } from './cars_near.js';

const FRESH = new Set(['suv', 'pickup', 'sedan']), DIR = new URL('../assets/cars/', import.meta.url).href;
// [colour, weight, flake]: what stands in a Midwestern car park
const PAINT = [['#e9eae8', 26, 0.05], ['#b4b8bb', 17, 0.65], ['#6a6f75', 17, 0.5], ['#0b0c0e', 13, 0.25], ['#2a4a70', 7, 0.45], ['#1b2f59', 5, 0.35], ['#7f1619', 6, 0.3], ['#6a1417', 3, 0.3], ['#8f8672', 2, 0.5], ['#2a3f33', 2, 0.35], ['#c9c3b3', 1, 0.3], ['#a04a1a', 0.5, 0.4]];
const KINDS = [['suv', 34], ['sedan', 20], ['pickup', 15], ['minivan', 11], ['hatchback', 9], ['compact', 5], ['coupe', 4]];
const pick = (r, list) => { let v = r * list.reduce((s, q) => s + q[1], 0); for (const q of list) if ((v -= q[1]) <= 0) return q; return list[0]; };

async function load(name, lite) {
  const b = await (await fetch(`${DIR}${name}.bin`)).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), T = { Int16Array, Int8Array, Uint16Array }, [P, N, U, ...lods] = H.parts.map(([t, o, l]) => new T[t](b, 4 + n + o, l));
  const map = await new THREE.TextureLoader().loadAsync(`${DIR}${name}${lite ? '_s' : ''}.webp`); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const pos = new Float32Array(P.length); for (let i = 0; i < P.length; i++) pos[i] = P[i] / 10000; const kind = new Uint8Array(N.length / 4); for (let i = 0; i < kind.length; i++) kind[i] = Math.round(N[i * 4 + 3] / 40);
  return { name, map, cabin: H.cabin, size: H.size, lods, attrs: { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(N, 4, true), uv: new THREE.BufferAttribute(U, 2, true), aKind: new THREE.BufferAttribute(kind, 1) } };
}
export const loadCars = (lite) => Promise.all(KINDS.map(([k]) => (FRESH.has(k) ? loadNear(k, lite) : load(k, lite)).catch((e) => { console.warn('car failed', k, e); return null; })));

function paint(mat, car, coat) {
  return patch(mat, 'car' + (coat ? 1 : 0), (sh) => {
    sh.uniforms.uCab0 = { value: new THREE.Vector3(...car.cabin.slice(0, 3)) }; sh.uniforms.uCab1 = { value: new THREE.Vector3(...car.cabin.slice(3)) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; attribute vec4 aLook; varying float vKind; varying vec4 vLook; varying vec3 vCarP, vCarV; flat varying float vSeed;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vKind = aKind; vLook = aLook; vCarP = position; { mat4 im = modelMatrix * instanceMatrix; vec3 d = (im * vec4(position, 1.0)).xyz - cameraPosition; vCarV = d * mat3(im); vSeed = floor(fract(im[3].x * 0.3717 + im[3].z * 0.1731) * 4096.0); if (aKind > 2.5 && mod(vSeed, 5.0) > 1.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uCab0, uCab1; varying float vKind; varying vec4 vLook; varying vec3 vCarP, vCarV; flat varying float vSeed; const int CR_G[16] = int[16](31599, 11415, 29671, 29647, 23497, 31183, 31215, 29257, 31727, 31695, 11245, 23469, 23533, 29842, 23213, 31204); float crPaint, crGlass, crDirt, crMetal, crLamp;
      float crH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float crN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(crH(i), crH(i + vec2(1, 0)), f.x), mix(crH(i + vec2(0, 1)), crH(i + 1.0), f.x), f.y); }
      // three figures and three letters, invented per car
      vec3 crPlate(vec2 u) {
        float e = min(min(u.x, 1.0 - u.x) * 2.0, min(u.y, 1.0 - u.y)); vec3 ink = vec3(0.02, 0.03, 0.07), bg = mix(vec3(0.42, 0.45, 0.47), vec3(0.45, 0.42, 0.33), step(0.6, crH(vec2(vSeed, 2.0))));
        bg = mix(bg, mix(vec3(0.06, 0.12, 0.26), vec3(0.10, 0.2, 0.12), step(0.5, crH(vec2(vSeed, 5.0)))), step(0.86, u.y)); vec2 q = vec2((u.x - 0.09) / 0.82 * 6.0, (u.y - 0.2) / 0.54); float w = fwidth(q.x) * 4.0;
        if (q.x > 0.0 && q.x < 6.0 && q.y > 0.0 && q.y < 1.0) { float i = floor(q.x); vec2 g = vec2((q.x - i) * 4.2 - 0.6, (1.0 - q.y) * 5.0); int c = i < 3.0 ? int(crH(vec2(vSeed, i + 11.0)) * 9.99) : 10 + int(crH(vec2(vSeed, i + 11.0)) * 5.99); float on = 0.0; if (g.x >= 0.0 && g.x < 3.0) on = float((CR_G[c] >> (14 - int(g.y) * 3 - int(g.x))) & 1); bg = mix(bg, ink, mix(on, 0.4, smoothstep(0.5, 1.6, w)) * 0.92); }
        return mix(vec3(0.10, 0.11, 0.12), bg, smoothstep(0.03, 0.05, e)); }
      // look through the cabin: seats and headrests against the daylight in the windows opposite
      vec3 crCabin(vec3 p, vec3 d) {
        vec3 a = uCab0 + vec3(0.10, 0.02, 0.05), b = uCab1 - vec3(0.10, 0.05, 0.05), t3 = (mix(a, b, step(0.0, d)) - p) / (sign(d) * max(abs(d), vec3(1e-4))); float t = max(0.0, min(t3.x, t3.z)); vec3 q = p + d * t;
        vec3 c = q.y > a.y && q.y < b.y ? mix(vec3(0.010, 0.011, 0.009), vec3(0.030, 0.037, 0.044), smoothstep(a.y, b.y, q.y)) * smoothstep(a.y, a.y + 0.05, q.y) * smoothstep(b.y, b.y - 0.05, q.y) + 0.003 : vec3(0.003);
        float mid = (a.z + b.z) * 0.5;
        for (int i = 0; i < 2; i++) { float z = mid + (i == 0 ? 0.28 : -0.62), s = (z - p.z) / d.z; if (s > 0.0 && s < t) { vec3 r = p + d * s; float x = abs(r.x); vec2 e = max(abs(vec2(x - 0.37, r.y - a.y + 0.12)) - vec2(0.14, 0.12), 0.0), k = max(abs(vec2(x - 0.37, r.y - a.y - 0.16)) - vec2(0.06, 0.02), 0.0); float cv = max(1.0 - smoothstep(0.075, 0.1, length(e)), 1.0 - smoothstep(0.055, 0.075, length(k))); c = mix(c, vec3(0.0055, 0.005, 0.0045) * (1.0 + 1.6 * smoothstep(a.y, b.y, r.y)), cv); } }
        return c; }`)
      .replace('#include <map_fragment>', `
        vec4 tx = texture2D(map, vMapUv); float al = tx.a; crGlass = vKind > 0.5 && vKind < 1.5 ? 1.0 : 0.0; float plate = step(1.5, vKind); crPaint = (1.0 - crGlass) * (1.0 - plate) * smoothstep(0.80, 0.95, al); crMetal = (1.0 - crGlass) * (1.0 - plate) * (1.0 - smoothstep(0.5, 0.68, al)) * smoothstep(0.3, 0.45, al); crLamp = (1.0 - crGlass) * (1.0 - plate) * (1.0 - smoothstep(0.3, 0.42, al));
        float brake = step(0.96, vLook.a), soil = brake > 0.5 ? 0.25 : vLook.a; vec2 dp = vec2(vCarP.z * 2.3 + soil * 91.0, vCarP.y * 2.6 + vCarP.x * 1.7); float splash = 1.0 - smoothstep(0.06, 0.62, vCarP.y - crN(dp) * 0.2);
        crDirt = clamp(splash * 0.5 + crN(dp * 5.0) * 0.06 + 0.02, 0.0, 1.0) * soil * (1.0 - plate) * (1.0 - crLamp * 0.6);
        float shade = 1.05 * tx.r / (tx.r + 0.05); // the scans carry shading of their own, 0.1 on a flank: keep the gaps and creases, leave the light to the sun and sky
        vec3 cc = mix(tx.rgb * mix(1.0, 1.5, crMetal), vLook.rgb * vLook.rgb * shade * 0.92, crPaint);
        if (crGlass > 0.5) cc = vec3(0.012);
        if (plate > 0.5) cc = crPlate(vMapUv);
        diffuseColor.rgb = mix(cc, vec3(0.17, 0.155, 0.13), crDirt * 0.6 * (1.0 - crGlass * 0.6));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.72, 0.5, crPaint); roughnessFactor = mix(roughnessFactor, 0.24, crMetal); roughnessFactor = mix(roughnessFactor, 0.12, crLamp); roughnessFactor = mix(roughnessFactor, 0.03, crGlass); roughnessFactor = mix(roughnessFactor, 0.85, crDirt * 0.7); roughnessFactor = max(roughnessFactor, 0.26 * smoothstep(18.0, 70.0, length(vCarV))); /* far off, a pane covers many pixels of curved glass: a spread glint, not a lamp */')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = crPaint * vFlakeK() * (1.0 - crDirt) + crMetal * 0.9 * (1.0 - crDirt);')
      .replace('void main() {', 'float vFlakeK() { float m = max(vLook.r, max(vLook.g, vLook.b)); return m > 0.9 ? 0.0 : 0.2; }\nvoid main() {')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
        { vec3 r = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix); float az = atan(r.z, r.x), line = 0.09 + 0.13 * crN(vec2(az * 7.0, 3.0)) + 0.05 * crN(vec2(az * 31.0, 9.0)), soft = 0.015 + roughnessFactor * 0.3; // the sky map has no trees in it: put a treeline round the horizon
          vec3 leaf = mix(vec3(0.24, 0.17, 0.07), vec3(0.11, 0.13, 0.05), crN(vec2(az * 13.0, r.y * 22.0))); float k = 1.0 - smoothstep(line - soft, line + soft, r.y); radiance *= mix(vec3(1.0), leaf, k);
          #ifdef USE_CLEARCOAT
          clearcoatRadiance *= mix(vec3(1.0), leaf, 1.0 - smoothstep(line - 0.015, line + 0.015, r.y));
          #endif
        }
        #endif`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (crLamp > 0.1 && vLook.a > 0.96 && vCarP.z < -0.6) totalEmissiveRadiance += vec3(3.2, 0.07, 0.03) * crLamp * smoothstep(0.03, 0.12, tx.r - tx.b * 0.8); // braking: a full alpha is the signal\n if (crGlass > 0.5) totalEmissiveRadiance += crCabin(vCarP, normalize(vCarV)) * 0.9 * (1.0 - crDirt * 0.6);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = mix(material.specularColor, vec3(0.075), crGlass);');
    if (coat) sh.fragmentShader = sh.fragmentShader.replace('material.specularColor = mix(', 'material.clearcoat = max(crPaint * 0.6, crLamp) * (1.0 - crDirt * 0.8); material.clearcoatRoughness = 0.05 + crDirt * 0.4;\n material.specularColor = mix(');
  });
}

// cars: [x, y, heading, r0, r1] with two random numbers for colour and shape; a kind and a colour of PAINT may follow
export function buildCars(cars, scene, models, { lod = [24, 80], beyond = 500, cap = 60, shadowFar = true, coat = true } = {}) {
  if (cars.some((c) => /Open$/.test(c[5]))) models = models.flatMap((m) => (m?.H?.open ? [m, openGate(m)] : [m]));
  const M = new Map(models.filter(Boolean).map((m) => [m.name, m])); if (!M.size) return { count: 0, update() {}, sizes: {} };
  const kinds = KINDS.filter((k) => M.has(k[0])), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  const near = new Map(), jump = (r, k) => (r + k * 0.6180339) % 1; // no twins in neighbouring bays: neither the same model nor the same colour
  const choose = (x, y, r0, r1, kind, tone) => {
    const gx = Math.round(x / 7), gy = Math.round(y / 7), by = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of near.get((gx + a) + ',' + (gy + b)) || []) if (Math.hypot(o.x - x, o.y - y) < 6.6) by.push(o);
    let k, col; for (let t = 0; t < 14; t++) { k = pick(jump(r1, t), kinds)[0]; if (!by.some((o) => o.k === k)) break; } for (let t = 0; t < 14; t++) { col = pick(jump(r0, t), PAINT); if (!by.some((o) => o.col === col && Math.hypot(o.x - x, o.y - y) < 3.4)) break; }
    if (M.has(kind)) k = kind; if (tone) col = PAINT.find((p) => p[0] === tone) || col; const c = gx + ',' + gy; if (!near.has(c)) near.set(c, []); near.get(c).push({ x, y, k, col }); return [k, col]; };
  const all = cars.map(([x, y, h, r0, r1, kind, tone], i) => {
    const g = TER.h(x, y); n.set(TER.h(x - 1, y) - TER.h(x + 1, y), 2, TER.h(x, y + 1) - TER.h(x, y - 1)).normalize(); // sit on the slope
    q.setFromUnitVectors(up, n).multiply(qs.setFromAxisAngle(up, h + Math.PI / 2)); const m = new THREE.Matrix4().compose(p.set(x, g + 0.045, -y), q, one), [k, col] = choose(x, y, r0, r1, kind, tone); c.set(col[0]);
    const f = 0.9 + ((i * 7919) % 97) / 97 * 0.2, dirt = ((i * 104729) % 101) / 101; return { x, y, k, m, look: [c.r * f, c.g * f, c.b * f].map((v) => Math.min(255, Math.round(Math.sqrt(v) * 255))).concat(Math.round((0.10 + dirt * dirt * dirt * 0.8) * 255)) };
  });
  const sets = {};
  for (const [name, car] of M) {
    const list = all.filter((a) => a.k === name); if (car.fresh) { const S = sets[name] = { list, fresh: true, ...carLevels(car, list.length, { cap: Math.min(cap, 12), coat, shadowFar }) }; scene.add(...new Set(S.L.flatMap((b) => (b.twin ? [b.m, b.twin] : [b.m]))), S.ground); continue; }
    const near = coat ? paint(new THREE.MeshPhysicalMaterial({ map: car.map, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1 }), car, true) : null, far = paint(new THREE.MeshStandardMaterial({ map: car.map, envMapIntensity: 1 }), car, false);
    sets[name] = { list, L: car.lods.map((ix, l) => { const g = new THREE.InstancedBufferGeometry(); for (const k in car.attrs) g.setAttribute(k, car.attrs[k]); g.setIndex(new THREE.BufferAttribute(ix, 1)); const size = Math.max(1, l === 0 ? Math.min(cap, list.length) : list.length), look = new THREE.InstancedBufferAttribute(new Uint8Array(size * 4), 4, true); g.setAttribute('aLook', look);
      const m = new THREE.InstancedMesh(g, l === 0 && near ? near : far, size); m.castShadow = l < 2 || shadowFar; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; m.userData.instances = {}; scene.add(m); return { m, look, size, n: 0 }; }) };
    const L = sets[name].L; for (const b of L) Object.assign(b.m.userData.instances, { shadowIndex: L[Math.min(2, L.length - 1)].m.geometry.index, farIndex: L[L.length - 1].m.geometry.index }); // src/instances.js: distant cascades
  }
  // the ground under a car never sees the sky
  const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 v; void main() { v = uv * 2.0 - 1.0; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec2 v; void main() {\n#include <logdepthbuf_fragment>\n vec2 e = smoothstep(vec2(1.0), vec2(0.62, 0.8), abs(v)); gl_FragColor = vec4(0.0, 0.0, 0.0, e.x * e.y * 0.78); }' }), Math.min(500, Math.max(1, all.length))); sh.frustumCulled = false; sh.renderOrder = 2; scene.add(sh);
  const last = new THREE.Vector3(1e9, 0, 0), m4 = new THREE.Matrix4(), first = new Float32Array(16), big = {}; for (const [k, car] of M) if (!car.fresh) big[k] = new THREE.Matrix4().makeTranslation(0, 0.012, (car.size[3] * 2 + car.size[2]) / 2).multiply(new THREE.Matrix4().makeScale(car.size[0] * 1.06, 1, car.size[2] * 1.02));
  return { count: all.length, sizes: Object.fromEntries([...M].map(([k, v]) => [k, v.size])), all, update(cam, moved) {
    if (!moved && last.distanceToSquared(cam) < 6) return; last.copy(cam); let bn = 0;
    let r0 = lod[0], c = 0; for (const k in sets) if (sets[k].fresh && sets[k].L[0].twin) for (const a of sets[k].list) { // how far the twelfth nearest car is, of whatever kind
      const d = Math.hypot(a.x - cam.x, a.y + cam.z), N = Math.min(cap, 12); if (d >= lod[0] || (c >= N && d >= first[N - 1])) continue; let i = Math.min(c, N - 1); while (i > 0 && first[i - 1] > d) { first[i] = first[i - 1]; i--; } first[i] = d; if (++c >= N) r0 = first[N - 1]; }
    for (const k in sets) { const { list, L, fresh } = sets[k]; for (const b of L) b.n = 0;
      if (fresh) { // the close-up mesh goes to the few nearest cars only
        const S = sets[k], N = L[0].twin ? L[0].size : 0; S.gn = 0;
        for (const a of list) { const d = Math.hypot(a.x - cam.x, a.y + cam.z), b = L[N && d <= r0 && L[0].n < N && d < lod[0] ? 0 : d < lod[1] ? 1 : 2]; a.m.toArray(b.m.instanceMatrix.array, b.n * 16); b.look.array.set(a.look, b.n * 4); if (a.brake) b.look.array[b.n * 4 + 3] = 255; b.n++; if (d < 110 && S.gn < S.ground.instanceMatrix.count) S.ground.setMatrixAt(S.gn++, m4.multiplyMatrices(a.m, S.lift)); }
        for (const b of L) { b.m.count = b.n; b.m.visible = b.n > 0; b.m.instanceMatrix.needsUpdate = b.look.needsUpdate = true; if (b.twin) { b.twin.count = b.n; b.twin.visible = b.n > 0; } } S.ground.count = S.gn; S.ground.instanceMatrix.needsUpdate = true; continue; }
      for (const a of list) { const d = Math.hypot(a.x - cam.x, a.y + cam.z); let l = d < lod[0] ? 0 : d < lod[1] ? 1 : d < beyond || !L[3] ? 2 : 3; if (l === 0 && L[0].n >= L[0].size) l = 1; const b = L[l]; a.m.toArray(b.m.instanceMatrix.array, b.n * 16); b.look.array.set(a.look, b.n * 4); if (a.brake) b.look.array[b.n * 4 + 3] = 255; b.n++; if (d < 110 && bn < sh.instanceMatrix.count) sh.setMatrixAt(bn++, m4.multiplyMatrices(a.m, big[k])); }
      for (const b of L) { b.m.count = b.n; b.m.visible = b.n > 0; b.m.instanceMatrix.needsUpdate = b.look.needsUpdate = true; } }
    sh.count = bn; sh.instanceMatrix.needsUpdate = true;
  } };
}
