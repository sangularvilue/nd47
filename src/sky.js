// Sky: a single-scattering atmosphere computed once on the GPU, a baked deck of sunlit cumulus and cirrus (tools/sky) that the wind carries (src/clouds.js), a real sun disc,
// and an environment map that also knows the ground and the tree line, so glass and water reflect a landscape instead of more sky.
import * as THREE from 'three';
import { sunLight } from './sun.js';
import { filmImage } from './level.js';
import { CLOUDS, slideClouds } from './clouds.js';

// `direct` lights the scene; `intensity` is what the air and the clouds scatter (held lower so sky and shafts do not wash out).
// `sky` lifts the computed air to what a real clear sky gives: about a sixth of the light of the direct sun on open ground
const AT = sunLight();
export const SUN = { intensity: 4.4, direct: AT.strength, sky: 2.15, color: new THREE.Color().setRGB(...AT.color) };

const LUT_FRAG = `
  varying vec2 vUv; uniform vec3 uSun;
  const float R = 6360e3, A = 6420e3; const vec3 bR = vec3(5.8e-6, 13.5e-6, 33.1e-6), bO = vec3(0.65e-6, 1.881e-6, 0.085e-6); const float bM = 7.0e-6;
  float hit(vec3 o, vec3 d, float r) { float b = dot(o, d), c = dot(o, o) - r * r; return -b + sqrt(max(b * b - c, 0.0)); }
  vec3 dens(float h) { return vec3(exp(-h / 8000.0), exp(-h / 1200.0), max(0.0, 1.0 - abs(h - 25000.0) / 15000.0)); }
  vec3 ext(vec3 od) { return exp(-(bR * od.x + bM * 1.1 * od.y + bO * od.z)); }
  void main() {
    float az = vUv.x * 6.2831853, el = vUv.y * vUv.y * 1.5707963;
    vec3 d = vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az)), o = vec3(0.0, R + 250.0, 0.0), od = vec3(0.0), sr = vec3(0.0), sm = vec3(0.0), sa = vec3(0.0);
    float T = hit(o, d, A), prev = 0.0;
    for (int i = 0; i < 32; i++) {
      float x = (float(i) + 1.0) / 32.0, t = T * x * x, st = t - prev; vec3 p = o + d * (prev + st * 0.5); prev = t;
      float h = length(p) - R; vec3 q = dens(h) * st; od += q * 0.5;
      float L = hit(p, uSun, A); vec3 ol = vec3(0.0); float pl = 0.0;
      for (int k = 0; k < 10; k++) { float y = (float(k) + 1.0) / 10.0, l = L * y * y, sl = l - pl; vec3 e = p + uSun * (pl + sl * 0.5); pl = l; ol += dens(length(e) - R) * sl; }
      vec3 a = ext(od), s = a * ext(ol); sr += s * q.x; sm += s * q.y;
      sa += a * q.x * mix(ext(ol * 0.35), vec3(1.0), 0.25); // light scattered more than once
      od += q * 0.5;
    }
    float mu = dot(d, uSun), g = 0.78, pr = 0.0596831 * (1.0 + mu * mu), pm = 0.1193662 * (1.0 - g * g) * (1.0 + mu * mu) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
    vec3 c = ${(6.4 * SUN.sky).toFixed(3)} * (sr * bR * pr + sm * bM * pm + sa * bR * 0.030) + vec3(0.060, 0.078, 0.102); // the last part: thin high haze, light scattered many times over
    // What a clear, dry October sky has and one round of scattering leaves out: a deep blue overhead, away from the sun, and a pale cool band at the horizon.
    // The light it sends to open ground stays the same (tools/light/sky.json was traced with it): 1.1545 makes up for what the darker top loses
    float Y = dot(c, vec3(0.25, 0.55, 0.20)), up = max(d.y, 0.0), sunward = smoothstep(0.55, 0.97, mu), low = 1.0 - smoothstep(0.0, 0.34, up);
    c = Y + (c - Y) * (1.0 + 0.38 * (1.0 - sunward)); c += (Y * vec3(0.70, 1.0, 1.62) - c) * 0.88 * low * (1.0 - 0.55 * sunward);
    c = 1.1545 * max(c, vec3(Y * 0.12)) * (1.0 - 0.26 * smoothstep(0.12, 0.70, up) * (1.0 - sunward)) * (1.0 - 0.10 * low);
    c *= mix(vec3(1.0), vec3(0.68, 0.73, 0.93), clamp((c.b / max(c.r, 1e-4) - 1.15) * 2.0, 0.0, 1.0)); // a dry October blue, deeper and less cyan than one round of scattering gives
    gl_FragColor = vec4(c, 1.0);
  }`;

// Shared by the dome, the environment map and the haze
export const SKY_GLSL = `
  uniform sampler2D uLut; uniform sampler2D uClouds; uniform vec3 uSkySun; uniform vec3 uSunRad; uniform vec3 uAmb, uCloudSun; uniform float uHasClouds; uniform vec4 uSlideA, uSlideB;
  vec2 skyUv(vec3 d) { return vec2(atan(d.x, d.z) / 6.2831853 + 0.5, sqrt(asin(clamp(d.y, 0.0, 1.0)) / 1.5707963)); }
  vec3 skyGradient(vec3 d) { vec2 u = skyUv(d); return texture2D(uLut, vec2(u.x - 0.5, clamp(u.y, 0.03, 0.996))).rgb; }
  // the deck as it stood when it was baked, looked up where the wind has it now: all layers slide on a plane 1.6 km up
  vec3 deck(vec3 d, vec2 off) { d = normalize(vec3(d.x * 1600.0 - off.x * d.y, d.y * 1600.0, d.z * 1600.0 - off.y * d.y)); vec2 u = skyUv(d); u.x -= 0.5; float v = clamp(u.y, 0.002, 0.998) / 3.0; return vec3(texture2D(uClouds, vec2(u.x, v + 2.0 / 3.0)).r, texture2D(uClouds, vec2(u.x, v + 1.0 / 3.0)).r, texture2D(uClouds, vec2(u.x, v)).r); }
  vec3 cloudLayers(vec3 d) { vec3 a = deck(d, uSlideA.xy); if (uSlideB.w > 0.0) { a = mix(a, deck(d, uSlideB.xy), uSlideB.w); } return a; }
  vec3 skyColor(vec3 d, float disc) {
    vec3 c = skyGradient(d); float mu = dot(d, uSkySun);
    c += uSunRad * (0.030 * pow(max(mu, 0.0), 260.0) + 0.30 * exp(-(1.0 - mu) * 6500.0)) * disc;      // aureole
    c += uSunRad * 34.0 * smoothstep(0.9999820, 0.9999885, mu) * disc;                                  // the disc itself, 0.53 deg across
    if (uHasClouds > 0.5 && d.y > 0.004) { vec3 k = cloudLayers(d); float f = smoothstep(0.004, 0.06, d.y); k *= vec3(sqrt(f), sqrt(f), f); c = c * (1.0 - k.z) + uCloudSun * 2.5 * k.x * k.x / (1.0 + 2.4 * k.x * k.x) + uAmb * k.y * k.y; }
    return c;
  }`;

export function makeSky(scene, renderer, sunDir, { clouds: cloudUrl = null } = {}) {
  const sunRad = new THREE.Vector3(SUN.color.r, SUN.color.g, SUN.color.b).multiplyScalar(SUN.intensity);
  // --- the clear sky, once
  const lutRT = new THREE.WebGLRenderTarget(256, 128, { type: THREE.HalfFloatType, depthBuffer: false });
  lutRT.texture.wrapS = THREE.RepeatWrapping;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uSun: { value: sunDir.clone() } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: LUT_FRAG }));
  quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); renderer.setRenderTarget(lutRT); renderer.render(qs, new THREE.Camera()); renderer.setRenderTarget(null);

  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const shared = { uLut: { value: lutRT.texture }, uClouds: { value: blank }, uSkySun: { value: sunDir.clone() }, uSunRad: { value: sunRad }, uAmb: { value: new THREE.Vector3(0.26, 0.37, 0.55) }, uCloudSun: { value: new THREE.Vector3(0.95, 1, 1.13).multiplyScalar(0.8 * sunRad.dot(new THREE.Vector3(0.3, 0.5, 0.2))).addScaledVector(sunRad, 0.2) }, // light bounced about inside a cloud loses most of the sun's yellow
    uHasClouds: { value: 0 }, ...CLOUDS.u };

  const dome = (env) => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: shared,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99998; }',
    fragmentShader: SKY_GLSL + `
      varying vec3 vDir;
      ${env ? `float tl(float a) { return 0.5 + 0.22 * sin(a * 7.0) + 0.14 * sin(a * 17.0 + 1.3) + 0.1 * sin(a * 41.0 + 0.4); }` : ''}
      void main() {
        vec3 d = normalize(vDir);
        ${env ? `
        vec3 c = skyColor(vec3(d.x, max(d.y, 0.0), d.z), 0.0);
        c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))), 0.1);
        // lawns and walks in sun and shade, darker toward the foot of the trees; the tree line stands about 6 degrees high
        float az = atan(d.x, d.z), side = 0.5 - 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSkySun.xz));
        vec3 ground = mix(vec3(0.050, 0.056, 0.022), vec3(0.085, 0.082, 0.050), smoothstep(-0.25, -0.9, d.y));
        vec3 trees = mix(vec3(0.020, 0.020, 0.014), vec3(0.125, 0.075, 0.030), side);
        c = mix(c, trees, smoothstep(0.02, -0.02, d.y - 0.115 * tl(az)));
        c = mix(c, ground, smoothstep(0.0, -0.05, d.y));` : 'vec3 c = skyColor(d, 1.0);'}
        gl_FragColor = vec4(c, 1.0);
        ${env ? '' : '#include <tonemapping_fragment>\n #include <colorspace_fragment>'}
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(7000, 48, 24), dome(false));
  sky.frustumCulled = false; sky.renderOrder = 1000; scene.add(sky); // after the opaque scene: hidden sky costs nothing
  sky.onBeforeRender = (r, s, cam) => { sky.position.setFromMatrixPosition(cam.matrixWorld); sky.updateMatrixWorld(); };

  // --- what everything reflects
  const pmrem = new THREE.PMREMGenerator(renderer);
  const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), dome(true)));
  let envRT = null; const out = { sky, shared, env: null, lut: lutRT.texture };
  const bakeEnv = () => { const n = pmrem.fromScene(es, 0, 0.1, 1000); out.env = n.texture; scene.environment = n.texture; envRT?.dispose(); envRT = n; };
  bakeEnv();
  const show = (t) => { t.format = THREE.RedFormat; t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; shared.uClouds.value = t; shared.uHasClouds.value = 1; bakeEnv(); pmrem.dispose(); /* its working copy is as large as the result */ };
  out.ready = !cloudUrl ? Promise.resolve() : filmImage('clouds.webp', 'flipY').then((b) => { if (b) { const t = new THREE.Texture(b); t.flipY = false; show(t); return; } return new Promise((res) => new THREE.TextureLoader().load(cloudUrl, (t) => { show(t); res(); }, undefined, () => res())); });
  let time = 0;
  out.update = (dt) => { time += dt; slideClouds(time); };
  return out;
}
