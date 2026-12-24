// The close-up car: geometry from tools/cars (our own, no make), two instanced draws: everything solid, then glass and lenses.
// No picture textures: each vertex carries what it is made of and how much light reaches it; the shader does lacquer, rubber, cast alloy, dust and plates.
import * as THREE from 'three';
import { patch } from './materials.js';
import { sunVector } from './sun.js';

const DIR = new URL('../assets/cars2/', import.meta.url).href;
export async function loadNear(name) {
  const b = await (await fetch(`${DIR}${name}.bin`)).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), T = { Int16Array, Int8Array, Uint8Array, Uint16Array, Uint32Array }, [P, N, K, op, cl] = H.parts.map(([t, o, l]) => new T[t](b, 4 + n + o, l));
  const pos = new Float32Array(P.length); for (let i = 0; i < P.length; i++) pos[i] = P[i] / 10000; const ground = await new THREE.TextureLoader().loadAsync(`${DIR}${name}_ground.png`); ground.colorSpace = THREE.NoColorSpace;
  return { name, H, op, cl, ground, attrs: { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(N, 4, true), aMat: new THREE.BufferAttribute(K, 2) } };
}
let glyphs = null;
function plateFont() { // ten figures and twelve letters in one row
  if (glyphs) return glyphs; const c = document.createElement('canvas'); c.width = 22 * 32; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, 64); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = 'bold 74px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif';
  [...'0123456789ABDHJKLRTVWX'].forEach((q, i) => { g.save(); g.translate(i * 32 + 16, 59); g.scale(Math.min(1, 27 / g.measureText(q).width), 1); g.fillText(q, 0, 0); g.restore(); }); glyphs = new THREE.CanvasTexture(c); glyphs.anisotropy = 8; return glyphs;
}
// per material: base colour, roughness | metalness, lacquer, how much dust it keeps
const M = [ // paint, glass, plate, front plate, gap, cladding, gloss black, chrome, alloy, tyre, brake, cabin, headlining
  [[1, 1, 1], .42, 0, 1, .8], [[.02, .024, .022], .02, 0, 0, .35], [[.6, .6, .6], .4, 0, .5, .3], [[.6, .6, .6], .4, 0, .5, .3], [[.006, .006, .006], .8, 0, 0, .3], [[.026, .026, .027], .62, 0, 0, .55], [[.006, .006, .007], .3, 0, 1, .6], [[.62, .63, .65], .16, 1, 0, .4], [[.42, .43, .45], .3, .85, .6, .8], [[.030, .030, .030], .86, 0, 0, .32], [[.30, .29, .28], .38, 1, 0, .5], [[.022, .022, .024], .7, 0, 0, .1], [[.34, .33, .30], .95, 0, 0, 0],
  // lens, red lens, reflector, light guide, red inside, skid plate, mirror, privacy glass, seats, black edge of the screens, red light guide, underneath, leaves
  [[.5, .5, .5], .02, 0, 0, .3], [[.26, .004, .004], .03, 0, 0, .4], [[.55, .56, .58], .22, .9, 0, 0], [[.75, .75, .72], .3, 0, 0, 0], [[.36, .012, .010], .3, .2, 0, 0], [[.36, .365, .37], .34, .8, 0, 1], [[.75, .77, .8], .03, 1, 0, .2], [[.006, .007, .007], .02, 0, 0, .4], [[.045, .042, .040], .75, 0, 0, 0], [[.004, .004, .004], .05, 0, 0, .35], [[.75, .035, .025], .2, 0, 0, 0], [[.012, .012, .012], .9, 0, 0, 1], [[.3, .14, .03], .7, 0, 0, 0]];
const f = (v) => v.toFixed(4), TAB = `const vec4 cnA[${M.length}] = vec4[](${M.map((m) => `vec4(${m[0].map(f)}, ${f(m[1])})`)}); const vec3 cnB[${M.length}] = vec3[](${M.map((m) => `vec3(${f(m[2])}, ${f(m[3])}, ${f(m[4])})`)});`;

function coat(mat, car, clear) {
  const sun = new THREE.Vector3(...sunVector());
  return patch(mat, 'carNear' + (clear ? 1 : 0), (sh) => {
    Object.assign(sh.uniforms, { uCarSun: { value: sun }, uAxle: { value: new THREE.Vector3(...car.H.axle, car.H.R) }, uFont: { value: plateFont() }, uPl: { value: new THREE.Vector4(...car.H.plate[0].slice(0, 1), car.H.plate[1][0], .1525, .076) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMat; attribute vec4 aLook; uniform vec3 uCarSun; flat varying int vMat; varying float vLit; varying vec3 vCP, vCN, vCV; flat varying vec3 vCSun; flat varying vec4 vLook; flat varying float vSeed;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { mat4 im = modelMatrix * instanceMatrix; mat3 r3 = mat3(im); vMat = int(aMat.x + 0.5); vLit = aMat.y / 255.0; vCP = position; vCN = normal; vLook = aLook; vCV = ((im * vec4(position, 1.0)).xyz - cameraPosition) * r3; vCSun = uCarSun * r3; vSeed = floor(fract(im[3].x * 0.3717 + im[3].z * 0.1731) * 4096.0);
          if (vMat == 3 && mod(vSeed, 5.0) > 1.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
          if (vMat == 25 && fract(vSeed * 0.137 + vLit * 7.3) > 1.1 * fract(vSeed * 0.317)) gl_Position = vec4(0.0, 0.0, -2.0, 1.0); }`);
    let F = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uAxle; uniform sampler2D uFont; uniform vec4 uPl; flat varying int vMat; varying float vLit; varying vec3 vCP, vCN, vCV; flat varying vec3 vCSun; flat varying vec4 vLook; flat varying float vSeed; ${TAB}
      float cnDirt, cnCoat, cnDist, cnFlake; vec3 cnB3;
      float cnH(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float cnN(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(mix(cnH(i), cnH(i + vec3(1,0,0)), f.x), mix(cnH(i + vec3(0,1,0)), cnH(i + vec3(1,1,0)), f.x), f.y), mix(mix(cnH(i + vec3(0,0,1)), cnH(i + vec3(1,0,1)), f.x), mix(cnH(i + vec3(0,1,1)), cnH(i + 1.0), f.x), f.y), f.z); }
      vec3 cnPlate(vec2 u) { float e = min(min(u.x, 1.0 - u.x) * 2.0, min(u.y, 1.0 - u.y)), two = step(0.6, cnH(vec3(vSeed, 2.0, 1.0))); vec3 bg = mix(vec3(0.50, 0.53, 0.56), vec3(0.55, 0.52, 0.42), two), ink = mix(vec3(0.02, 0.035, 0.12), vec3(0.03, 0.05, 0.03), two); bg = mix(bg, ink, 0.85 * step(0.87, u.y)); vec2 q = vec2((u.x - 0.08) / 0.84 * 6.4, (u.y - 0.18) / 0.58); if (q.x > 3.2) q.x -= 0.4; else if (q.x > 3.0) q.x = -1.0;
        float a = 0.0; vec2 dx = dFdx(u) * vec2(7.6 / 22.0, 1.7), dy = dFdy(u) * vec2(7.6 / 22.0, 1.7); if (q.x > 0.0 && q.x < 6.0 && q.y > 0.0 && q.y < 1.0) { float i = floor(q.x), c = i < 3.0 ? floor(cnH(vec3(vSeed, i, 3.0)) * 9.99) : 10.0 + floor(cnH(vec3(vSeed, i, 3.0)) * 11.99); a = textureGrad(uFont, vec2((c + 0.03 + 0.94 * (q.x - i)) / 22.0, q.y), dx, dy).r; }
        return mix(vec3(0.05), mix(bg, ink, a), smoothstep(0.015, 0.03, e)); }
      // does the sun, or the open sky, reach the ground at g beside this car
      float cnShade(vec2 g, float soft) { vec2 s = vCSun.xz / max(vCSun.y, 0.08); float d = 1.0; for (int i = 0; i < 4; i++) { float h = 0.35 + float(i) * 0.42; vec2 half2 = i < 2 ? vec2(0.92, 2.28) : i == 2 ? vec2(0.80, 1.6) : vec2(0.62, 1.1); vec2 o = i < 2 ? vec2(0.0) : vec2(0.0, -0.65); vec2 q = abs(g + s * h - o) - half2; d = min(d, smoothstep(-soft, soft, max(q.x, q.y))); } vec2 q = abs(g) - vec2(0.90, 2.25); float amb = smoothstep(-0.5, 0.9, max(q.x, q.y)); return mix(0.16 + 0.2 * amb, 1.0, d) * mix(0.25, 1.0, amb); }`)
      .replace('#include <map_fragment>', `
        cnDist = length(vCV); vec4 A = cnA[vMat]; cnB3 = cnB[vMat]; vec3 cc = A.rgb; float ro = A.a, mt = cnB3.x; cnCoat = cnB3.y; cnFlake = 0.0; vec2 wh = vec2(vCP.y - uAxle.z, vCP.z - (vCP.z > 0.0 ? uAxle.x : uAxle.y)); float wr = length(wh), wa = atan(wh.y, wh.x); float soil = vLook.a >= 0.96 ? 0.25 : vLook.a;
        if (vMat == 0) { cc = vLook.rgb * vLook.rgb * 0.84; float hi = max(cc.r, max(cc.g, cc.b)); cnFlake = hi > 0.60 || fract(vSeed * 0.61) < 0.25 ? 0.0 : 1.0; mt = 0.55 * cnFlake; if (cnFlake > 0.5) cc = cc * 1.1 + 0.003; ro = mix(0.5, 0.36, cnFlake); }
        else if (vMat == 2 || vMat == 3) { float s = vCP.z < 0.0 ? -1.0 : 1.0; cc = cnPlate(vec2(vCP.x * s, vCP.y - (s < 0.0 ? uPl.x : uPl.y)) / uPl.zw * 0.5 + 0.5); }
        else if (vMat == 9) { float tread = smoothstep(0.350, 0.356, wr), k = fract(wa * 26.0 / 6.2832 * 3.0 + abs(vCP.x) * 9.0 * sign(abs(vCP.x) - 0.785)); float blk = smoothstep(0.0, 0.07, k) * smoothstep(0.27, 0.2, k); cc *= mix(1.0, 0.25, tread * (1.0 - smoothstep(0.02, 0.1, abs(k - 0.12))) * step(0.045, abs(abs(vCP.x) - 0.785))); cc *= 1.0 + 0.35 * smoothstep(0.004, 0.0, abs(wr - 0.292)) + 0.25 * smoothstep(0.0025, 0.0, abs(wr - 0.332)); ro = mix(0.72, 0.9, tread); }
        else if (vMat == 25) { float h = fract(vLit * 13.7 + vSeed * 0.11); cc = mix(vec3(0.42, 0.20, 0.02), h > 0.5 ? vec3(0.32, 0.055, 0.015) : vec3(0.18, 0.095, 0.035), smoothstep(0.2, 0.7, h)); }
        else if (vMat == 17) { float x = abs(vCP.x); if (x > 0.44 && x < 0.61 && vCP.y > 0.6) cc = mix(cc, vec3(0.62), smoothstep(0.02, 0.016, abs(vCP.y - 1.0))); cc *= mix(1.0, 0.3, smoothstep(0.006, 0.003, abs(x - 0.62))); }
        else if (vMat == 21) cc *= 0.85 + 0.3 * cnN(vCP * 60.0);
        // dust: thrown up along the sills and behind the wheels, settled on what lies flat; brake dust in the rims
        float n1 = cnN(vCP * vec3(2.0, 3.0, 2.5) + vSeed), n2 = cnN(vCP * 23.0 + vSeed), low = 1.0 - smoothstep(0.18, 0.78, vCP.y + (n1 - 0.5) * 0.30), spray = smoothstep(0.80, 0.42, wr) * step(wh.y, 0.1); float flat1 = smoothstep(0.55, 1.0, vCN.y);
        cnDirt = clamp(soil * ((low * low * 0.9 + spray * low * 0.6) * (0.55 + 0.7 * n2) + flat1 * 0.20 * (0.6 + 0.6 * n1) + 0.05) + low * 0.05, 0.0, 0.85) * cnB3.z;
        if (vMat == 8 || vMat == 10) cnDirt = clamp(cnDirt * 0.5 + soil * 0.5 * smoothstep(0.24, 0.05, wr), 0.0, 0.7);
        vec3 dust = vMat == 8 || vMat == 10 ? vec3(0.035, 0.028, 0.022) : vec3(0.19, 0.165, 0.13); diffuseColor.rgb = mix(cc, dust, cnDirt * 0.62);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(ro, 0.85, cnDirt * 0.8); if (vMat == 1 || vMat == 20 || vMat == 22 || vMat == 13 || vMat == 14) roughnessFactor = max(ro + cnDirt * 0.10, 0.22 * smoothstep(18.0, 70.0, cnDist));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mt * (1.0 - cnDirt * 0.8);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 g = vec3(0.0); if (vMat == 5 || vMat == 11) { float k = 1.0 - smoothstep(2.0, 7.0, cnDist); if (k > 0.0) { vec3 p = vCP * 420.0; float c0 = cnN(p); g = (vec3(cnN(p + vec3(0.6, 0, 0)), cnN(p + vec3(0, 0.6, 0)), cnN(p + vec3(0, 0, 0.6))) - c0) * 0.35 * k; } }
          else if (vMat == 17 || vMat == 15) { float s = vMat == 15 ? 260.0 : 330.0; g = vec3(sin(vCP.x * s), vMat == 15 ? 0.0 : sin(vCP.y * s), sin(vCP.z * s)) * (vMat == 17 ? 0.22 : 0.10) * (1.0 - smoothstep(4.0, 14.0, cnDist)); }
          normal = normalize(normal - (viewMatrix * vec4(g, 0.0)).xyz); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        ${clear ? 'material.specularColor = vec3(vMat == 14 ? 0.05 : 0.075);' : 'material.clearcoat = cnCoat * (1.0 - cnDirt * 0.85); material.clearcoatRoughness = 0.025 + cnDirt * 0.35; if (vMat == 22) material.specularColor = vec3(0.07);'}
        ${clear ? '' : `if (cnFlake > 0.5) { float k = 1.0 - smoothstep(0.6, 3.5, cnDist); if (k > 0.0) { vec3 c = floor(vCP * 2600.0); vec3 fl = vec3(cnH(c), cnH(c + 7.0), cnH(c + 13.0)) - 0.5; float gl = pow(max(dot(normalize(vCN + fl * 0.9), normalize(vCSun - normalize(vCV))), 0.0), 60.0); material.diffuseColor *= 1.0 + 0.5 * k * gl; material.specularColor *= 1.0 + 1.0 * k * gl; } }`}`)
      // what the lacquer mirrors: the ground beside the car lies in the car's own shadow
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
        { vec3 v = normalize(vCV), r = reflect(v, normalize(vCN)); float gs = 1.0; if (r.y < -0.01) { float t = vCP.y / -r.y; vec2 g = vCP.xz + r.xz * t; gs = mix(1.0, cnShade(g, 0.05 + t * 0.03), smoothstep(-0.01, -0.06, r.y) * (1.0 - smoothstep(6.0, 14.0, t))); }
          radiance *= mix(gs, 1.0, roughnessFactor);
          #ifdef USE_CLEARCOAT
          clearcoatRadiance *= gs;
          #endif
        }
        #endif`)
      .replace('#include <aomap_fragment>', `{ float a = vLit, sp = clamp(pow(a + 0.35, 1.0 + 3.0 * (1.0 - a)) , 0.0, 1.0) * smoothstep(0.0, 0.22, a); if (vMat == 25) a = 1.0; reflectedLight.indirectDiffuse *= a; reflectedLight.indirectSpecular *= sp;
          #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= sp;
          #endif
        }`);
    if (clear) F = F.replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', `float cth = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); float al = vMat == 1 ? 0.34 : vMat == 20 ? 0.80 : vMat == 14 ? 0.36 : 0.05; al = mix(al, 1.0, 0.75 * pow(1.0 - cth, 5.0)); al = max(al, cnDirt * 0.5 * cnB3.z); if (vMat == 13) totalDiffuse *= 0.3;
        float brake = step(0.96, vLook.a); if (vMat == 14) totalEmissiveRadiance += brake * vec3(3.2, 0.07, 0.03); vec3 outgoingLight = totalDiffuse * al + totalSpecular + totalEmissiveRadiance; diffuseColor.a = al;`);
    sh.fragmentShader = F;
  });
}
export function nearSet(car, cap = 10) {
  const geo = (ix) => { const g = new THREE.InstancedBufferGeometry(); for (const k in car.attrs) g.setAttribute(k, car.attrs[k]); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; }, look = new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true);
  const solid = coat(new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .03 }), car, false), clear = coat(new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), car, true);
  const mk = (ix, m) => { const g = geo(ix); g.setAttribute('aLook', look); const q = new THREE.InstancedMesh(g, m, cap); q.frustumCulled = false; q.count = 0; q.receiveShadow = true; return q; }, a = mk(car.op, solid), b = mk(car.cl, clear); a.castShadow = true; b.receiveShadow = true; b.renderOrder = 3;
  // the light that still reaches the ground under and beside the car, baked
  const s = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2, 6.2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { t: { value: car.ground } },
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 v; void main() { v = vec2(position.x / 3.2 + 0.5, 0.5 - position.z / 6.2); vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform sampler2D t; varying vec2 v; void main() {\n#include <logdepthbuf_fragment>\n vec2 e = min(v, 1.0 - v); float k = 1.0 - texture2D(t, v).r; gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(0.30 * k + 0.62 * smoothstep(0.55, 0.97, k), 0.0, 0.92) * smoothstep(0.0, 0.06, min(e.x, e.y))); }' }), cap); s.frustumCulled = false; s.renderOrder = 2; s.count = 0;
  const lift = new THREE.Matrix4().makeTranslation(0, .012, 0), m4 = new THREE.Matrix4();
  return { meshes: [a, b, s], materials: [solid, clear], set(list) { const n = Math.min(cap, list.length); for (let i = 0; i < n; i++) { a.setMatrixAt(i, list[i].m); b.setMatrixAt(i, list[i].m); s.setMatrixAt(i, m4.multiplyMatrices(list[i].m, lift)); look.array.set(list[i].look, i * 4); } a.count = b.count = s.count = n; for (const q of [a, b, s]) q.instanceMatrix.needsUpdate = true; look.needsUpdate = true; } };
}
