// Stained glass seen from outside by day: nearly black, the lead net and saddle bars catch the light, every piece sits a little differently and mirrors the sky on its own.
// uv = metres from the middle of the sill, aExt = [lights, half width, height of the springing over the sill, rise of the arch]
import * as THREE from 'three';
import { patch } from '../../materials.js';
import { GLASS_GLSL, glassUniforms } from '../../masonry.js';

export function leadedGlass() {
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0, envMapIntensity: 0 }), 'leadedGlass', (sh) => {
    glassUniforms(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aExt; varying vec2 vLU; flat varying vec4 vLE; varying vec3 vLP, vLN;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vLU = uv; vLE = aExt; vLP = (modelMatrix * vec4(transformed, 1.0)).xyz; vLN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLU; flat varying vec4 vLE; varying vec3 vLP, vLN;\n' + GLASS_GLSL + `
      float ldEdge(vec2 p, vec4 e) { float k = e.w / e.y, c = (k * k - 1.0) * 0.5, R = 1.0 + c, q = max(p.y - e.z, 0.0) / e.y; return min((sqrt(max(R * R - q * q, 0.0)) - c) * e.y - abs(p.x), p.y); }`)
      .replace('#include <color_fragment>', `
        vec2 lp = vLU; float ed = ldEdge(lp, vLE), px = max(length(fwidth(vLU)), 1e-4), seed = floor(dot(floor(vLP - vec3(vLU.x, 0.0, vLU.x)), vec3(3.0, 7.0, 5.0))); vec2 id; float ln; vec3 tint;
        if (vLE.x > 1.5) lp.x = abs(lp.x) - vLE.y * 0.5;
        if (ed < 0.085) { float s = lp.y / 0.15; id = vec2(floor(s) + (vLU.x > 0.0 ? 40.0 : 0.0), 91.0); ln = min(min(fract(s), 1.0 - fract(s)) * 0.15, 0.085 - ed); tint = mod(floor(s), 2.0) < 1.0 ? vec3(0.050, 0.010, 0.010) : vec3(0.050, 0.040, 0.026); }
        else { vec2 g = lp / vec2(0.155, 0.185), c0 = floor(g); float d1 = 9.0, d2 = 9.0; vec2 a = vec2(0.0), b = a; // free-form pieces
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = c0 + vec2(i, j), q = (c + 0.5 + 0.42 * (vec2(mH(c + seed), mH(c + seed + 17.3)) * 2.0 - 1.0) - g); float d = dot(q, q); if (d < d1) { d2 = d1; b = a; d1 = d; a = q; id = c; } else if (d < d2) { d2 = d; b = q; } }
          ln = min(dot(0.5 * (a + b), normalize(b - a + 1e-5)) * 0.165, ed - 0.085);
          float zone = mN(vec2(lp.x * 2.3, lp.y * 1.25) + seed * 3.7), h = mH(id + seed + 5.0); vec3 blue = vec3(0.010, 0.017, 0.052), red = vec3(0.048, 0.008, 0.009), flesh = vec3(0.075, 0.062, 0.044), green = vec3(0.012, 0.030, 0.016), amber = vec3(0.062, 0.036, 0.010);
          tint = zone < 0.36 ? (h < 0.8 ? blue : red) : zone < 0.52 ? (h < 0.6 ? red : amber) : zone < 0.68 ? (h < 0.7 ? flesh : amber) : (h < 0.55 ? green : blue); }
        float lead = clamp((0.0045 - ln) / px + 0.5, 0.0, 1.0) * min(1.0, 0.009 / px); lead = mix(lead, 0.06, smoothstep(0.05, 0.16, px));
        float near = 1.0 - smoothstep(0.03, 0.12, px); vec2 jt = (vec2(mH(id + seed), mH(id + seed + 5.3)) * 2.0 - 1.0) * near; diffuseColor.rgb = mix(mix(vec3(0.030, 0.027, 0.028), tint * (0.7 + 0.6 * mH(id + 2.0)), near), vec3(0.085, 0.088, 0.092), lead); diffuseColor.rgb *= 0.55 + 0.45 * smoothstep(0.0, 0.10, ed);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.62, lead);')
      .replace('#include <normal_fragment_maps>', 'vec3 lw = normalize(vLN); vec3 pn = paneNormal(vLP, lw, jt * 4.0, 1.5); normal = normalize((viewMatrix * vec4(pn, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { vec4 gl = glassLook(normalize(vLP - cameraPosition), pn); totalEmissiveRadiance += gl.rgb * gl.a * 0.62 * (1.0 - lead) * (0.75 + 0.5 * mH(id + 8.0)); }');
  });
}
