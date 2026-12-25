// The site's daylight film is steep (slope 1.75): it stretches the distance between red and blue of a warm colour as much as that between light and shade, so skin of a measured colour in the sun
// comes out orange and burnt. A camera's skin rendering is gentler. Skin, eyes and hair therefore go through the opposite bend first. slope 1 = off, for a neutral picture.
import * as THREE from 'three';
export const film = { slope: 0.70, pivot: [0.118, 0.120, 0.131], uFilm: { value: new THREE.Vector4() } };
export function setFilm(slope = 0.70, pivot = film.pivot) { film.slope = slope; film.pivot = pivot; film.uFilm.value.set(...pivot, slope); } setFilm();
export const FILM_PARS = 'uniform vec4 uFilm;\n';
export const FILM_SKIN = 'outgoingLight = pow(uFilm.xyz, vec3(1.0 - uFilm.w)) * pow(max(outgoingLight, vec3(1e-5)), vec3(uFilm.w));\n#include <opaque_fragment>';
export const FILM_HAIR = '{ float fl = max(dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)), 1e-5); vec3 q = pow(max(outgoingLight / fl, vec3(1e-4)), vec3(uFilm.w)); float fd = pow(0.09, 0.7 * (1.0 - uFilm.w)) * pow(fl, 1.0 - 0.7 * (1.0 - uFilm.w)); outgoingLight = q * fd / max(dot(q, vec3(0.2126, 0.7152, 0.0722)), 1e-5); }\n#include <opaque_fragment>';
/** for shaders inside onBeforeCompile */
export function throughFilm(sh, chunk = FILM_SKIN) { sh.uniforms.uFilm = film.uFilm; sh.fragmentShader = FILM_PARS + sh.fragmentShader.replace('#include <opaque_fragment>', chunk); }
/** a skin colour for materials that have no such step (hands of the kit): right in the sun, a little dark in the shade */
export const filmSkin = (c, light = 1.6) => c.map((v, i) => film.pivot[i] ** (1 - film.slope) * light ** (film.slope - 1) * v ** film.slope);
