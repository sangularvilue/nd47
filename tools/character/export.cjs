// Engine-neutral posed mesh cache. Float32 face vertices in local metres per frame.
// Matrices are column-major. Timing, identity, textures and hair come from the web actor.
const { run } = require('./browser.cjs');
const fs = require('node:fs'),
  path = require('node:path');
const out = path.resolve(process.argv[2] || 'take'),
  fps = Number(process.argv[3] || 24);
const file = (k) => path.join(out, k);
const recipe = process.argv[4] ? JSON.parse(fs.readFileSync(process.argv[4])) : null;
const clip = process.argv[5] ? JSON.parse(fs.readFileSync(process.argv[5])) : null;
if (!Number.isFinite(fps) || fps < 1 || fps > 240) throw Error('Expected 1 to 240 fps');
fs.mkdirSync(out, { recursive: true });
run(async (p) => {
  await p.exposeFunction('save', (key, data) => {
    if (!/^(surface\d+\.png|face\.bin|scene\.json)$/.test(key)) throw Error('Unknown output');
    if (key === 'face.bin') fs.appendFileSync(file(key), Buffer.from(data, 'base64'));
    else fs.writeFileSync(file(key), key === 'scene.json' ? data : Buffer.from(data, 'base64'));
  });
  fs.writeFileSync(file('face.bin'), '');
  await p.evaluate(
    async ({ fps, recipe, clip }) => {
      const { character } = await import('./src/character/nd47.mjs'),
        { cast } = await import('./src/character/recipe.mjs');
      const a = await character(recipe || cast[0], 'film', clip),
        meshes = [];
      a.seek(0, 'Talk', true);
      a.root.traverse((o) => {
        if (o.isMesh && o.name !== 'reflection') meshes.push(o);
      });
      const data = {
        fps,
        clip: a.clip,
        recipe: a.recipe,
        meshes: [],
        frames: [],
        guides: a.actor.hair.guides,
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
          });
        }
        data.meshes.push({
          name: o.name,
          albedo: o.name === 'head' ? Array.from(g.attributes.color.array) : [],
          positions: Array.from(g.attributes.position.array),
          uv: Array.from(g.attributes.uv?.array || []),
          ix: Array.from(g.index.array),
          groups: g.groups,
          mats,
        });
      }
      for (let i = 0; i < Math.ceil(a.clip.duration * fps); i++) {
        a.seek(i / fps, 'Talk', true);
        data.frames.push(meshes.map((o) => o.matrixWorld.toArray()));
        const bytes = new Uint8Array(a.actor.mesh.geometry.attributes.position.array.buffer);
        let s = '';
        for (let j = 0; j < bytes.length; j += 16384)
          s += String.fromCharCode(...bytes.subarray(j, j + 16384));
        await window.save('face.bin', btoa(s));
      }
      await window.save('scene.json', JSON.stringify(data));
    },
    { fps, recipe, clip },
  );
  console.log(out, fs.statSync(file('face.bin')).size, 'bytes,', fps, 'fps');
});
