// Depth-based atmosphere (post effect): exponential height fog coloured by the sky behind it, plus the marched shafts of src/volume.js.
// Works with the logarithmic depth buffer: w = 2^(depth·log2(far+1)) − 1 is the view distance along the axis.
import * as THREE from 'three';
import { Effect, EffectAttribute } from 'postprocessing';
import { SUN } from './sky.js';

export class AtmosphereEffect extends Effect {
  constructor(camera, sunDir, { density = 0.00045, falloff = 80, groundY = 0, lut = null, volume = null, lakes = null } = {}) {
    super('AtmosphereEffect', `
      uniform mat4 uProjInv; uniform mat4 uCamWorld; uniform vec3 uCamPos; uniform vec3 uSun; uniform float uFar;
      uniform float uDensity; uniform float uFalloff; uniform vec3 uSunRad; uniform float uGround; uniform float uShafts; uniform float uCloud; uniform float uBeams; uniform sampler2D uLut; uniform sampler2D uVol; uniform vec2 uVolRes; uniform vec4 uSunAt; uniform float uRim;
      #ifdef LAKES
      uniform vec4 uLakes[2]; uniform float uLakeAir;
      #endif
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        float rawD = texture2D(depthBuffer, uv).r; // raw log depth (the passed depth is linearised for perspective buffers)
        float w = exp2(rawD * log2(uFar + 1.0)) - 1.0;
        vec4 vd = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 dv = normalize(vd.xyz / vd.w);
        vec3 dir = normalize((uCamWorld * vec4(dv, 0.0)).xyz);
        float dist = w / max(-dv.z, 1e-3), on = step(1e-6, uDensity);
        // haze takes the colour of the low sky in the same direction: gold toward the sun, blue-grey away from it
        float az = atan(dir.x, dir.z) / 6.2831853; vec3 low = texture2D(uLut, vec2(az, 0.21)).rgb; low /= 1.0 + 0.9 * dot(low, vec3(0.3333));
        float mu = dot(dir, uSun); vec3 c = inputColor.rgb, haze = mix(low, vec3(dot(low, vec3(0.3333))), 0.25) * 0.75;
        // the air in front of the land is bluer than the sky behind it, most of all in the middle distance and away from the sun
        float sw = smoothstep(0.3, 0.95, mu); vec3 farAir = haze * mix(vec3(0.93, 1.01, 1.11), vec3(1.0, 1.01, 1.03), sw);
        // from high up the far land melts into the sky just above it instead of ending in a blue strip: by height of the eye, or uRim = 1 for the film
        float rimK = max(uRim, smoothstep(4.0, 34.0, uCamPos.y - uGround)); vec3 rimSky = texture2D(uLut, vec2(az, 0.12)).rgb, rim = mix(haze, rimSky, rimK); farAir = mix(farAir, rim, rimK);
        if (rawD > 0.99999) c = dir.y < -0.0004 && on > 0.0 ? rimSky : mix(c, rim, 0.35 * exp(-max(dir.y, 0.0) * 16.0) * on); // below it, where the land ends, the same sky: no blue line
        else {
          // integral of d0·exp(−(y−g)/H) along the ray
          float h0 = uCamPos.y - uGround, dy = dir.y * dist, e0 = exp(-h0 / uFalloff);
          float od = abs(dy) > 0.01 ? uDensity * uFalloff * e0 * (1.0 - exp(-dy / uFalloff)) / dir.y : uDensity * e0 * dist;
          od += (max(dist - 200.0, 0.0) * 0.00012 + pow(abs(dist / 9000.0), 2.0)) * on; // aerosol: the far country goes blue step by step, and is gone at the horizon
          // moisture and dust from lawns, trees and lakes stay low: a layer some thirty metres deep that shows between one row of crowns and the next
          float e1 = exp(-max(h0, 0.0) / LAYER), low1 = abs(dy) > 0.01 ? LAYER * e1 * (1.0 - exp(-dy / LAYER)) / dir.y : e1 * dist;
          od += 0.00020 * max(low1, 0.0) * smoothstep(120.0, 500.0, dist) * on;
          #ifdef LAKES
          // moist air over the two lakes: thickest where the middle of the look lies over the water, gone a few hundred metres from it
          if (uLakeAir > 0.0) { vec2 m = uCamPos.xz + dir.xz * min(dist, 700.0) * 0.5; vec2 a = (m - uLakes[0].xy) * uLakes[0].zw, b = (m - uLakes[1].xy) * uLakes[1].zw; od += uLakeAir * max(low1, 0.0) * min(exp(-dot(a, a)) + exp(-dot(b, b)), 1.0) * smoothstep(15.0, 160.0, dist) * on; }
          #endif
          vec3 veil = 1.0 - exp(-max(od, 0.0) * vec3(0.82, 1.0, 1.26)); // small particles: blue comes in first, red gets through longest
          c = mix(c, mix(haze * mix(vec3(0.70, 0.88, 1.12), vec3(1.02, 0.96, 0.88), sw), farAir, smoothstep(2000.0 - 1500.0 * rimK, 12000.0 - 8500.0 * rimK, dist)), veil); c = mix(c, rimSky, smoothstep(2500.0, 9000.0, dist) * veil.g * on); // the last kilometres melt into the sky from any height
        }
        if (uShafts > 0.0) {
          // four nearest marched texels, weighted by position and by how well their depth agrees with this pixel
          vec2 g = uv * uVolRes - 0.5, b = floor(g), f = g - b; vec2 s = vec2(0.0); float k = 0.0;
          for (int i = 0; i < 4; i++) { vec2 o = vec2(mod(float(i), 2.0), floor(float(i) * 0.5)); vec3 q = texture2D(uVol, (b + o + 0.5) / uVolRes).rgb;
            float a = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y), r = (a + 0.02) / (1.0 + 24.0 * abs(q.g - min(w, 60000.0)) / (min(w, 60000.0) + 0.5)); s += q.rb * r; k += r; }
          s /= k;
          // the even glow round the sun is no shaft: what counts is where a line from the sun is brighter than its neighbours
          float even = s.x; s.x *= 0.22; // shafts, but no milk between them: against the sun a dark crown keeps its darks (photographs: 15 to 21 of 255)
          if (uSunAt.w > 0.0 && uBeams > 0.0) { vec2 a = vec2(uSunAt.z, 1.0), e = (uv - uSunAt.xy) * a; float m = 0.0, mx = 0.02 * s.x, n = 0.02;
            // a gap between leaves is no slit: the sun is a disc and the crown moves, so a shaft has soft edges; and one that would stand upright below the sun reads as a curtain, not as light, so it stays faint
            float raw = s.y, lit = 0.3 * even, by = 0.3; s.y *= 0.3;
            for (int k = -3; k <= 3; k++) { if (k == 0) continue; float z = 0.024 * float(k), h = 0.3 * exp(-0.22 * float(k * k)); vec3 t = texture2D(uVol, uSunAt.xy + vec2(e.x - z * e.y, z * e.x + e.y) / a).rgb; float g = h * smoothstep(0.35, 0.8, t.g / max(min(w, 60000.0), 0.1)); s.y += h * t.b; lit += g * t.r; by += g; }
            lit /= by; s.y /= 0.3 + 0.6 * (exp(-0.22) + exp(-0.88) + exp(-1.98)); float lean = e.x / max(length(e), 1e-4), fan = 1.0 - 0.88 * exp(-lean * lean * 22.0) * smoothstep(0.0, 0.12, -e.y);
            for (int i = 1; i <= 4; i++) { float q = 0.035 * float(i * i) * 0.7 + 0.03, co = cos(q), si = sin(q); for (int k = -1; k <= 1; k += 2) { float z = si * float(k); vec3 t = texture2D(uVol, uSunAt.xy + vec2(co * e.x - z * e.y, z * e.x + co * e.y) / a).rgb; m += t.b; float g = smoothstep(0.35, 0.8, t.g / max(min(w, 60000.0), 0.1)); mx += t.r * g; n += g; } }
            s.x += fan * min(1.7 * max(lit - mx / n, 0.0), 0.5 * lit + 0.02) * uSunAt.w; // no beam is a curtain
            s.y = (/* the even part was the milk over every crown against the sun */ 0.025 * min(1.0, 0.4 / max(uBeams, 0.01)) * raw + /* stronger beams, but no more of the even glow */ 1.5 * fan * max(s.y - m * 0.125, 0.0)) * (1.0 - exp(-min(w, 400.0) / 26.0)); }
          float gg = 0.64, hg = 0.0795775 * (1.0 - gg * gg) / pow(1.0 + gg * gg - 2.0 * gg * mu, 1.5);
          c = c * (1.0 - min(s.x, 0.8) * 0.5) + uSunRad * vec3(1.0, 0.9, 0.74) * (s.x * uShafts * uCloud * (hg + 0.010) + s.y * uBeams);
        }
        outputColor = vec4(c, inputColor.a);
      }`, {
      attributes: EffectAttribute.DEPTH, defines: new Map([['LAYER', '32.0'], ...(lakes ? [['LAKES', '1']] : [])]),
      uniforms: new Map([
        ['uProjInv', new THREE.Uniform(new THREE.Matrix4())], ['uCamWorld', new THREE.Uniform(new THREE.Matrix4())], ['uCamPos', new THREE.Uniform(new THREE.Vector3())],
        ['uSun', new THREE.Uniform(sunDir.clone().normalize())], ['uFar', new THREE.Uniform(camera.far)], ['uDensity', new THREE.Uniform(density)], ['uFalloff', new THREE.Uniform(falloff)],
        ['uSunRad', new THREE.Uniform(new THREE.Vector3(SUN.color.r, SUN.color.g, SUN.color.b).multiplyScalar(SUN.intensity))], ['uGround', new THREE.Uniform(groundY)],
        ['uShafts', new THREE.Uniform(volume ? 1 : 0)], ['uCloud', new THREE.Uniform(1)], ['uBeams', new THREE.Uniform(volume ? 0.22 : 0)], ['uLut', new THREE.Uniform(lut)], ['uVol', new THREE.Uniform(volume?.texture || null)], ['uVolRes', new THREE.Uniform(new THREE.Vector2(1, 1))], ['uSunAt', new THREE.Uniform(new THREE.Vector4())], ['uRim', new THREE.Uniform(0)], ...(lakes ? [['uLakes', new THREE.Uniform(lakes)], ['uLakeAir', new THREE.Uniform(0.0003)]] : []),
      ]),
    });
    this.cam = camera; this.volume = volume;
  }
  update() {
    const u = this.uniforms, c = this.cam;
    u.get('uProjInv').value.copy(c.projectionMatrixInverse); u.get('uCamWorld').value.copy(c.matrixWorld);
    u.get('uCamPos').value.setFromMatrixPosition(c.matrixWorld); u.get('uFar').value = c.far;
    if (this.volume) { u.get('uCloud').value = this.volume.through ?? 1; u.get('uVolRes').value.set(this.volume.a.width, this.volume.a.height); u.get('uSunAt').value.set(this.volume.sunUv.x, this.volume.sunUv.y, c.aspect, this.volume.sunOn); }
  }
}
