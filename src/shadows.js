// Sun shadows: cascade layout, contact-hardening filter and update cadence.
// The sun is half a degree wide, so a shadow is sharp where it touches its caster and soft at the far end of a tree's reach.
// getShadow() looks for blockers first and sizes its filter from how far away they are (PCSS), in metres in every cascade.
import * as THREE from 'three';
import { RULES } from './instances.js';

const DEPTH = 3400; // light camera range in metres (near is 1)

// How a shader reads the sun's maps. On computers they are depth pictures and nothing else: three's own keep the depth a second time as colours, as large again.
// Phones keep three's. No other light casts shadows.
let plain = false; export const depthAt = (map, at) => (plain ? `texture2D( ${map}, ${at} ).r` : `unpackRGBAToDepth( texture2D( ${map}, ${at} ) )`);
function depthMap(renderer, light) {
  const s = light.shadow, n = s.mapSize.x, near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, depth = new THREE.DepthTexture(n, n, THREE.UnsignedIntType), rt = new THREE.WebGLRenderTarget(n, n, { ...near, format: THREE.RedFormat, depthTexture: depth });
  depth.name = light.name + '.shadowMap'; renderer.initRenderTarget(rt); const gl = renderer.getContext(), P = renderer.properties, fb = P.get(rt).__webglFramebuffer, colour = P.get(rt.textures[0]).__webglTexture;
  renderer.state.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { gl.deleteTexture(colour); renderer.state.unbindTexture(); } else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colour, 0); // a card that insists on colours gets one byte a texel
  renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.setRenderTarget(renderer.getRenderTarget());
  Object.defineProperty(rt, 'texture', { get: () => depth }); s.map = rt; s.camera.updateProjectionMatrix(); s.needsUpdate = true; // what the materials are handed
}

export function installSoftShadows(sunDir, quality, lite) {
  plain = !lite; if (plain) { const c = THREE.ShaderChunk, a = 'unpackRGBAToDepth( texture2D( depths, uv ) )'; if (!c.shadowmap_pars_fragment.includes(a)) throw new Error('three has another way to read shadows'); c.shadowmap_pars_fragment = c.shadowmap_pars_fragment.replace(a, depthAt('depths', 'uv')); }
  const [nb, np] = lite ? [4, 7] : quality === 'ultra' ? [9, 18] : quality === 'high' ? [7, 12] : [4, 8];
  const z = sunDir.clone().normalize(), u = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), z).normalize(), v = new THREE.Vector3().crossVectors(z, u);
  const g = (a) => `vec3(${a.x.toFixed(6)}, ${a.y.toFixed(6)}, ${a.z.toFixed(6)})`;
  const src = THREE.ShaderChunk.shadowmap_pars_fragment, at = src.indexOf('float getShadow('), end = src.indexOf('vec2 cubeToUV');
  // keep three's own function for any other light, under another name
  const own = src.slice(at, end).replace('float getShadow(', 'float getShadowStock(');
  const mine = `
  // shadowRadius carries 1 / (cascade width in metres); 0 means "not one of the sun's cascades"
  float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    if ( shadowRadius >= 0.2 ) return getShadowStock( shadowMap, shadowMapSize, shadowIntensity, shadowBias, shadowRadius, shadowCoord );
    vec3 sc = shadowCoord.xyz / shadowCoord.w;
    if ( sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0 ) return 1.0;
    const float DZ = ${(1 / (DEPTH - 1)).toExponential(6)};
    vec2 slope = vec2( 0.0 );
    #if defined( STANDARD ) && !defined( FLAT_SHADED )
      // the receiver's own plane, so wide filters do not shadow the ground with itself
      vec3 nW = inverseTransformDirection( normalize( vNormal ), viewMatrix ); float nd = dot( nW, ${g(z)} );
      nd = nd < 0.0 ? min( nd, -0.15 ) : max( nd, 0.15 );
      slope = clamp( vec2( dot( nW, ${g(u)} ), dot( nW, ${g(v)} ) ) / nd, -4.0, 4.0 ) * DZ;
    #endif
    float zr = sc.z + shadowBias, texel = 1.0 / ( shadowRadius * shadowMapSize.x );
    float phi = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    const mat2 turn = mat2( -0.737369, 0.675490, -0.675490, -0.737369 );
    vec2 d = vec2( cos( phi ), sin( phi ) ); float search = max( 0.42, 1.6 * texel ), sum = 0.0, hits = 0.0;
    for ( int i = 0; i < ${nb}; i ++ ) {
      vec2 o = d * ( search * sqrt( float( i ) / ${nb}.0 ) ); // the first look is dead centre, or thin casters (arms, legs) are missed and their shadows break into dots
      d = turn * d;
      float b = ${depthAt('shadowMap', 'sc.xy + o * shadowRadius')};
      if ( b < zr + dot( o, slope ) ) { sum += b; hits += 1.0; }
    }
    if ( hits < 0.5 ) return 1.0;
    float gap = max( 0.0, zr - sum / hits ) / DZ, pen = clamp( gap * 0.0062, 1.1 * texel, max( 0.42, 1.6 * texel ) ), lit = 0.0;
    for ( int i = 0; i < ${np}; i ++ ) {
      vec2 o = d * ( pen * sqrt( ( float( i ) + 0.5 ) / ${np}.0 ) ); d = turn * d;
      lit += step( zr + dot( o, slope ), ${depthAt('shadowMap', 'sc.xy + o * shadowRadius')} );
    }
    return mix( 1.0, lit / ${np}.0, shadowIntensity );
  }
  `;
  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, at) + own + mine + src.slice(end);
}

// Cascade ends in metres: the first covers the player's surroundings at 2-4 cm a texel
export function cascadeOptions(quality, lite) {
  const far = quality === 'low' ? 450 : lite ? 600 : 1000, ends = quality === 'low' || lite ? [70] : [44, 230];
  return {
    maxFar: far, cascades: ends.length + 1, mode: 'custom', customSplitsCallback: (n, near, f, out) => { for (const e of ends) out.push(e / f); out.push(1); },
    shadowMapSize: lite ? 1536 : quality === 'ultra' ? 3072 : quality === 'high' ? 2048 : 1024, lightNear: 1, lightFar: DEPTH, lightMargin: 320, shadowBias: 0,
  };
}

export class SunShadows {
  constructor(csm, camera, renderer) { this.renderer = renderer; this.csm = csm; this.camera = camera; this.frame = 0; this.pose = csm.lights.map(() => ({ p: new THREE.Vector3(1e9, 0, 0), d: new THREE.Vector3() })); this.dir = new THREE.Vector3(); this.key = ''; this.maps(); }
  maps() { if (plain) for (const l of this.csm.lights) if (!l.shadow.map) depthMap(this.renderer, l); }
  fit() {
    const c = this.csm; c.updateFrustums();
    for (const l of c.lights) { const s = l.shadow, w = s.camera.right - s.camera.left, texel = w / s.mapSize.x; s.radius = 1 / w; s.normalBias = Math.min(0.5, 0.012 + texel * 0.9); s.bias = -(0.02 + texel * 1.1) / DEPTH; s.autoUpdate = false; s.needsUpdate = true; }
  }
  resize(n) { let changed = false; for (const l of this.csm.lights) { const s = l.shadow; if (s.mapSize.x === n) continue; s.mapSize.set(n, n); s.map?.dispose(); s.map = null; changed = true; } if (changed) { this.key = ''; this.maps(); } }
  // The near cascade follows every frame, the middle one every second and the far one every fourth, unless the view turns or jumps
  update() {
    const cam = this.camera, c = this.csm, key = `${cam.fov}|${cam.aspect.toFixed(4)}`; if (key !== this.key) { this.key = key; this.fit(); }
    c.update(); cam.getWorldDirection(this.dir); c.frame = ++this.frame;
    c.lights.forEach((l, i) => {
      const P = this.pose[i], w = 1 / l.shadow.radius, every = i === 0 ? 1 : i === 1 && c.lights.length > 2 ? 2 : 4;
      // turning fast, the far one still waits for its half of the frames, up to five degrees: src/cull.js draws the water's reflection in the other half
      if (RULES.turns && i === c.lights.length - 1 && i > 1 && this.frame % 2 && P.d.dot(this.dir) > 0.9962 && P.p.distanceTo(cam.position) < w * 0.012) return;
      if (every > 1 && this.frame % every !== (i === 2 ? 2 : i - 1) && P.d.dot(this.dir) > 0.9994 && P.p.distanceTo(cam.position) < w * 0.012) return;
      P.p.copy(cam.position); P.d.copy(this.dir); l.shadow.needsUpdate = true;
    });
  }
}
