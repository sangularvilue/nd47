// Loads CC0 scanned PBR materials (Poly Haven, https://polyhaven.com) from assets/tex/.
import * as THREE from 'three';
import { squeeze, squeezeEnd } from './astc.js';

const IDS = ['yellow_brick', 'roof_slates_03', 'concrete_pavement', 'forest_leaves_02', 'clay_roof_tiles_02', 'grey_roof_01', 'bark_brown_02', 'rock_boulder_dry', 'gray_rocks', 'sandstone_blocks_08'];

function avgColor(img) {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, 16, 16);
  const d = g.getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4;
  return new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
}

// Everything starts from the 512 px set, a tenth of the download; out.refine() then swaps the full size in behind the title screen.
// (A test browser gets the full size straight away, unless the page is opened with ?stage: it takes its picture before the swap is done.)
export async function loadScans(renderer, onProgress, dir = 'assets/tex/') {
  const full = !/512\/$/.test(dir) && (!navigator.webdriver || /[?&]stage/.test(location.search)), first = full ? dir + '512/' : dir, kin = new Map(); // texture -> [url of the full size, the texture and its clones]
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const get = (url, srgb) => new Promise((res) => loader.load(url, (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    res(t);
  }, undefined, () => res(null)));
  const out = {};
  let done = 0;
  await Promise.all(IDS.map(async (id) => {
    const [map, normal, rough] = await Promise.all([get(`${first}${id}_diff.jpg`, true), get(`${first}${id}_nor.jpg`, false), get(`${first}${id}_rough.jpg`, false)]);
    if (full) for (const [t, k] of [[map, 'diff'], [normal, 'nor'], [rough, 'rough']]) if (t) kin.set(t, [`${dir}${id}_${k}.jpg`, [t]]);
    if (map) out[id] = { map, normal, rough, avg: avgColor(map.image) };
    onProgress?.(++done, IDS.length);
  }));
  { // the mural: picture, one data texel per stone (R which cut of granite, G grain strength, B species x 64 + polish), gilding, granite sheet
    const [map, stones, gold, granite] = await Promise.all([get(/512\/$/.test(dir) ? dir + 'word_of_life_s.webp' : dir + '512/word_of_life.webp', true), get(`${first}word_of_life_stones.png`, false), get(`${dir}word_of_life_gold.jpg`, false), get(`${dir}granite.webp`, false)]);
    if (map && stones && gold && granite) { map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; map.anisotropy = renderer.capabilities.getMaxAnisotropy(); stones.minFilter = stones.magFilter = THREE.NearestFilter; stones.generateMipmaps = false; stones.userData.exact = true; /* numbers, not a picture */ out.wordOfLife = { map, stones, gold, granite }; } }
  // A material set with its own repeat, for plain MeshStandardMaterials
  out.set = (id, repeat = 1, extra = {}) => {
    const s = out[id]; if (!s) return extra;
    const cl = (t) => { if (!t) return null; const c = t.clone(); c.repeat.set(repeat, repeat); c.needsUpdate = true; const k = kin.get(t); k?.[1].push(c); if (k && late) { kin.delete(t); late(k); } return c; };
    return { map: cl(s.map), normalMap: cl(s.normal), roughnessMap: cl(s.rough), roughness: 1, ...extra };
  };
  let late = null; // once the round is over: brings the full size of a scan that nobody showed until now
  // one texture at a time, decoded off the main thread, so no frame carries more than one upload
  // used(source): is it on anything in the finished scene? Roofs and barks get other materials later on, and their scans would lie on the card for nobody
  out.refine = async (pause = () => new Promise((r) => setTimeout(r, 60)), used = () => true) => {
    const one = async ([url, list]) => {
      const im = new Image(); im.src = url; try { await im.decode(); } catch (e) { return; }
      for (const t of list) t.dispose(); list[0].source.data = im; for (const t of list) t.needsUpdate = true;
      for (const t of list) { renderer.initTexture(t); squeeze(renderer, t); } await pause();
    };
    for (const [t, k] of [...kin]) if (used(t.source)) { kin.delete(t); await one(k); }
    squeezeEnd(); let turn = Promise.resolve(); late = (k) => { turn = turn.then(() => one(k)).then(squeezeEnd); };
  };
  return out;
}
