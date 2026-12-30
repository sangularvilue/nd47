// Big textures that matter only up close, streamed in strips so that no single frame carries the upload.
import * as THREE from 'three';

const nap = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

// The mural is 4096 x 7956, 174 MB on the GPU, against 41 MB for the half size. From 25 m away a 1440p screen shows 62 px per metre of it;
// the half size has 97.
export function streamMural(renderer, scene, camera, url, { near = 32, far = 60 } = {}) {
  const mesh = scene.getObjectByName('word-of-life'); if (!mesh || !mesh.material.map) return null;
  const low = mesh.material.map, few = mesh.material.userData.tStone, stones = few?.value; let many = null; const c = new THREE.Box3().setFromObject(mesh); let hi = null, busy = false;
  async function load() {
    busy = true;
    try {
      const blob = await (await fetch(url)).blob();
      const im = new Image(); im.src = URL.createObjectURL(blob); await im.decode(); const w = im.naturalWidth, h = im.naturalHeight, gl = renderer.getContext(), step = 512;
      const t = new THREE.DataTexture(null, w, h); Object.assign(t, { colorSpace: low.colorSpace, wrapS: low.wrapS, wrapT: low.wrapT, minFilter: low.minFilter, magFilter: low.magFilter, anisotropy: low.anisotropy, generateMipmaps: true }); t.source.dataReady = false; t.needsUpdate = true;
      renderer.initTexture(t); const raw = renderer.properties.get(t).__webglTexture;
      for (let y = 0; y < h; y += step) {
        const n = Math.min(step, h - y), b = await createImageBitmap(im, 0, h - y - n, w, n, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        renderer.state.bindTexture(gl.TEXTURE_2D, raw); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, b); renderer.state.unbindTexture(); b.close(); await nap();
      }
      renderer.state.bindTexture(gl.TEXTURE_2D, raw); gl.generateMipmap(gl.TEXTURE_2D); renderer.state.unbindTexture(); URL.revokeObjectURL(im.src);
      if (few && /512\//.test(stones.image?.src || '512/')) { const q = await new Promise((r) => new THREE.TextureLoader().load(url.replace('.webp', '_stones.png'), r, undefined, () => r(null))); if (q) { Object.assign(q, { wrapS: stones.wrapS, wrapT: stones.wrapT, minFilter: stones.minFilter, magFilter: stones.magFilter, anisotropy: stones.anisotropy, generateMipmaps: false }); q.userData.exact = true; renderer.initTexture(q); many = q; few.value = q; } } // one data texel per stone and joint
      hi = t; mesh.material.map = t;
    } catch (e) { console.warn('mural', e); busy = null; return; }
    busy = false;
  }
  return { get hi() { return !!hi; }, update() {
    const d = c.distanceToPoint(camera.position);
    if (d < near && !hi && busy === false) load(); else if (hi && d > far && !busy) { mesh.material.map = low; hi.dispose(); hi = null; if (many) { few.value = stones; many.dispose(); many = null; } }
  } };
}
