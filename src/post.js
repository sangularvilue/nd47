// Post-processing: sunlit air (marched) → N8AO ambient occlusion → haze + shafts → bloom, lens, film curve → vignette/grain/SMAA → fringe.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, VignetteEffect, Effect, ChromaticAberrationEffect, BlendFunction } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { AtmosphereEffect } from './atmosphere.js';
import { SunVolumePass } from './volume.js';
import { LensEffect } from './lens.js';
import { GI } from './gi.js';
import { SUN } from './sky.js';
import { FILM, FILM_GLSL } from './film.js';
import { LENS } from './instances.js';

// middle (x, -y) and one over the half width of the two lakes, from data/campus.json
const LAKES = [[-499, 38, 290, 162], [-106, -332, 263, 177]].map(([x, z, a, b]) => new THREE.Vector4(x, z, 1 / a, 1 / b));

class FilmEffect extends Effect {
  constructor() {
    super('FilmEffect', `
      uniform float exposure, day, contrast, saturation, cool; uniform vec3 white;
      ${FILM_GLSL}
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = vec4(filmLook(inputColor.rgb * exposure, day, contrast, saturation, cool, white), inputColor.a); }`, {
      uniforms: new Map(Object.entries({ exposure: 1, day: 1, ...FILM }).map(([k, v]) => [k, new THREE.Uniform(v)])),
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
// One pixel that is not a number, or infinite, would spread over the whole picture in the bloom: such pixels go dark, very bright ones are held below the half float limit
class SoundEffect extends Effect { constructor() { super('SoundEffect', 'void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { vec3 c = inputColor.rgb; uvec3 e = floatBitsToUint(c) & 0x7f800000u; bool ok = e.x != 0x7f800000u && e.y != 0x7f800000u && e.z != 0x7f800000u; /* by the bits: fast maths throws comparisons away */ outputColor = vec4(ok ? clamp(c, 0.0, 2e4) : vec3(0.0), 1.0); }', { blendFunction: BlendFunction.SRC }); } } // SRC: the usual blend is mix(input, output, 1), and NaN * 0 is still NaN, so one bad pixel would go on into the bloom and black out the picture
// When fewer lines are worked out than the screen has, spread them with a cubic filter in place of the soft linear one, so that the first step down does not blur the picture. At full size it adds nothing.
class SpreadEffect extends Effect { constructor() { super('SpreadEffect', `
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec2 q = uv / texelSize, c = floor(q - 0.5) + 0.5, f = q - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w3 = f * f * (-0.5 + 0.5 * f), w2 = 1.0 - w0 - w1 - w3, m = w1 + w2, pm = (c + w2 / m) * texelSize, p0 = (c - 1.0) * texelSize, p3 = (c + 2.0) * texelSize;
    vec3 s = texture2D(inputBuffer, pm).rgb * m.x * m.y + texture2D(inputBuffer, vec2(pm.x, p0.y)).rgb * m.x * w0.y + texture2D(inputBuffer, vec2(pm.x, p3.y)).rgb * m.x * w3.y + texture2D(inputBuffer, vec2(p0.x, pm.y)).rgb * w0.x * m.y + texture2D(inputBuffer, vec2(p3.x, pm.y)).rgb * w3.x * m.y;
    s /= m.x * m.y + m.x * (w0.y + w3.y) + m.y * (w0.x + w3.x);
    outputColor = vec4(clamp(inputColor.rgb + s - texture2D(inputBuffer, uv).rgb, 0.0, 1.0), inputColor.a);
  }`, { blendFunction: BlendFunction.NORMAL }); } }
class CopyEffect extends Effect { constructor() { super('CopyEffect', 'void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = inputColor; }'); } }

export function makePost(renderer, scene, camera, quality = 'ultra', env = {}) {
  const Q = new URLSearchParams(location.search), sunDir = env.sunDir || new THREE.Vector3(0, 1, 0), lite = !!env.lite;
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
  composer.addPass(new RenderPass(scene, camera));
  // The scene buffer (A) owns the depth texture, so a pass that samples depth must never write to A. The march writes to its own small
  // target; occlusion goes A→B; the plain copy brings the picture back to A; haze reads A + depth and writes B.
  let volume = null, lens = null;
  if (env.csm && !Q.has('norays')) {
    volume = new SunVolumePass(camera, env.csm, sunDir, { groundY: env.groundY || 0, ...(lite || quality === 'low' ? { steps: 10, scale: 0.25, reach: 160 } : quality === 'high' ? { steps: 16, scale: 0.34 } : env.film ? { steps: 40, scale: 0.6, reach: 300 } : { steps: 26, scale: 0.5 }) });
    composer.addPass(volume);
  }
  let ao = null, copy = null;
  if (quality !== 'low' && !Q.has('noao')) {
    ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
    Object.assign(ao.configuration, { ...(GI.ready ? { aoRadius: 0.8, distanceFalloff: 0.6, intensity: 1.6 } : { aoRadius: 1.7, distanceFalloff: 0.8, intensity: 3.0 }), // with the baked light it only has to draw the fine contact
      color: new THREE.Color(0x14110d), halfRes: true, gammaCorrection: false, screenSpaceRadius: false });
    ao.setQualityMode(quality === 'ultra' ? 'Medium' : 'Low');
    // N8AO's final copy is a full-screen quad at depth 0.5. Tested against the scene's depth it skipped everything within ~170 m,
    // which left the foreground without haze or occlusion.
    for (const k in ao) if (ao[k]?.material?.isMaterial) { ao[k].material.depthTest = false; ao[k].material.depthWrite = false; }
    composer.addPass(ao); copy = new EffectPass(camera, new CopyEffect()); composer.addPass(copy);
  }
  const atmo = new AtmosphereEffect(camera, sunDir, { groundY: env.groundY || 0, lut: env.lut, volume, lakes: lite || quality === 'low' ? null : LAKES });
  composer.addPass(new EffectPass(camera, ...(Q.has('noatmo') ? [] : [atmo]), new SoundEffect()));
  const film = new FilmEffect();
  const bloom = new BloomEffect({ intensity: 0.5, luminanceThreshold: 1.6, luminanceSmoothing: 0.5, mipmapBlur: true, radius: 0.72 });
  // The sun in a windscreen is thousands of times brighter than paper, and bloom would make a lamp of every car: what feeds it stops at a ceiling
  { const m = bloom.luminanceMaterial, a = 'texel.rgb*clamp(l,0.0,1.0)'; if (!m.fragmentShader.includes(a)) console.warn('bloom: no ceiling, the library has changed');
    m.uniforms.ceiling = new THREE.Uniform(6); m.fragmentShader = 'uniform float ceiling;\n' + m.fragmentShader.replace(a, a + '*min(1.0,ceiling/max(max(texel.r,texel.g),max(texel.b,1e-3)))'); m.needsUpdate = true; }
  if (volume && !Q.has('noflare')) lens = new LensEffect(volume, new THREE.Vector3(SUN.color.r, SUN.color.g, SUN.color.b).multiplyScalar(SUN.intensity));
  const develop = new EffectPass(camera, ...[bloom, lens, film].filter(Boolean)); composer.addPass(develop); let photoLens = null, blur = 0;
  composer.addPass(new EffectPass(camera, new VignetteEffect({ darkness: 0.22, offset: 0.24 }), new GrainEffect(), new SMAAEffect({ preset: SMAAPreset.HIGH })));
  if (!lite) composer.addPass(new EffectPass(camera, new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0005, 0.0003), radialModulation: true, modulationOffset: 0.4 }), new SpreadEffect()));
  return {
    beams: 1.0, composer, ao, atmo, volume, lens, film, bloom, 
    // k: the share of the screen's lines that is worked out. The canvas keeps its size and the last pass spreads the picture over it, corner on corner: a change of k neither moves nor clears anything
    setSize(w, h, k = 1) {
      composer.setSize(w, h); LENS.share = k; if (k === 1) return; const s = renderer.getDrawingBufferSize(new THREE.Vector2()); this.setShare(k, s);
    },
    setShare(k, s = renderer.getDrawingBufferSize(new THREE.Vector2())) { const W = Math.max(1, Math.round(s.x * k)), H = Math.max(1, Math.round(s.y * k)); LENS.share = k; composer.inputBuffer.setSize(W, H); composer.outputBuffer.setSize(W, H); for (const p of composer.passes) p.setSize(W, H); },
    // photo mode only: the pass is loaded when it is first asked for, and at 0 it is not drawn
    async setBlur(v) { blur = lite ? 0 : v; if (blur && !photoLens) { const { PhotoLensPass } = await import('./photolens.js'); if (!photoLens) composer.addPass(photoLens = new PhotoLensPass(camera), composer.passes.indexOf(develop)); } photoLens?.set(blur); },
    setAO(on) { if (ao) ao.enabled = copy.enabled = on; }, // always together, see the buffer order above
    // indoors: no haze, no shafts, no sun in the lens
    setLook({ exposure, density, outdoors, room = outdoors ? 0 : 1 }) { // room: 0 in the open … 1 indoors, eased at the doors
      const mix = (a, b) => a + (b - a) * room;
      film.uniforms.get('exposure').value = exposure; film.uniforms.get('day').value = 1 - room;
      bloom.luminanceMaterial.uniforms.ceiling.value = mix(8, 40) / exposure; bloom.luminanceMaterial.threshold = mix(2.7, 1.05) / exposure /* outdoors only glints and the dome glow, not every sunlit wall */; atmo.uniforms.get('uDensity').value = density;
      if (volume) { volume.active = outdoors; atmo.uniforms.get('uShafts').value = outdoors ? 1 : 0; atmo.uniforms.get('uBeams').value = outdoors ? this.beams : 0; }
    },
  };
}
