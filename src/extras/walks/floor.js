// The laid floors of the God Quad and the Basilica's plaza (front.js, pavers.js, oval.js) for phones: the same pieces, bonds and colours as on the desktop,
// drawn straight on the ground without relief: herringbone, running bond, dark borders; of the concrete strips only the joints.
import * as THREE from 'three';
import { TER } from '../../terrain.js';
import { decal, groundUniforms } from '../../ground.js';
import { patch } from '../../materials.js';
import { drape } from './plan.js';

// aBond: run and offset in centimetres (so far from 0 to 64 that src/pack.js leaves them whole floats: halves would bend the joints), size, kind + seed
export function floor(flats) {
  const pos = [], bond = [], ix = [], key = new Map(); let n = 0;
  flats.forEach(({ P, f }, id) => drape(P, TER.t, (Q) => { const v = Q.map(([x, y]) => { const k = id + ',' + Math.round(x * 500) + ',' + Math.round(y * 500); let i = key.get(k); if (i == null) { key.set(k, (i = n++)); pos.push(x, TER.h(x, y) + 0.003, -y); bond.push((x * f[0] + y * f[1] - f[2]) * 100, (y * f[0] - x * f[1] - f[3]) * 100, f[4], f[5]); } return i; }); for (let i = 2; i < v.length; i++) ix.push(v[0], v[i - 1], v[i]); }));
  if (!n) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aBond', new THREE.Float32BufferAttribute(bond, 4)); g.setIndex(ix); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material()); m.name = 'laid floors'; m.receiveShadow = true; m.renderOrder = 0.5; m.userData.treatAsOpaque = true; m.userData.sight = { mirror: false }; return m;
}
function material() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88, transparent: true, depthWrite: false });
  patch(m, 'laid floors', (sh) => {
    groundUniforms(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBond; varying vec4 vF; varying vec3 vGP;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <fog_vertex>', '#include <fog_vertex>\n vF = vec4(aBond.xy * 0.01, aBond.zw); vGP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vF; varying vec3 vGP; uniform sampler2D uGN; const float U = 0.1035;
      float h12(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
      float tent(float x) { x = clamp(x, -1.0, 1.0); return 0.5 + x - 0.5 * x * abs(x); }
      // how much of a pixel w wide a line of half width r takes, d off its middle: a tent a pixel to each side, so a sloping hairline keeps one strength from pixel to pixel and does not bead; far off it pales
      float line(float d, float r, float w) { return (tent((r - d) / w) - tent((-r - d) / w)) * mix(0.3, 1.0, min(1.0, 2.0 * r / w)); }`)
      .replace('#include <map_fragment>', `{ // kinds and sizes as in surface.js
        vec2 q = vec2(vGP.x, -vGP.z), st = vF.xy; float kind = floor(vF.w + 0.001), seed = floor(fract(vF.w) * 1024.0 + 0.5) / 1024.0 * 97.0, ws = max(length(vec2(dFdx(st.x), dFdy(st.x))), 1e-4), wt = max(length(vec2(dFdx(st.y), dFdy(st.y))), 1e-4), far = max(ws, wt);
        vec4 n2 = texture2D(uGN, q / 23.0), n3 = texture2D(uGN, q / 4.1), n5 = texture2D(uGN, q / 0.31); vec3 k, sand = mix(vec3(0.085, 0.068, 0.048), vec3(0.185, 0.150, 0.105), smoothstep(0.35, 0.7, n5.g * 0.6 + n3.b * 0.4)); float a = 1.0, jt; vec2 id, f, M;
        if (kind == 10.0) { float sp = abs(vF.z); vec2 e = abs(fract(st / sp + 0.5) - 0.5) * sp; jt = max(line(e.x, 0.005, ws), line(e.y, 0.005, wt)); k = vec3(0.10, 0.085, 0.064); a = 0.85 * jt * (1.0 - smoothstep(0.05, 0.12, far)); }
        else {
          float one = 1.0 - smoothstep(0.035, 0.11, far);
          if (kind == 12.0) { st /= U; vec2 i = floor(st), u = st - i; float m = mod(i.x - i.y, 4.0); if (m < 1.5) { float b = step(0.5, m); id = i - vec2(b, 0.0); f = u + vec2(b, 0.0); M = vec2(2.0, 1.0); } else { float b = step(m, 2.5); id = i - vec2(0.0, b) + 517.0; f = u + vec2(0.0, b); M = vec2(1.0, 2.0); } f *= U; M *= U; }
          else if (kind == 13.0) { st /= U; float r = abs(vF.z) > 3.2 ? 3.0 - st.y : st.y; bool flat1 = r < 1.0; M = flat1 ? vec2(2.0, 1.0) : vec2(1.0, 2.0); vec2 g = vec2(st.x + (flat1 ? 0.5 : 0.0), flat1 ? r : r - 1.0) / M; id = vec2(floor(g.x), flat1 ? 3.0 : 7.0); f = vec2(fract(g.x), clamp(g.y, 0.0, 1.0)) * M * U; M *= U; }
          else { M = kind == 11.0 ? vec2(0.235, 0.100) : vec2(0.254, 0.127); vec2 g = st / M; g.x += 0.5 * mod(floor(g.y), 2.0); id = floor(g); f = (g - id) * M; }
          vec2 e = min(f, M - f); float v = h12(id * 1.7 + 31.3 + seed), h = h12(id + 5.9 + seed);
          k = kind == 12.0 ? mix(vec3(0.522, 0.424, 0.284), h > 0.92 ? vec3(0.510, 0.372, 0.245) : mix(vec3(0.455, 0.363, 0.235), vec3(0.578, 0.479, 0.330), v), one) : kind > 10.5 ? mix(vec3(0.190, 0.146, 0.121), mix(vec3(0.153, 0.116, 0.096), vec3(0.227, 0.176, 0.147), v), one) : mix(vec3(0.421, 0.337, 0.228), h < 0.25 ? mix(vec3(0.222, 0.166, 0.137), vec3(0.292, 0.221, 0.184), v) : h < 0.50 ? mix(vec3(0.310, 0.232, 0.152), vec3(0.395, 0.298, 0.200), v) : mix(vec3(0.480, 0.393, 0.268), vec3(0.580, 0.482, 0.340), v), one);
          k *= (0.80 + 0.40 * n5.g) * (0.92 + 0.16 * n2.r); k = mix(k, vec3(dot(k, vec3(0.333))) * vec3(1.22, 1.15, 1.03), smoothstep(0.55, 0.85, n3.g * 0.6 + n2.a * 0.4) * 0.18);
          if (kind < 10.5 || kind == 12.0) k *= 0.63 * pow(clamp(dot(k, vec3(0.2126, 0.7152, 0.0722)) / 0.38, 0.05, 1.8), 0.55); // pale pavers as in surface.js
          jt = mix(max(line(e.x, 0.0024, far), line(e.y, 0.0024, far)), 0.055, smoothstep(0.045, 0.10, far)); if (kind > 10.5 && kind != 12.0) sand *= 0.55; k = mix(k, sand, jt * 0.9);
        }
        diffuseColor = vec4(k, a); }`);
  });
  return decal(m);
}
