// The picture's look, shared by the post stack and the small test stage.
import * as THREE from 'three';

// Outdoors: contrast = slope of the curve, saturation, cool = how blue the shade turns, white = balance of the camera.
export const FILM = { contrast: 1.75, saturation: 1.14, cool: 0.07, white: new THREE.Vector3(0.98, 1, 1.07) };
export const ROOM = { contrast: 1.55, saturation: 1.07, warm: 0.025 }; // the look the interiors were lit with
// Daylight balance outdoors: image-based skylight, a trace of hemisphere fill, exposure and haze density
export const OUTDOORS = { env: 1.0, hemi: 0.16, sky: new THREE.Color(0xa9bfe0), ground: new THREE.Color(0x8a6a3c), exposure: 1.27, density: 0.00005 };

// Two looks. In the open, a clear day as a camera records it: sun and shade three to four stops apart, true blacks, clouds just short of white with their drawing,
// colours that stay apart up to the bright end. Rooms: the softer AgX curve they were lit with. `day` 1 is the first, 0 the second; between them only at the doors.
export const FILM_GLSL = `
      vec3 filmCurve(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
      vec3 roomLook(vec3 c) {
        const mat3 inM = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
        const mat3 outM = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
        c = inM * max(c, 0.0); c = filmCurve(clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0));
        c = pow(max(c, 0.0), vec3(${ROOM.contrast})); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l + ${ROOM.saturation} * (c - l);
        c *= mix(vec3(${1 - ROOM.warm}, 1.0, ${1 + ROOM.warm * 1.4}), vec3(${1 + ROOM.warm}, 1.0, ${(1 - ROOM.warm * 1.3).toFixed(5)}), smoothstep(0.12, 0.62, l));
        return pow(max(outM * c, 0.0), vec3(2.2));
      }
      vec3 dayLook(vec3 c, float n, float saturation, float cool, vec3 white) {
        const vec3 Y = vec3(0.2126, 0.7152, 0.0722);
        c = max(c * white, 0.0); float l = dot(c, Y); c *= max(l - 0.006, 0.0) / max(l - 0.006 + 0.012 * exp(-l / 0.018), 1e-6); // the darkest crevices close
        c *= 1.0 + 0.6 * exp(-l / 0.06); // faces and walls in open shade stay readable
        float t = clamp((c.g - max(c.r, c.b)) / max(c.g, 1e-4) * 5.0, 0.0, 1.0) * clamp((c.b - c.r) / max(c.g, 1e-4) * 6.0, 0.0, 1.0), e = t * (c.b - c.r); c += e * vec3(0.21, 0.0, -0.60); // needles under a blue sky: olive to blue-green, never mint
        float k = pow(0.18, n) * 0.82 / 0.18; vec3 a = pow(c, vec3(n)); a /= a + k; // middle grey stays, everything else moves away from it and bends over before white
        l = max(dot(c, Y), 1e-6); float y = pow(l, n); y /= y + k; vec3 q = c / l * y; q = y + (q - y) * clamp((1.0 - y) / max(max(q.r, max(q.g, q.b)) - y, 1e-5), 0.0, 1.0); // the same hue at that brightness
        c = mix(a, q, 0.35); l = dot(c, Y); float hot = clamp((c.g - c.r) * 6.0, 0.0, 1.0) * smoothstep(0.55, 0.9, (c.g - min(c.r, c.b)) / max(c.g, 1e-4)); // dyed greens are held back, or a jacket glows
        c = l + (c - l) * mix(saturation, 0.86, hot); c *= 1.0 + (1.0 - smoothstep(0.02, 0.22, l)) * vec3(-cool, 0.0, cool * 1.5);
        return clamp(c, 0.0, 1.0);
      }
      vec3 filmLook(vec3 c, float day, float contrast, float saturation, float cool, vec3 white) {
        vec3 o = day < 0.999 ? roomLook(c) : vec3(0.0); return day > 0.001 ? mix(o, dayLook(c, contrast, saturation, cool, white), day) : o; }`;

// For renderers without the post stack: the same curve as three's custom tone mapping. Call before any material compiles.
export function useFilmToneMapping(renderer, exposure = OUTDOORS.exposure) {
  const f = (x) => x.toFixed(4), C = THREE.ShaderChunk;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\s*\(\s*vec3 color\s*\)\s*\{[^}]*\}/, `${FILM_GLSL}\n vec3 CustomToneMapping( vec3 color ) { return saturate( filmLook( color * toneMappingExposure, 1.0, ${f(FILM.contrast)}, ${f(FILM.saturation)}, ${f(FILM.cool)}, vec3( ${FILM.white.toArray().map(f).join(', ')} ) ) ); }`);
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = exposure;
}
