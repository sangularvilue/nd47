// Artificial turf with every marking computed in the shader, so that lines stay crisp from the sideline and from the drone.
// College dimensions: 120 x 53 1/3 yd, hashes 20 ft either side of the centre, numbers 6 ft high with their tops 9 yd in, nine diagonals per end zone.
import * as THREE from 'three';
import { patch } from '../../materials.js';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
export function* turf(size) { // 1.2 m of fibres and rubber crumb: colour in rgb, height in alpha is baked to a normal map
  const [c, g] = canvas(size, size); let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#1b2413'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size / 55; i++) { g.fillStyle = `rgba(${12 + rnd() * 24},${14 + rnd() * 20},${10 + rnd() * 12},.8)`; g.fillRect(rnd() * size, rnd() * size, 1.6, 1.6); }
  const [hc, hg] = canvas(size, size); hg.fillStyle = '#222'; hg.fillRect(0, 0, size, size); hg.lineCap = g.lineCap = 'round';
  for (let i = 0; i < size * size / 15; i++) { if (i % 400 === 0) yield;
    const x = rnd() * size, y = rnd() * size, a = -1.2 + (rnd() - 0.5) * 2.1 + (rnd() < 0.2 ? 2 : 0), l = size * (0.012 + rnd() * 0.02), k = i / (size * size / 15), t = rnd(), R = 46 + 36 * t + k * 24, Gc = 68 + 38 * t + k * 30, Bb = 34 + 20 * t + k * 13;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) { const X = x + ox, Y = y + oy; if (X < -40 || Y < -40 || X > size + 40 || Y > size + 40) continue; for (const [q, st] of [[g, `rgb(${R},${Gc},${Bb})`], [hg, `rgb(${60 + k * 170},${60 + k * 170},${60 + k * 170})`]]) { q.strokeStyle = st; q.lineWidth = size / 512 * (1.1 + t * 0.7); q.beginPath(); q.moveTo(X, Y); q.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); q.stroke(); } }
  }
  yield; const H = hg.getImageData(0, 0, size, size).data, im = hg.createImageData(size, size), at = (x, y) => H[(((y + size) % size) * size + (x + size) % size) * 4];
  for (let y = 0; y < size; y++, y % 32 || (yield)) for (let x = 0; x < size; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) / 90, dy = (at(x, y + 1) - at(x, y - 1)) / 90, l = Math.hypot(dx, dy, 1), k = (y * size + x) * 4; im.data[k] = (dx / l * 0.5 + 0.5) * 255; im.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; im.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[k + 3] = 255; }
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
// light the sunlit field throws back at what stands on it: turf, crumb and the white border together. ny: how far the surface looks up; to add to indirectDiffuse before the albedo
export const TURF_BOUNCE = `vec3 turfBounce(float ny) {
  #if NUM_DIR_LIGHTS > 0
    return directionalLights[0].color * max(0., inverseTransformDirection(directionalLights[0].direction, viewMatrix).y) * vec3(.135, .165, .105) * (.5 - .5 * ny) * RECIPROCAL_PI;
  #else
    return vec3(0.);
  #endif
  }`;
// where the teams warm up, in yards from the middle, the same on both halves: middle, half axes. See DRILLS in team.js
const WORN = [[14, -17, 7, 6], [27, -13, 6, 8], [35, 13, 2.4, 11], [49, 13, 3.5, 10], [14, 5.5, 3, 6], [38, -4, 2.2, 1.6], [42, -11, 2.2, 1.6], [15, 19, 13, 4.5]].map((w) => `vec4(${w.map((v) => v.toFixed(2)).join(', ')})`);
// frame: centre [x, y] and the unit vector towards the north goal, in plan metres
export function fieldMaterial({ c, u }, T) { // T: what turf() gives
  const m = new THREE.MeshStandardMaterial({ map: T.map, normalMap: T.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.93, envMapIntensity: 0.7 }), D = digits();
  return patch(m, 'gridiron', (sh) => {
    sh.uniforms.uDig = { value: D }; sh.uniforms.uFo = { value: new THREE.Vector4(c[0], c[1], u[0], u[1]) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPl;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPl = vec2(position.x, -position.z);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vPl; uniform sampler2D uDig; uniform vec4 uFo;
      float cov(float d, float hw, float aa) { return clamp((min(d + aa * .5, hw) - max(d - aa * .5, -hw)) / aa, 0., 1.); } // share of the pixel covered by |x| < hw
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y); }
      float worn_(vec2 p) { vec4 w[8] = vec4[8](${WORN.join(', ')}); float k = 0.; for (int i = 0; i < 8; i++) { vec2 q = (vec2(abs(p.x), p.y) - w[i].xy) / w[i].zw; k = max(k, 1. - smoothstep(.35, 1.1, length(q))); } return k; }
      // noise that goes over to its mean before it is finer than the pixel: the grain neither flickers nor ends at a set distance
      float grain(vec2 p, float size, vec2 px) { float k = clamp(1.6 - 1.7 * sqrt(px.x * px.y) / size, 0., 1.) * clamp(1.9 - max(px.x, px.y) / (size * 2.2), 0., 1.); return k <= 0. ? 0. : (vn(p / size) - .5) * k; }
      float tShine; float paint(vec2 p) { // p in yards: x along the field, y across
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
        float dst = length(vViewPosition), far = smoothstep(6., 45., dst); vec2 pxl = max(fwidth(vPl), vec2(1e-4)), ro = mat2(.86, .51, -.51, .86) * vPl; bool inside = abs(yd.x) < 60. && abs(yd.y) < 26.67;
        // the pile lies one way in one five-yard strip and the other way in the next, across the field: looked at along the lie it is pale, against it dark. That turns as one walks round
        vec3 toEye = normalize(cameraPosition - vec3(vPl.x, -1.08, -vPl.y)); vec2 across = vec2(-uFo.w, uFo.z), al = vec2(toEye.x, -toEye.z); float strip = inside ? sign(fract(yd.x / 10.) - .5) : .35, edge = inside ? smoothstep(0., .12 + 1.5 * pxl.x, abs(fract(yd.x / 5. + .5) - .5) * 5.) : 1., low = 1. - toEye.y;
        float lie = strip * edge * (.30 + 1.15 * dot(al, across)) * mix(.55, 1., low);
        // tufts, combed clumps, patches: what the picture of 1.2 m can not carry past a few steps
        float tuft = grain(vPl, .055, pxl) * .55 + grain(ro, .16, pxl) * .62 + grain(vPl * vec2(1., .8), .42, pxl) * .38 + grain(ro, 1.15, pxl) * .20, broad = vn(vPl * .11) * .6 + vn(ro * .31) * .4 - .5;
        vec3 turf = mix(t1 * vec3(.80, .82, .84) * mix(.75, 1.25, t2.g * 3.), vec3(.052, .088, .038) * (1.0 + 1.2 * t2.g), far);
        float scuff = smoothstep(.35, .8, vn(vPl * .5) * exp(-pow(abs(yd.y / 11.), 2.))), drill = worn_(yd) * smoothstep(.28, .62, vn(ro * .7) * .6 + vn(vPl * 2.3) * .4), bench = smoothstep(28.7, 30.5, abs(yd.y)) * step(abs(yd.x), 32.) * smoothstep(.25, .6, vn(vPl * .8)), worn = max(max(scuff, .9 * drill), .8 * bench);
        turf *= (1. + .27 * lie * (1. - .55 * worn)) * (1. + tuft * mix(.45, 1.15, far)) * (1. + .16 * broad); turf = mix(turf, turf.ggb * vec3(1.05, 1., .5), .16 * vn(vPl * .06 + 4.));
        turf = mix(turf, vec3(.100, .112, .064) * (1. + 1.3 * tuft), .34 * worn); turf = mix(turf, vec3(.030, .032, .026), .55 * worn * smoothstep(.66, .82, vn(vPl * 5.1)) * (1. - smoothstep(.1, .3, max(pxl.x, pxl.y)))); // trodden flat and paler, with crumb kicked up
        tShine = (.65 + .5 * lie) * (1. - .5 * worn) * (1. + 1.2 * tuft);
        float pw = paint(yd) * (.93 - .16 * vn(vPl * 3.)) * (1. - .45 * worn * vn(vPl * 1.7)) * (1. - .12 * smoothstep(.5, .8, vn(vPl * .45 + 9.))); vec3 white = vec3(.70, .71, .68) * mix(clamp(.35 + lum * 5.2, .3, 1.15), .95, far);
        if (abs(yd.x) > 62. || abs(yd.y) > 28.667) turf *= .9;
        diffuseColor.rgb = mix(turf, white, pw);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n reflectedLight.directSpecular *= .12; reflectedLight.indirectSpecular *= .35;
        #if NUM_DIR_LIGHTS > 0
        { vec3 vw = normalize(vViewPosition), up_ = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), ld = directionalLights[0].direction; float gz = pow(1. - saturate(dot(up_, vw)), 3.), fw = pow(saturate(.5 - .5 * dot(vw, ld) + .12), 2.), lit_ = dot(reflectedLight.directDiffuse, vec3(.333)) / max(dot(diffuseColor.rgb, vec3(.333)), .003); // smooth plastic blades: low towards the sun they shine pale, and light comes through them
          reflectedLight.directDiffuse += lit_ * (1. - pw) * tShine * (gz * fw * vec3(.105, .115, .070) + .22 * fw * diffuseColor.rgb * vec3(.9, 1.1, .5)); }
        #endif`);
  });
}
