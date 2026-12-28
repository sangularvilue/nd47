// Shrubs in the distance: one card per plant that shows the picture taken of it from the nearest side. The pictures (colour, and which way each leaf
// faces) are taken once at start-up from the middle density. The card is laid out in the plant's own frame, so a stretched hedge stays exact.
import * as THREE from 'three';
import { patch } from '../../materials.js';
import { settle } from '../../baked.js';

const SIDES = 8, LOW = 0.12, HIGH = 0.85; // eight sides, seen nearly level and from about 49 degrees up
const VS = 'attribute vec3 color; attribute vec4 aV; varying vec2 u; varying vec3 c, n; varying float a; void main() { u = uv; c = color; n = normal; a = aV.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
export function bakeFar(renderer, tex, geo, cut, lite) { const RES = lite ? 64 : 96, SIZE = [RES, lite ? 32 : RES]; // on a phone a shrub gets here at 40 m, two dozen pixels high; which way its leaves face may be coarser still
  geo.computeBoundingBox(); const B = geo.boundingBox, C = B.getCenter(new THREE.Vector3()); let R = 0; { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) R = Math.max(R, Math.hypot(p.getX(i) - C.x, p.getY(i) - C.y, p.getZ(i) - C.z)); } R *= 1.01;
  const mk = (RES) => new THREE.WebGLRenderTarget(SIDES * RES, 2 * RES, { colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), mat = (out) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: tex } }, vertexShader: VS, fragmentShader: `uniform sampler2D t; varying vec2 u; varying vec3 c, n; varying float a; void main() { vec4 q = texture2D(t, u); if (q.a < ${cut}) discard; gl_FragColor = vec4(${out}, 1.0); }` });
  const mats = [mat('sqrt(clamp(q.rgb * c, 0.0, 1.0))'), mat('normalize(n).xz * 0.5 + 0.5, a')], tex2 = SIZE.map(mk), mesh = new THREE.Mesh(geo, mats[0]), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.1, R * 4), d = new THREE.Vector3(); mesh.frustumCulled = false; scene.add(mesh);
  const st = [renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha(), renderer.autoClear, renderer.shadowMap.autoUpdate, renderer.getRenderTarget()]; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
  tex2.forEach((rt, k) => { const RES = SIZE[k]; mesh.material = mats[k]; renderer.setRenderTarget(rt); renderer.setClearColor(k ? 0x808099 : 0x33401f, 0); renderer.clear(); rt.scissorTest = true; // the clear colour is what filtered edges lean towards
    for (let j = 0; j < 2; j++) for (let i = 0; i < SIDES; i++) { const e = j ? HIGH : LOW, a = i / SIDES * Math.PI * 2; d.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); cam.position.copy(C).addScaledVector(d, R * 2); cam.lookAt(C); cam.updateMatrixWorld(); rt.viewport.set(i * RES, j * RES, RES, RES); rt.scissor.copy(rt.viewport); renderer.setRenderTarget(rt); renderer.render(scene, cam); } });
  renderer.setRenderTarget(st[4]); renderer.setClearColor(st[0], st[1]); renderer.autoClear = st[2]; renderer.shadowMap.autoUpdate = st[3]; settle(renderer, ...tex2); mats.forEach((m) => m.dispose());
  const card = new THREE.PlaneGeometry(2, 2); card.userData = { tris: 2 }; return { col: tex2[0].texture, nor: tex2[1].texture, frame: new THREE.Vector4(C.x, C.y, C.z, R), card, RES, drop: lite ? 1 : 0 };
}

// the same noise as the near plants' (planting.js): what one leaves out while they cross-fade, the other fills
export const DITHER = 'float ign(vec2 p) { p = floor(p); return fract(sin(dot(p, vec2(12.9898, 78.233)) + p.x * p.y * 0.0137) * 43758.5453); }'; // plain noise: an ordered pattern shows as a weave
export function farMaterial(pic, range, sun, gain = 1) { const { RES } = pic;
  const m = new THREE.MeshStandardMaterial({ map: pic.col, alphaTest: 0.5, roughness: 0.7, envMapIntensity: 0.5 });
  return patch(m, 'planting-impostor', (sh) => {
    sh.uniforms.uNor = { value: pic.nor }; sh.uniforms.uFrame = { value: pic.frame }; sh.uniforms.uRange = { value: range }; sh.uniforms.uSun = sun; sh.uniforms.uGain = { value: gain };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uFrame, uRange; uniform vec3 uSun; varying vec2 vUq; varying vec3 vSide, vTint; varying vec2 vFade; varying mat3 vToW;')
      .replace('#include <begin_vertex>', `
        mat3 I = mat3(instanceMatrix); vec3 ss = vec3(dot(I[0], I[0]), dot(I[1], I[1]), dot(I[2], I[2])), wC = instanceMatrix[3].xyz + I * uFrame.xyz, vw = cameraPosition - wC;
        vec3 dO = vec3(dot(I[0], vw), dot(I[1], vw), dot(I[2], vw)) / ss; dO.y = max(dO.y, 0.02 * length(dO.xz)); dO = normalize(dO);
        vec3 bR = normalize(cross(vec3(0.0, 1.0, 0.0), dO)), bU = cross(dO, bR), transformed = uFrame.xyz + (bR * position.x + bU * position.y) * uFrame.w;
        vUq = position.xy; vSide = vec3(fract(atan(dO.x, dO.z) / 6.2831853 + 1.0) * ${SIDES}.0, clamp((asin(dO.y) - ${LOW}) / ${(HIGH - LOW).toFixed(3)}, 0.0, 1.0), 0.0); vToW = mat3(I[0] / ss.x, I[1] / ss.y, I[2] / ss.z);
        float dE = distance(cameraPosition, instanceMatrix[3].xyz); vFade = vec2(smoothstep(uRange.x - uRange.z, uRange.x, dE), 1.0 - smoothstep(uRange.y - uRange.w, uRange.y, dE)); vTint = instanceColor;`)
      .replace('#include <color_vertex>', '')
      .replace('#include <shadowmap_vertex>', `
        #if defined(USE_SHADOWMAP)
          worldPosition.xyz += uSun * uFrame.w * length(instanceMatrix[1].xyz) * 1.6; // clear of the shadow its own nearer self throws while the two cross-fade
        #endif
        #include <shadowmap_vertex>`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uNor; varying vec2 vUq; varying vec3 vSide, vTint; varying vec2 vFade; varying mat3 vToW; uniform float uGain; vec3 gN; float gAo; ${DITHER}`)
      .replace('#include <map_fragment>', `
        float dz = ign(gl_FragCoord.xy), dq = ign(gl_FragCoord.yx + 17.0); if ((vFade.x < 0.999 && 1.0 - dz > vFade.x) || (vFade.y < 0.999 && dz >= vFade.y)) discard;
        // between two sides (and two heights) each pixel picks one picture, by how near it is
        vec2 cell = vec2(mod(floor(vSide.x + smoothstep(0.2, 0.8, dq)), ${SIDES}.0), step(0.5 + (dz - 0.5) * 0.6, vSide.y)), q = (cell + clamp(vUq * 0.5 + 0.5, ${(1 / RES).toFixed(4)}, ${(1 - 1 / RES).toFixed(4)})) / vec2(${SIDES}.0, 2.0), gx = dFdx(vUq) * ${RES / 2}.0, gy = dFdy(vUq) * ${RES / 2}.0;
        float lod = clamp(0.5 * log2(max(dot(gx, gx), dot(gy, gy))) - 0.3, 0.0, 4.0); vec4 pc = textureLod(map, q, lod), pn = textureLod(uNor, q, ${pic.drop ? 'max(lod - 1.0, 0.0)' : 'lod'});
        diffuseColor.a *= pc.a * (1.0 + lod * 0.12); pc.rgb = pc.rgb * pc.rgb; diffuseColor.rgb *= pc.rgb * vTint; vec2 nh = pn.xy * 2.0 - 1.0; gAo = pn.z; gN = normalize(vToW * vec3(nh.x, sqrt(max(0.0, 1.0 - dot(nh, nh))), nh.y));`)
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz + normalize(vViewPosition) * 0.2), nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= mix(0.45, 1.0, gAo) * vec3(1.32, 1.24, 1.42); reflectedLight.directSpecular *= 0.12; // as bright as the leaves it stands for (measured at 80 m)
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * material.diffuseColor * 0.2 * gAo;
        #endif
        reflectedLight.directDiffuse *= uGain;`)
      .replace('#include <aomap_fragment>', '{ vec3 al = min( diffuseColor.rgb * 1.6, vec3( 0.9 ) ); float ao = 0.32 + 0.68 * gAo; vec3 mb = max( vec3( ao ), ( ( ao * ( 2.0404 * al - 0.3324 ) - 4.7951 * al + 0.6417 ) * ao + 2.7552 * al + 0.6903 ) * ao ); reflectedLight.indirectDiffuse *= min( mb, vec3( 1.0 ) ) * 2.25 * uGain; } reflectedLight.indirectSpecular *= gAo * 0.6;');
  });
}
