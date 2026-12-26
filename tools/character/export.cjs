// Engine-neutral posed mesh cache. Float32 face vertices in local metres per frame.
// Matrices are column-major. Timing, identity, textures and hair come from the web actor.
const { runCache } = require('./browser.cjs');
const fs = require('node:fs'),
  path = require('node:path');
const out = path.resolve(process.argv[2] || 'take'),
  fps = Number(process.argv[3] || 24);
const file = (k) => path.join(out, k);
const recipe =
  process.argv[4] && process.argv[4] !== '-' ? JSON.parse(fs.readFileSync(process.argv[4])) : null;
const clip = process.argv[5] && process.argv[5] !== '-' ? JSON.parse(fs.readFileSync(process.argv[5])) : null;
if (!Number.isFinite(fps) || fps < 1 || fps > 240) throw Error('Expected 1 to 240 fps');
const mode = process.argv[6] || 'Talk';
if (!['Talk', 'Walk', 'Reach', 'Turn', 'Sit', 'Stand'].includes(mode)) throw Error('Unknown performance');
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(__dirname, '../../assets/character/relief.png'), file('relief.png'));
runCache(async (p) => {
  await p.exposeFunction('save', (key, data) => {
    if (!/^(surface\d+\.png|face\.bin|outfit\.bin|scene\.json)$/.test(key)) throw Error('Unknown output');
    if (key.endsWith('.bin')) fs.appendFileSync(file(key), Buffer.from(data, 'base64'));
    else fs.writeFileSync(file(key), key === 'scene.json' ? data : Buffer.from(data, 'base64'));
  });
  fs.writeFileSync(file('face.bin'), '');
  fs.writeFileSync(file('outfit.bin'), '');
  await p.evaluate(
    async ({ fps, recipe, clip, mode }) => {
      const { character, pack } = await import('./src/character/nd47.mjs'),
        { cast } = await import('./src/character/recipe.mjs');
      const a = await character(recipe || cast[0], 'film', clip),
        meshes = [];
      a.seek(0, mode, true);
      a.root.traverse((o) => {
        if (o.isMesh && o.name !== 'reflection') meshes.push(o);
      });
      const data = {
        fps,
        clip: a.clip,
        mode,
        outfitCache: true,
        recipe: a.recipe,
        meshes: [],
        frames: [],
        guides: a.actor.hair.guides,
        hairOffsets: [],
      };
      let id = 0;
      async function map(t) {
        if (!t) return null;
        const name = 'surface' + id++ + '.png';
        await window.save(name, t.image.toDataURL().split(',')[1]);
        return name;
      }
      for (const o of meshes) {
        const g = o.geometry;
        const mats = [];
        for (const m of [o.material].flat()) {
          mats.push({
            color: m.color.toArray(),
            map: await map(m.map),
            normal: await map(m.normalMap),
            roughness: m.roughness,
            roughnessMap: await map(m.roughnessMap),
            relief: m.roughnessMap ? 'relief.png' : null,
          });
        }
        data.meshes.push({
          name: o.name,
          sourceIds: o.name === 'head' ? Array.from((await pack('face0')).src) : undefined,
          knit: g.attributes.knit && Array.from(g.attributes.knit.array),
          detailScale: g.attributes.knit && (await pack('outfit0')).detailScale,
          albedo: o.name === 'head' ? Array.from(g.attributes.color.array) : [],
          positions: Array.from(g.attributes.position.array),
          uv: Array.from(g.attributes.uv?.array || []),
          ix: Array.from(g.index.array),
          groups: g.groups,
          mats,
        });
      }
      const duration = mode === 'Talk' ? a.clip.duration : mode === 'Walk' ? 4 / 3 : Math.PI;
      for (let i = 0; i < Math.ceil(duration * fps - 1e-8); i++) {
        a.seek(i / fps, mode, true);
        data.hairOffsets.push(a.actor.hair.offset.toArray());
        data.frames.push(meshes.map((o) => o.matrixWorld.toArray()));
        for (const [key, mesh] of [
          ['face.bin', a.actor.mesh],
          ['outfit.bin', a.outfit],
        ]) {
          const bytes = new Uint8Array(mesh.geometry.attributes.position.array.buffer);
          let s = '';
          for (let j = 0; j < bytes.length; j += 16384)
            s += String.fromCharCode(...bytes.subarray(j, j + 16384));
          await window.save(key, btoa(s));
        }
      }
      await window.save('scene.json', JSON.stringify(data));
    },
    { fps, recipe, clip, mode },
  );
  console.log(out, fs.statSync(file('face.bin')).size, 'bytes,', fps, 'fps');
});
