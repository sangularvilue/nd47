// Artificial turf with every marking computed in the shader, so that lines stay crisp from the sideline and from the drone.
// College dimensions: 120 x 53 1/3 yd, hashes 20 ft either side of the centre, numbers 6 ft high with their tops 9 yd in, nine diagonals per end zone.
import * as THREE from 'three';
import { patch } from '../../materials.js';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
export function turfTex(size) { // 1.2 m of fibres and rubber crumb: colour in rgb, height in alpha is baked to a normal map
  const [c, g] = canvas(size, size); let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#1b2413'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size / 55; i++) { g.fillStyle = `rgba(${12 + rnd() * 24},${14 + rnd() * 20},${10 + rnd() * 12},.8)`; g.fillRect(rnd() * size, rnd() * size, 1.6, 1.6); }
  const [hc, hg] = canvas(size, size); hg.fillStyle = '#222'; hg.fillRect(0, 0, size, size); hg.lineCap = g.lineCap = 'round';
  for (let i = 0; i < size * size / 15; i++) {
    const x = rnd() * size, y = rnd() * size, a = -1.2 + (rnd() - 0.5) * 2.1 + (rnd() < 0.2 ? 2 : 0), l = size * (0.012 + rnd() * 0.02), k = i / (size * size / 15), t = rnd(), R = 46 + 36 * t + k * 24, Gc = 68 + 38 * t + k * 30, Bb = 34 + 20 * t + k * 13;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) { const X = x + ox, Y = y + oy; if (X < -40 || Y < -40 || X > size + 40 || Y > size + 40) continue; for (const [q, st] of [[g, `rgb(${R},${Gc},${Bb})`], [hg, `rgb(${60 + k * 170},${60 + k * 170},${60 + k * 170})`]]) { q.strokeStyle = st; q.lineWidth = size / 512 * (1.1 + t * 0.7); q.beginPath(); q.moveTo(X, Y); q.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); q.stroke(); } }
  }
  const H = hg.getImageData(0, 0, size, size).data, im = hg.createImageData(size, size), at = (x, y) => H[(((y + size) % size) * size + (x + size) % size) * 4];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) / 90, dy = (at(x, y + 1) - at(x, y - 1)) / 90, l = Math.hypot(dx, dy, 1), k = (y * size + x) * 4; im.data[k] = (dx / l * 0.5 + 0.5) * 255; im.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; im.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[k + 3] = 255; }
  hg.putImageData(im, 0, 0);
  const t = (cv, srgb) => { const x = new THREE.CanvasTexture(cv); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  return { map: t(c, true), normalMap: t(hc, false) };
}
function digits() { // block numerals 0-5, each in a 2:3 cell
  const [c, g] = canvas(6 * 128, 192); g.fillStyle = '#000'; g.fillRect(0, 0, 768, 192); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (let i = 0; i < 6; i++) { g.save(); g.translate(i * 128 + 64, 184); g.font = 'bold 240px "Liberation Sans", Arial, sans-serif'; const m = g.measureText(String(i)), a = m.actualBoundingBoxAscent || 172, w = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) || 120; g.scale(112 / w, 176 / a); g.fillText(String(i), (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, 0); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
export const YD = 0.9144;
// frame: centre [x, y] and the unit vector towards the north goal, in plan metres
export function fieldMaterial({ c, u }, size) {
  const T = turfTex(size), m = new THREE.MeshStandardMaterial({ map: T.map, normalMap: T.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.93, envMapIntensity: 0.7 }), D = digits();
  return patch(m, 'gridiron', (sh) => {
    sh.uniforms.uDig = { value: D }; sh.uniforms.uFo = { value: new THREE.Vector4(c[0], c[1], u[0], u[1]) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPl;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPl = vec2(position.x, -position.z);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vPl; uniform sampler2D uDig; uniform vec4 uFo;
      float cov(float d, float hw, float aa) { return clamp((min(d + aa * .5, hw) - max(d - aa * .5, -hw)) / aa, 0., 1.); } // share of the pixel covered by |x| < hw
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y); }
      float paint(vec2 p) { // p in yards: x along the field, y across
        vec2 aa = max(fwidth(p), vec2(1e-4)), a = abs(p); float w = 0.;
        float inX = cov(p.x, 60., aa.x), inY = cov(p.y, 26.667, aa.y), oX = cov(p.x, 62., aa.x), oY = cov(p.y, 28.667, aa.y);
        w = oX * oY - inX * inY; // six-foot border
        w = max(w, cov(a.x - 50., .111, aa.x) * inY); // goal lines
        w = max(w, cov(max(a.x - 66., a.y - 32.6) , .11, max(aa.x, aa.y)) * step(.5, fract((a.y - 32.6 > a.x - 66. ? p.x : p.y) / 2.)) * step(a.x, 66.2) * step(a.y, 32.8)); // broken line four yards outside the border
        float g5 = (fract(p.x / 5. + .5) - .5) * 5., in50 = step(a.x, 49.9);
        w = max(w, cov(g5, .056, aa.x) * inY * in50);
        float g1 = fract(p.x + .5) - .5; w = max(w, cov(g1, .056, aa.x) * in50 * max(cov(a.y - 7., .333, aa.y), cov(a.y - 26.22, .333, aa.y))); // hashes and sideline ticks
        w = max(w, cov(a.x - 47., .056, aa.x) * cov(p.y, .5, aa.y)); // try mark
        if (a.x > 51.6 && a.x < 58.4) { float s = p.y - (p.x - sign(p.x) * 55.) * .9004, k = s / 5.95; w = max(w, cov((fract(k + .5) - .5) * 5.95 * .743, .167, fwidth(s) * .743) * inY * step(abs(k), 4.5)); }
        float ten = floor(p.x / 10. + .5) * 10.; // numbers
        if (abs(ten) < 45. && a.y > 17.4 && a.y < 19.9) { float side = -sign(p.y), n = 5. - abs(ten) / 10., lx = (p.x - ten) * side; vec2 q = vec2((abs(lx) - .22) / 1.333, (19.667 - a.y) / 2.);
          float d = lx < 0. ? n : 0.; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { float fx = lx < 0. ? 1. - q.x : q.x; w = max(w, texture2DGradEXT(uDig, vec2((d + fx) / 6., q.y), dFdx(vec2(p.x / 8., p.y / 2.)), dFdy(vec2(p.x / 8., p.y / 2.))).r); }
          float ar = abs(p.x) - abs(ten); if (abs(ten) > 5. && ar > 1.75 && ar < 2.65) w = max(w, cov(a.y - 18.45, (2.65 - ar) * .28, aa.y)); }
        return w; }`.replace('texture2DGradEXT', 'textureGrad'))
      .replace('#include <map_fragment>', `
        vec2 rp = vPl - uFo.xy, yd = vec2(dot(rp, uFo.zw), dot(rp, vec2(-uFo.w, uFo.z))) / .9144;
        vec3 t1 = texture2D(map, vPl / 1.2).rgb, t2 = texture2D(map, mat2(.8, .6, -.6, .8) * vPl / 3.7).rgb; float lum = dot(t1, vec3(.3, .6, .1));
        float dst = length(vViewPosition), far = smoothstep(6., 45., dst);
        vec3 turf = mix(t1 * vec3(.80, .82, .84) * mix(.75, 1.25, t2.g * 3.), vec3(.046, .084, .030) * (.8 + 2.2 * t2.g), far);
        float band = step(.5, fract(yd.x / 10.)) * step(abs(yd.x), 60.) * step(abs(yd.y), 26.67); turf *= mix(.80, 1.20, band) * mix(.82, 1.16, vn(vPl * .11)) * mix(.90, 1.10, vn(vPl * .9)); turf = mix(turf, turf.ggb * vec3(1.05, 1., .3), .10 * vn(vPl * .06 + 4.));
        float scuff = vn(vPl * .5) * exp(-pow(abs(yd.y / 11.), 2.)); float worn = max(smoothstep(.35, .8, scuff), smoothstep(28.7, 30.5, abs(yd.y)) * step(abs(yd.x), 32.) * .8 * smoothstep(.25, .6, vn(vPl * .8))); turf = mix(turf, vec3(.088, .094, .046), .42 * worn);
        float pw = paint(yd) * (.93 - .16 * vn(vPl * 3.)) * (1. - .45 * worn * vn(vPl * 1.7)) * (1. - .12 * smoothstep(.5, .8, vn(vPl * .45 + 9.))); vec3 white = vec3(.70, .71, .68) * mix(clamp(.35 + lum * 5.2, .3, 1.15), .95, far);
        if (abs(yd.x) > 62. || abs(yd.y) > 28.667) turf *= .9;
        diffuseColor.rgb = mix(turf, white, pw);`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.directSpecular *= .12; reflectedLight.indirectSpecular *= .35; // fibres shadow each other, no sheen towards the sun');
  });
}
