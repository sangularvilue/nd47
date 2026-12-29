// Compile the actual curtain shader without a character, then turn the key.
// No actor, texture atlas or other geometry can change between samples.
const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const recipe = require('../../assets/character/audition.json').find(r => r.name === 'Imani');
runCache(async page => {
  const samples = await page.evaluate(async r => {
    const T = await import('three');
    const { groom } = await import('./src/character/groom.mjs');
    const { tiers } = await import('./src/character/recipe.mjs');
    const { mesh } = groom(r, { ...tiers.studio, hairs: 320 }, null, [], []);
    const camera = new T.PerspectiveCamera(29, 1, 0.01, 5);
    camera.position.set(0, -0.04, 0.74);
    const renderer = new T.WebGLRenderer();
    renderer.setSize(128, 128);
    const scene = new T.Scene();
    scene.add(mesh, new T.HemisphereLight(0xffffff, 0xb2a996, 0.65));
    const gl = renderer.getContext();
    function read() {
      renderer.render(scene, camera);
      const pixels = new Uint8Array(128 * 128 * 4);
      gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      if (gl.getError() !== gl.NO_ERROR) throw Error('Hair preview WebGL error');
      return pixels.filter((_, i) => i % 4 === 0);
    }
    const ambient = read();
    const key = new T.DirectionalLight(0xffffff, 2.8);
    scene.add(key);
    key.position.set(1, 1, 1);
    const a = read();
    key.position.set(-1, 1, 1);
    const b = read();
    key.position.set(1, 1, 1);
    const repeat = read();
    renderer.dispose();
    return [ambient.filter(v => v > 0).length, a.filter((v, i) => v !== b[i]).length,
      a.filter((v, i) => v !== repeat[i]).length];
  }, recipe);
  console.log('Lit without key, changed on turn, changed on return', samples);
  assert.ok(samples[0] > 200 && samples[1] > 200);
  assert.equal(samples[2], 0);
});
