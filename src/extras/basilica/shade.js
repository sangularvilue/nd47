// Surfaces and light of the Basilica interior. None of the campus lights reach these materials. Sky light, lamps and every bounce come
// from a baked volume (tools/basilica_bake.c); the low sun comes through a picture of the windows taken from the sun's direction
// (light.js), so every pane throws its own colour on the floor, the pews and the piers.
import * as THREE from 'three';

export const LIGHT = `
uniform sampler3D uGI; uniform vec3 uG0, uG1; uniform float uGS, uAmb;
uniform sampler2D uPane, uDepth; uniform mat4 uSunM; uniform vec3 uSunL, uSunC, uWho; uniform vec2 uPx;
vec3 giSide(vec3 q, float f) { vec3 a = texture(uGI, vec3((clamp(q.x, 0.008, 0.992) + f) / 6.0, q.yz)).rgb; return a * a; }
vec3 giAt(vec3 p, vec3 n) {
  vec3 q = (p + n * 0.32 - uG0) / uG1, w = n * n;
  vec3 e = (giSide(q, n.x > 0.0 ? 0.0 : 1.0) * w.x + giSide(q, n.y > 0.0 ? 2.0 : 3.0) * w.y + giSide(q, n.z > 0.0 ? 4.0 : 5.0) * w.z) * uGS;
  vec2 d = p.xz - uWho.xy; float h = max(0.0, p.y - uWho.z); e *= uAmb * pow(max(dot(e, vec3(0.33)), 0.004) / 0.45, -0.5); return e * (1.0 - 0.62 * exp(-dot(d, d) * 7.0) * exp(-h * 3.0));
}
float whoShadow(vec3 p) { // the visitor, as a soft capsule between p and the sun
  vec2 a = uWho.xy - p.xz, s = uSunL.xz; float t = dot(a, s) / dot(s, s); if (t < 0.0 || t > 14.0) return 1.0;
  float d = length(a - s * t), y = p.y + uSunL.y * t - uWho.z; return 1.0 - (1.0 - smoothstep(0.17, 0.27 + t * 0.012, d)) * smoothstep(1.86, 1.72, y);
}
vec3 paneAt(vec3 h, float bias) { vec3 c = texture(uPane, h.xy, bias).rgb; return c * c; }
vec3 sunAt(vec3 p) {
  vec3 h = (uSunM * vec4(p, 1.0)).xyz; if (h.x < 0.0 || h.x > 1.0 || h.y < 0.0 || h.y > 1.0) return vec3(0.0);
  vec3 c = paneAt(h, 1.4); if (max(c.r, max(c.g, c.b)) < 0.004) return vec3(0.0);
  float s = 0.0, z = h.z - 0.0011; vec2 o = uPx * 1.3;
  s += step(z, texture(uDepth, h.xy + vec2(o.x, o.y * 0.4)).r); s += step(z, texture(uDepth, h.xy + vec2(-o.x * 0.4, o.y)).r); s += step(z, texture(uDepth, h.xy + vec2(-o.x, -o.y * 0.4)).r); s += step(z, texture(uDepth, h.xy + vec2(o.x * 0.4, -o.y)).r);
  return s == 0.0 ? vec3(0.0) : c * uSunC * s * 0.25 * whoShadow(p);
}`;
export const NOISE = `
float h13(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float h12(vec2 p) { return h13(vec3(p, 3.7)); }
float n3(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y), mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p) { return n3(p) * 0.54 + n3(p * 2.1 + 7.0) * 0.29 + n3(p * 4.4 + 3.0) * 0.17; }`;

const PATTERN = `
varying vec3 vL, vN, vO; varying vec2 vQ; varying vec3 vT; varying vec4 vS; uniform sampler2D uPaint; uniform vec4 uAng[2]; uniform samplerCube uRoom; uniform float uRoomOn; uniform mat3 uToL;
${NOISE}${LIGHT}
float aa(float d) { return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0); }
float foil(vec2 p) { p = abs(p); if (p.y > p.x) p = p.yx; return length(p - vec2(0.17, 0.0)) - 0.135; }          // quatrefoil
float lily(vec2 p) { p.x = abs(p.x); float a = length((p - vec2(0.0, 0.05)) * vec2(2.6, 1.0)) - 0.27, b = max(length(p - vec2(0.16, 0.04)) - 0.12, -(length(p - vec2(0.19, -0.03)) - 0.1)), c = max(abs(p.y + 0.08) - 0.028, p.x - 0.15); return min(min(a, b), c); }
float star(vec2 p, float r) { float a = atan(p.y, p.x), k = abs(fract(a * 0.9549 + 0.25) - 0.5) * 2.0; return length(p) - r * mix(0.36, 1.0, pow(k, 1.6)); }
vec3 kAlb; float kRough, kMetal, kH;
void band(float y, float t, vec3 a, vec3 b, vec3 gold) { // painted border, y in 0..1 across it
  float e = min(y, 1.0 - y); vec2 q = vec2(fract(t * 3.4) - 0.5, (y - 0.5) * 1.15); vec3 c = mix(a, b, aa(foil(q) - 0.02)); c = mix(c, gold, aa(abs(foil(q)) - 0.022));
  float g = max(aa(e - 0.13) * (1.0 - aa(e - 0.05)), 0.0); c = mix(c, gold, g); kAlb = c; kMetal = max(kMetal, g * 0.8); kRough = mix(kRough, 0.4, g);
}
void surface(vec3 n) {
  float k = floor(vS.x + 0.5); kAlb = vT; kRough = vS.y / 255.0; kMetal = vS.z / 255.0; kH = 0.0; vec3 p = vL;
  if (k == 1.0) { // plaster, lined out as ashlar and stencilled
    float t = dot(p.xz, vec2(-n.z, n.x)), y = p.y, m = fb(p * 1.3), f = n3(p * 23.0);
    kAlb *= 0.84 + 0.3 * m; kAlb = mix(kAlb, kAlb * vec3(0.93, 0.86, 0.76), smoothstep(0.55, 0.8, fb(p * 0.45 + 9.0))); kH = f * 0.0006;
    vec3 gold = vec3(0.62, 0.40, 0.12), red = vec3(0.24, 0.035, 0.03), blue = vec3(0.03, 0.07, 0.19);
    if (y < 2.32) { vec2 q = vec2(t, y - 0.9) / 0.34; q += vec2(floor(q.y) * 0.5, 0.0); vec2 c = fract(q) - 0.5; kAlb = vec3(0.19, 0.062, 0.042) * (0.8 + 0.4 * m); float d = lily(c * 1.02); kAlb = mix(kAlb, vec3(0.42, 0.25, 0.09), aa(d) * 0.85); kRough = 0.6; if (y < 1.2) kAlb = vec3(0.075, 0.05, 0.04) * (0.7 + 0.6 * m); }
    else if (y < 2.56) band((y - 2.32) / 0.24, t, blue, red, gold);
    else if (y > 8.42 && y < 8.74) band((y - 8.42) / 0.32, t * 0.8, red, blue, gold);
    else { vec2 q = vec2(t / 0.92, (y - 2.6) / 0.46); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 g = fract(q); float l = min(min(g.x, 1.0 - g.x) * 0.92, min(g.y, 1.0 - g.y) * 0.46); kAlb *= 0.93 + 0.12 * h12(floor(q)); kAlb = mix(kAlb, vec3(0.30, 0.12, 0.07), aa(l - 0.0045) * 0.6);
      if (y > 9.0) { vec2 c = (g - 0.5) * vec2(0.92, 0.46) / 0.36; float s = lily(c); kAlb = mix(kAlb, mod(floor(q.x) + floor(q.y), 2.0) < 1.0 ? red : vec3(0.40, 0.24, 0.07), aa(s) * 0.62); } }
  } else if (k == 2.0) { // columns painted as marble
    vec3 q = vO * vec3(5.0, 1.6, 5.0); float w = fb(q + fb(q * 1.7) * 2.2), v = abs(fb(q * 1.3 + w * 1.6 + 5.0) - 0.5);
    kAlb *= 0.62 + 0.75 * w; kAlb = mix(kAlb, vec3(0.55, 0.42, 0.28), smoothstep(0.045, 0.0, v) * 0.55); kAlb = mix(kAlb, vec3(0.07, 0.035, 0.02), smoothstep(0.6, 0.78, w) * 0.5); kRough += 0.1 * n3(p * 9.0);
  } else if (k == 3.0 || k == 4.0) { // vault webs
    vec2 u = vQ; float lr = vT.r * 10.0, lq = vT.g * 10.0, e = (1.0 - vS.w / 255.0) * u.y * lq / lr, m = fb(vec3(u * 1.7, lr)); vec3 gold = vec3(0.90, 0.60, 0.20);
    if (k == 3.0) {
      kAlb = mix(vec3(0.014, 0.045, 0.19), vec3(0.035, 0.105, 0.34), m) * (0.9 + 0.2 * n3(vec3(u * 14.0, 1.0)));
      vec2 q = u / 0.46, c = floor(q), j = vec2(h12(c), h12(c + 31.0)) - 0.5; float b = h12(c + 77.0), d = star(fract(q) - 0.5 - j * 0.42, 0.13 + 0.12 * b), s = aa(d);
      kAlb = mix(kAlb, gold * (0.8 + 0.4 * b), s); kMetal = s * 0.85; kRough = mix(0.72, 0.34, s);
      if (vT.b > 0.5) { bool wide = lq > lr; vec2 sz = wide ? vec2(1.75, 1.27) : vec2(1.55, 1.13), ce = wide ? vec2(1.85, lr * 0.69) : vec2(0.92, lr * 0.70); float sd = u.x > 0.0 ? 1.0 : -1.0; vec2 a = (u - vec2(ce.x * sd, ce.y)) / sz;
        a = vec2(a.x, -a.y) + 0.5; vec2 da = dFdx(u) / sz, db = dFdy(u) / sz; if (a.x > 0.0 && a.x < 1.0 && a.y > 0.0 && a.y < 1.0) { vec4 r = sd > 0.0 ? uAng[1] : uAng[0]; vec2 S = r.zw - r.xy; vec4 g = textureGrad(uPaint, r.xy + a * S, vec2(da.x, -da.y) * S, vec2(db.x, -db.y) * S); float o = smoothstep(0.2, 0.8, g.a); kAlb = mix(kAlb, g.rgb * 1.25, o); kMetal *= 1.0 - o; kRough = mix(kRough, 0.7, o); } }
    } else {
      vec2 q = u / 0.62; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 c = fract(q) - 0.5; float d = abs(length(c) - 0.40), l = lily(c * 1.35); kAlb = gold * (0.72 + 0.4 * m); kMetal = 0.9; kRough = 0.36 + 0.2 * n3(vec3(u * 9.0, 2.0));
      float ink = max(aa(d - 0.02), aa(l)); kAlb = mix(kAlb, (mod(floor(q.x) + floor(q.y), 2.0) < 1.0 ? vec3(0.22, 0.03, 0.025) : vec3(0.03, 0.07, 0.17)), ink * 0.85); kMetal *= 1.0 - ink * 0.9; kH = (1.0 - ink) * 0.002;
    }
    if (e < 0.30 && u.y > 0.3) { float t = u.y * 2.6; vec3 c = vec3(0.23, 0.035, 0.028); float g = max(aa(abs(e - 0.28) - 0.016), aa(abs(e - 0.17) - 0.012)); vec2 z = vec2(fract(t) - 0.5, (e - 0.225) * 9.0); g = max(g, aa(length(z * vec2(1.0, 0.5)) - 0.18) * step(0.18, e)); c = mix(c, vec3(0.50, 0.40, 0.25), step(e, 0.17)); c = mix(c, gold, g); kAlb = c * (0.85 + 0.3 * m); kMetal = g * 0.85; kRough = mix(0.7, 0.35, g); }
  } else if (k == 5.0) { // slate-coloured porcelain
    vec2 q = p.xz / 0.254, c = floor(q), g = fract(q), w = fwidth(q); float l = min(min(g.x, 1.0 - g.x), min(g.y, 1.0 - g.y)), far = clamp(1.0 - max(w.x, w.y) * 1.3, 0.0, 1.0), r = h12(c), j = aa(l - 0.011) * far;
    vec3 cl = fb(vec3(p.xz * 3.0, r * 40.0)) * vec3(0.05) + mix(vec3(0.060, 0.068, 0.076), vec3(0.098, 0.103, 0.104), r); float ax = abs(p.x); bool nave = p.z > 6.0 && p.z < 42.0;
    if (nave && (ax < 0.92 && ax > 0.66)) cl *= 0.55; if (nave && ax < 0.66 && mod(c.x + c.y, 2.0) < 1.0) cl *= 1.5;
    kAlb = mix(cl * 1.7, vec3(0.08, 0.076, 0.07), j); kRough = mix(0.21 + 0.14 * r + 0.1 * n3(vec3(p.xz * 7.0, 1.0)), 0.8, j); kH = -j * 0.0012 + r * 0.0002;
  } else if (k == 6.0) { // wood
    vec3 s = abs(vO.x) > 0.0 ? vec3(vO.y * 42.0, vO.x * 1.7, vO.z * 42.0) : vec3(vO * 9.0); if (vS.w > 0.0) s = s.yxz; float a = fb(s), r = n3(vec3(s.x * 0.18, s.y * 0.7, s.z * 0.18));
    kAlb *= 0.55 + 0.7 * a + 0.25 * (r - 0.5); kRough += 0.16 * (a - 0.5) + 0.12 * n3(p * 6.0); kH = a * 0.0007;
  } else if (k == 7.0) { kRough *= 0.8 + 0.55 * fb(vO * 7.0 + p * 0.3); kAlb *= 0.82 + 0.26 * n3(vO * 17.0); }
  else if (k == 8.0) { float w = fb(p * 1.6), v = abs(fb(p * 2.4 + w * 2.0) - 0.5); kAlb *= 0.9 + 0.14 * w; kAlb = mix(kAlb, vec3(0.45, 0.43, 0.42), smoothstep(0.05, 0.0, v) * 0.35); }
  else if (k == 9.0) { kAlb = texture(uPaint, vQ).rgb; }
  else if (k == 10.0) { float s = step(0.5, fract(vQ.x * 0.5)); kAlb = mix(vec3(0.42, 0.02, 0.03), vec3(0.62, 0.38, 0.06), s); }
  else if (k == 12.0) { float m = fb(p * 5.0); kAlb *= 0.82 + 0.3 * m; float g = smoothstep(0.150, 0.165, vQ.y), r = smoothstep(0.052, 0.056, vQ.y) - smoothstep(0.078, 0.082, vQ.y); kAlb = mix(kAlb, vec3(0.30, 0.05, 0.035), r * 0.8); kAlb = mix(kAlb, vec3(0.86, 0.58, 0.20), g); kMetal = max(kMetal, g * 0.9); kRough = mix(kRough, 0.33 + 0.1 * m, g); }
  else kAlb *= 0.88 + 0.24 * fb(p * 3.0 + vO);
}
vec3 roomSpec(vec3 r, vec3 p, float rough, vec3 n) { // one picture of the nave, box-projected, dimmed to the light where we stand
  if (uRoomOn < 0.5) return giAt(p, normalize(mix(n, r, 0.6))) * 0.3183; vec3 lo = vec3(-9.3, 0.9, -11.0), hi = vec3(9.3, 17.0, 42.0), c = vec3(0.0, 4.2, 25.0); vec3 q = clamp(p, lo + 0.05, hi - 0.05);
  vec3 a = (hi - q) / r, b = (lo - q) / r, m = max(a, b); float t = min(m.x, min(m.y, m.z)); vec3 d = q + r * t - c, e = textureLod(uRoom, vec3(d.x, d.y, d.z), rough * 6.5).rgb;
  vec3 here = giAt(p, r) , there = giAt(c, r); float s = clamp(dot(here, vec3(0.33)) / dot(there, vec3(0.33)), 0.08, 2.5); return min(e, vec3(9.0)) * mix(1.0, s, 0.75);
}`;

export function solid(U, { side = THREE.FrontSide, grain = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ side });
  m.userData.installed = true; // the campus lighting pass must leave these alone
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC, aP; varying vec3 vL, vN, vO, vT; varying vec2 vQ; varying vec4 vS;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vO = position; vQ = uv; vT = aC.rgb * aC.rgb; vS = aP; ${grain ? 'vS.w = 0.0;' : 'if (vS.x == 6.0) vS.w = 255.0;'}
        #ifdef USE_INSTANCING
          vL = (instanceMatrix * vec4(position, 1.0)).xyz; vN = mat3(instanceMatrix) * normal;
        #else
          vL = position; vN = normal;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PATTERN.replace('uniform mat3 uToL;', 'uniform mat3 uToL; uniform vec3 uSunW;'))
      .replace('#include <color_fragment>', 'vec3 gN = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); surface(gN); diffuseColor.rgb = kAlb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(kRough, 0.06, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kMetal;')
      .replace('#include <normal_fragment_maps>', `if (kH != 0.0) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1), dx = dFdx(kH), dy = dFdy(kH); normal = normalize(abs(dt) * normal - sign(dt) * clamp(1.0 - length(vViewPosition) * 0.06, 0.0, 1.0) * (dx * r1 + dy * r2)); }`)
      .replace('#include <lights_fragment_begin>', `
        vec3 geometryPosition = -vViewPosition, geometryNormal = normal, geometryViewDir = normalize(vViewPosition), geometryClearcoatNormal = vec3(0.0); IncidentLight directLight;
        { vec3 s = sunAt(vL + gN * 0.02); if (s.r + s.g + s.b > 0.0) { directLight.color = s; directLight.direction = normalize((viewMatrix * vec4(uSunW, 0.0)).xyz); directLight.visible = true; RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); } }
        vec3 iblIrradiance = vec3(0.0), clearcoatRadiance = vec3(0.0), irradiance = giAt(vL, gN), radiance = vec3(0.0);`)
      .replace('#include <lights_fragment_maps>', `{ vec3 r = reflect(-geometryViewDir, normal); r = normalize(mix(r, normal, material.roughness * material.roughness)); radiance = roomSpec(uToL * inverseTransformDirection(r, viewMatrix), vL, material.roughness, gN); }`)
      .replace('#include <emissivemap_fragment>', 'if (vS.x == 11.0) totalEmissiveRadiance += vec3(0.5, 0.26, 0.09) * 0.5;');
  };
  m.customProgramCacheKey = () => 'bas-solid' + grain; return m;
}

export function glassMat(U, atlas) { // the windows seen from inside: colour, uneven old glass, and the low sun behind the western ones
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uMap: { value: atlas } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 aG; varying vec2 vU, vA; varying vec3 vW, vL; void main() { vU = uv; vA = aG; vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vU, vA; varying vec3 vW, vL; uniform sampler2D uMap; uniform vec3 uSunW;
${NOISE}
void main() {
#include <logdepthbuf_fragment>
  vec3 c = texture2D(uMap, vU).rgb; float l = dot(c, vec3(0.3, 0.59, 0.11)); vec3 v = normalize(vW - cameraPosition);
  c = mix(vec3(l), c, 1.25); c = max(c, 0.0); float s = max(0.0, dot(v, uSunW)); float old = 0.82 + 0.3 * n3(vL * 5.0) + 0.12 * n3(vL * 31.0);
  float up = mix(0.75, 1.1, smoothstep(2.0, 12.0, vL.y)); float k = mix(1.5 * up, 3.0 * up + 9.0 * pow(s, 24.0) + 3.0 * pow(s, 5.0), vA.y);
  gl_FragColor = vec4(c * k * vA.x * old + 0.004, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}
export function glowMat(U, kind) { // 0 lamp glass, 1 votive cups, 2 flames
  return new THREE.ShaderMaterial({ uniforms: U, transparent: kind === 2, blending: kind === 2 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: kind !== 2, defines: { KIND: kind }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aT; varying vec3 vO, vNv; varying vec2 vU; varying float vT; uniform float uTime;
void main() { vO = position; vU = uv; vT = aT; vec4 m = instanceMatrix * vec4(position, 1.0);
#if KIND == 2
  float f = uTime * 6.0 + aT * 41.0; vec4 v = viewMatrix * modelMatrix * vec4(instanceMatrix[3].xyz, 1.0); vec2 q = position.xy * vec2(0.055, 0.12) * (0.92 + 0.1 * sin(f) * sin(f * 0.37)); q.x += (uv.y * uv.y) * 0.010 * sin(f * 0.8 + aT * 9.0); v.xy += q; vNv = vec3(0.0, 0.0, 1.0); gl_Position = projectionMatrix * v;
#else
  vNv = normalize(normalMatrix * (mat3(instanceMatrix) * normal)); gl_Position = projectionMatrix * modelViewMatrix * m;
#endif
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vO, vNv; varying vec2 vU; varying float vT; uniform float uTime;
void main() {
#include <logdepthbuf_fragment>
  float fl = 0.88 + 0.08 * sin(uTime * 7.0 + vT * 40.0) + 0.06 * sin(uTime * 11.3 + vT * 91.0); vec3 c; float a = 1.0;
#if KIND == 0
  float g = exp(-pow((vO.y - 0.48) * 4.5, 2.0)); c = vec3(1.0, 0.60, 0.24) * (0.8 + 4.2 * g * pow(max(vNv.z, 0.0), 1.5));
#elif KIND == 1
  vec3 t = vT > 0.5 ? vec3(1.0, 0.045, 0.03) : vec3(0.05, 0.16, 1.0); float g = exp(-pow((vO.y - 0.024) * 38.0, 2.0)); c = t * (0.22 + 2.6 * g * fl) + vec3(1.0, 0.5, 0.15) * pow(g, 6.0) * 1.3 * fl;
#else
  vec2 q = vU * 2.0 - 1.0; float w = 0.62 * sqrt(max(0.0, 1.0 - vU.y)) * smoothstep(0.0, 0.22, vU.y), d = abs(q.x) / max(w, 1e-3); a = smoothstep(1.0, 0.25, d) * smoothstep(0.02, 0.12, vU.y); c = mix(vec3(1.0, 0.36, 0.07), vec3(1.0, 0.82, 0.45), smoothstep(0.9, 0.1, d)) * 9.0 * fl * a * mix(vec3(0.3, 0.4, 1.0), vec3(1.0), smoothstep(0.02, 0.3, vU.y));
#endif
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}
