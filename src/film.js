// The picture's look, shared by the post stack and the small test stage.
import * as THREE from 'three';

export const FILM = { contrast: 1.5, saturation: 1.26, warm: 0.045, gold: 0.018, depth: 0 }; // warm: how cool the shade turns; gold: how warm the lights, little, so pale concrete stays apart from buff brick; depth: extra distance between shade and sun
export const FILM_DEPTH = 1.2; // the same for the offline film (src/level.js)
// Daylight balance outdoors: image-based skylight, a trace of hemisphere fill, exposure and haze density
export const OUTDOORS = { env: 1.0, hemi: 0.16, sky: new THREE.Color(0xa9bfe0), ground: new THREE.Color(0x8a6a3c), exposure: 1.95, density: 0.00005 };

// AgX log curve (highlights near the sun roll off to pale gold instead of clipping) → contrast, saturation, cool shadows under warm lights
export const FILM_GLSL = `
      vec3 filmCurve(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
      vec3 filmLook(vec3 c, float contrast, float saturation, float warm, float gold, float depth) {
        const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
        const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
        float open = clamp((saturation - 1.07) / 0.19, 0.0, 1.0); // 1 with the outdoor look, 0 with the rooms' look
        c = inM * max(c, 0.0);
        c = filmCurve(clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0));
        c = pow(max(c, 0.0), vec3(contrast)); float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = l + mix(mix(saturation, 0.88, open), saturation, smoothstep(0.22, 0.62, l)) * (c - l); // outdoors the shade keeps quiet, cooler colours; rooms (low saturation setting) stay even
        float m = l + open * 2.2 * l * (l - 0.46) * max(0.80 - l, 0.0) * mix(0.45, 1.0, smoothstep(0.0, 0.2, l)); // outdoors: deeper shade, brighter middle; the blacks keep their drawing, pale stone and sky stay put
        m += depth * open * m * (m - 0.50) * max(0.88 - m, 0.0) * mix(0.45, 1.0, smoothstep(0.0, 0.2, m));
        c = m + (c - l) * pow(m / max(l, 1e-3), 0.8) * mix(1.0, 1.04, open); l = m;
        c *= mix(vec3(1.0 - warm, 1.0, 1.0 + warm * 1.4), vec3(1.0 + gold, 1.0, 1.0 - gold * 1.3), smoothstep(mix(0.12, 0.3, open), mix(0.62, 0.75, open), l));
        return pow(max(outM * c, 0.0), vec3(2.2));
      }`;

// For renderers without the post stack: the same curve as three's custom tone mapping. Call before any material compiles.
export function useFilmToneMapping(renderer, exposure = OUTDOORS.exposure) {
  const f = (x) => x.toFixed(4), C = THREE.ShaderChunk;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\s*\(\s*vec3 color\s*\)\s*\{[^}]*\}/, `${FILM_GLSL}\n vec3 CustomToneMapping( vec3 color ) { return saturate( filmLook( color * toneMappingExposure, ${f(FILM.contrast)}, ${f(FILM.saturation)}, ${f(FILM.warm)}, ${f(FILM.gold)}, ${f(FILM.depth)} ) ); }`);
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = exposure;
}
