// The Basilica's clock stage, pinnacles, gablets and spire collar are sheet metal under tan paint (not stone): lapped panels with seams, each sheet faded a little differently and
// not quite flat, dirt under the laps and eaves, rain runs, a rare streak of rust. Iron, gilding and dark hollows in the same mesh keep the plain metalwork look.
import { metalwork } from './materials.js';
import { patch } from '../../materials.js';

const EAVES = [41.4, 50.5, 58.3, 60.0, 66.5]; // projecting edges that keep the rain off, y in the building frame
export function paintedSheet(tex) {
  return patch(metalwork(tex), 'sheet', (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPN;').replace('vDE = aExt;', 'vDE = aExt; vPN = normal;'); // the normal in the building frame
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `
      varying vec3 vPN;
      float pH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float pN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pH(i), pH(i + vec2(1, 0)), f.x), mix(pH(i + vec2(0, 1)), pH(i + vec2(1, 1)), f.x), f.y); }
      float pLine(float d, float w, float fw) { return clamp((w - d) / fw + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / fw); }
      float pOn; vec2 pUV;
      void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        pOn = step(vDE.x, 0.05) * step(0.55, vDE.y) * step(vDE.y, 0.85) * smoothstep(0.02, 0.06, vColor.r);
        { vec3 g = normalize(vPN); vec2 f = abs(g.y) > 0.97 ? vec2(0.0, 1.0) : normalize(g.xz + vec2(1e-5, 0.0)); if (dot(f, vec2(0.978, 0.208)) < 0.0) f = -f; // along the face, whichever way it looks
          float h = dot(vDL.xz - vec2(0.0, 45.2), vec2(f.y, -f.x)), y = vDL.y, face = floor(atan(f.y, f.x) * 2.546 + 0.5) * 17.0 + floor(dot(vDL.xz - vec2(0.0, 45.2), f) * 1.5 + 0.15) * 5.0; pUV = vec2(h, y);
          float fh = fwidth(h) + 1e-4, fy = fwidth(y) + 1e-4, col = floor(h / 0.96 + 0.5), hx = (0.5 - abs(fract(h / 0.96 + 0.5) - 0.5)) * 0.96, off = pH(vec2(col, face)) * 1.24, yy = (y + off) / 1.24, fr = fract(yy), up = fr * 1.24, dn = (1.0 - fr) * 1.24;
          float lap = pLine(min(up, dn), 0.010, fy), seam = pLine(hx, 0.008, fh), id = pH(vec2(col + face * 3.0, floor(yy) + 7.0)), id2 = pH(vec2(floor(yy) + 31.0, col - face));
          float wide = pN(vec2(h * 0.55 + face, y * 0.38)), fine = pN(vec2(h * 3.1 - face, y * 2.3)), run = pN(vec2(h * 7.0 + face, y * 0.42)) * 0.65 + pN(vec2(h * 19.0, y * 0.7 + face)) * 0.35;
          float eave = 0.0; ${EAVES.map((e) => `eave = max(eave, step(y, ${e.toFixed(2)}) * exp((y - ${e.toFixed(2)}) * 2.6));`).join(' ')}
          { float r = abs(dot(vDL.xz - vec2(0.0, 45.2), f)); if (y < 57.0 && r > 2.95 && r < 3.25) eave = 0.0; } // the gables rise past the eaves
          vec3 c = vec3(0.80, 0.80, 0.775) * (0.87 + 0.26 * id) * (0.82 + 0.36 * wide) * (0.95 + 0.10 * fine); c *= mix(vec3(0.985, 1.0, 1.03), vec3(1.03, 0.995, 0.94), id2); // sheets painted and faded one by one
          float chalk = smoothstep(0.52, 0.80, wide * 0.6 + run * 0.5); c = mix(c, c * vec3(1.13, 1.15, 1.18), chalk * 0.6);
          c *= 1.0 - 0.50 * smoothstep(0.46, 0.80, run) * (0.35 + 0.65 * fr) - 0.20 * exp(-dn * 11.0) - 0.42 * eave * (0.7 + 0.6 * fine); // dirt comes down below laps and eaves
          c = mix(c, vec3(0.62, 0.60, 0.57), 0.38 * smoothstep(0.35, 0.9, vDN.y) * (0.5 + 0.7 * fine));
          float rust = step(0.93, pH(vec2(floor(h * 9.0), floor(yy) + face))) * smoothstep(0.55, 1.0, fr) * (1.0 - abs(fract(h * 9.0) - 0.5) * 2.0); c = mix(c, vec3(0.80, 0.42, 0.22), rust * 0.55);
          c *= 1.0 - 0.62 * max(lap, seam); diffuseColor.rgb *= mix(vec3(1.0), c, pOn); }`)
      .replace('normal = normalize(normal + vec3(h, 0.0)); }', `normal = normalize(normal + vec3(h, 0.0));
          vec2 q = pUV * vec2(1.7, 1.25); float e = 0.12, n0 = pN(q); vec2 d = vec2(pN(q + vec2(e, 0.0)) - n0, pN(q + vec2(0.0, e)) - n0) / e; normal = normalize(normal - pOn * 0.055 * mat3(viewMatrix) * (normalize(vec3(vDN.z, 0.0, 1e-4 - vDN.x)) * d.x + vec3(0.0, d.y, 0.0))); }`); // tin that is not quite flat
  });
}
