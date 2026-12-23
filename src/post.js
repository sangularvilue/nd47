// Post-processing: sunlit air (marched) → N8AO ambient occlusion → haze + shafts → bloom, lens, film curve → vignette/grain/SMAA → fringe.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, VignetteEffect, Effect, ChromaticAberrationEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { AtmosphereEffect } from './atmosphere.js';
import { SunVolumePass } from './volume.js';
import { LensEffect } from './lens.js';
import { SUN } from './sky.js';

// Film response: exposure → AgX log curve (highlights near the sun roll off to pale gold instead of clipping) → contrast, saturation,
// slightly cool shadows under warm highlights.
class FilmEffect extends Effect {
  constructor({ exposure = 1, contrast = 1.2, saturation = 1.2, warm = 0.03 } = {}) {
    super('FilmEffect', `
      uniform float exposure; uniform float saturation; uniform float contrast; uniform float warm;
      vec3 curve(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
        const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
        vec3 c = inM * max(inputColor.rgb * exposure, 0.0);
        c = curve(clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0));
        c = pow(max(c, 0.0), vec3(contrast)); float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = l + saturation * (c - l);
        c *= mix(vec3(1.0 - warm, 1.0, 1.0 + warm * 1.4), vec3(1.0 + warm, 1.0, 1.0 - warm * 1.3), smoothstep(0.12, 0.62, l));
        outputColor = vec4(pow(max(outM * c, 0.0), vec3(2.2)), inputColor.a);
      }`, {
      uniforms: new Map([['exposure', new THREE.Uniform(exposure)], ['saturation', new THREE.Uniform(saturation)], ['contrast', new THREE.Uniform(contrast)], ['warm', new THREE.Uniform(warm)]]),
    });
  }
}
class GrainEffect extends Effect {
  constructor() {
    super('GrainEffect', `
      uniform float t;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        float n = fract(sin(dot(uv * 1000.0 + t, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        outputColor = vec4(inputColor.rgb * (1.0 + n * 0.05) + n * 0.0008, inputColor.a);
      }`, { uniforms: new Map([['t', new THREE.Uniform(0)]]) });
  }
  update(r, i, dt) { this.uniforms.get('t').value = (this.uniforms.get('t').value + dt * 13.0) % 100; }
}
class CopyEffect extends Effect { constructor() { super('CopyEffect', 'void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = inputColor; }'); } }

export function makePost(renderer, scene, camera, quality = 'ultra', env = {}) {
  const Q = new URLSearchParams(location.search), sunDir = env.sunDir || new THREE.Vector3(0, 1, 0), lite = !!env.lite;
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
  composer.addPass(new RenderPass(scene, camera));
  // The scene buffer (A) owns the depth texture, so a pass that samples depth must never write to A. The march writes to its own small
  // target; occlusion goes A→B; the plain copy brings the picture back to A; haze reads A + depth and writes B.
  let volume = null, lens = null;
  if (env.csm && !Q.has('norays')) {
    volume = new SunVolumePass(camera, env.csm, sunDir, { groundY: env.groundY || 0, ...(lite || quality === 'low' ? { steps: 10, scale: 0.25, reach: 160 } : quality === 'high' ? { steps: 16, scale: 0.34 } : { steps: 26, scale: 0.5 }) });
    composer.addPass(volume);
  }
  let ao = null, copy = null;
  if (quality !== 'low' && !Q.has('noao')) {
    ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
    Object.assign(ao.configuration, { aoRadius: 2.6, distanceFalloff: 1.1, intensity: 2.2, color: new THREE.Color(0x14110d), halfRes: true, gammaCorrection: false, screenSpaceRadius: false });
    ao.setQualityMode(quality === 'ultra' ? 'Medium' : 'Low');
    // N8AO's final copy is a full-screen quad at depth 0.5. Tested against the scene's depth it skipped everything within ~170 m,
    // which left the foreground without haze or occlusion.
    for (const k in ao) if (ao[k]?.material?.isMaterial) { ao[k].material.depthTest = false; ao[k].material.depthWrite = false; }
    composer.addPass(ao); copy = new EffectPass(camera, new CopyEffect()); composer.addPass(copy);
  }
  const atmo = new AtmosphereEffect(camera, sunDir, { groundY: env.groundY || 0, lut: env.lut, volume });
  if (!Q.has('noatmo')) composer.addPass(new EffectPass(camera, atmo));
  const film = new FilmEffect({ exposure: 1.0, contrast: 1.65, saturation: 1.14, warm: 0.025 });
  const bloom = new BloomEffect({ intensity: 0.8, luminanceThreshold: 1.6, luminanceSmoothing: 0.5, mipmapBlur: true, radius: 0.72 });
  if (volume && !Q.has('noflare')) lens = new LensEffect(volume, new THREE.Vector3(SUN.color.r, SUN.color.g, SUN.color.b).multiplyScalar(SUN.intensity));
  composer.addPass(new EffectPass(camera, ...[bloom, lens, film].filter(Boolean)));
  composer.addPass(new EffectPass(camera, new VignetteEffect({ darkness: 0.42, offset: 0.26 }), new GrainEffect(), new SMAAEffect({ preset: SMAAPreset.HIGH })));
  if (!lite) composer.addPass(new EffectPass(camera, new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0005, 0.0003), radialModulation: true, modulationOffset: 0.4 })));
  return {
    beams: 0.06, composer, ao, atmo, volume, lens, film, bloom, setSize: (w, h) => composer.setSize(w, h),
    setAO(on) { if (ao) ao.enabled = copy.enabled = on; }, // always together, see the buffer order above
    // indoors: no haze, no shafts, no sun in the lens
    setLook({ exposure, density, outdoors }) {
      film.uniforms.get('exposure').value = exposure; bloom.luminanceMaterial.threshold = 1.05 / exposure; atmo.uniforms.get('uDensity').value = density;
      if (volume) { volume.active = outdoors; atmo.uniforms.get('uShafts').value = outdoors ? 1 : 0; atmo.uniforms.get('uBeams').value = outdoors ? this.beams : 0; }
    },
  };
}
