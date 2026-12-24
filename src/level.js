// The "film" level: ultra, plus what only an offline render can afford. Open the page with #film.
// Everywhere in the code `quality` stays 'ultra' then, so nothing that asks for ultra has to know about it; whoever has more to give
// asks FILM (or ctx.film in src/extras modules, env.film in src/post.js).
// The 4K pictures are not part of the site: tools/film_assets.py fetches and bakes them into a folder that the film's web server
// serves as film_assets/. A file that is not there is replaced by the site's own, with a warning.
const loc = typeof location === 'undefined' ? { hash: '', search: '' } : location;
export const FILM = loc.hash.slice(1) === 'film' || /[?&]film(&|=|$)/.test(loc.search); // ?film for the small test stage
export const ANISO = FILM ? 16 : 0;                                                      // 0: the module's own choice
export const aniso = (renderer, own) => Math.min(ANISO || own, renderer.capabilities.getMaxAnisotropy());
// Every texture of the page at 16 taps, whatever its own module asked for. Call it once, right after the renderer is made.
export function filmFiltering(renderer, THREE) {
  if (!FILM) return; const gl = renderer.getContext(), ext = gl.getExtension('EXT_texture_filter_anisotropic'); if (!ext) return;
  const set = gl.texParameterf.bind(gl), top = Math.min(ANISO, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
  THREE.Texture.DEFAULT_ANISOTROPY = top; gl.texParameterf = (target, name, v) => set(target, name, name === ext.TEXTURE_MAX_ANISOTROPY_EXT ? top : v);
}
const DIR = new URL('../film_assets/', import.meta.url).href;
// the film's picture as an ImageBitmap with untouched values, or null when this is not the film or the file is missing
export async function filmImage(name, imageOrientation = 'from-image') {
  if (!FILM) return null;
  try { const r = await fetch(DIR + name); if (!r.ok) throw new Error(r.status); return await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation }); }
  catch (e) { console.warn(`film: ${name} is missing (${e.message}), using the site's own`); return null; }
}
