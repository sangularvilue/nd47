// Fixed WebGL geometry review. Omit hair and disable texture shading to
// expose the posterior neck. Show the same pose from the side and above.
const { runCache } = require('./browser.cjs');
const { execFileSync } = require('node:child_process');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const [out, file] = process.argv.slice(2);
const take = JSON.parse(readFileSync(file));
mkdirSync(out, { recursive: true });
runCache(async page => {
  const original = execFileSync('git', ['show', 'a703abc:src/character/face.mjs']);
  await page.route('**/src/character/face.mjs?original', r =>
    r.fulfill({body: original, contentType: 'text/javascript'}));
  await page.exposeFunction('savePose', (name, data) =>
    writeFileSync(join(out, name + '.png'), Buffer.from(data, 'base64')));
  await page.evaluate(async take => {
    const T = await import('three');
    const { pack } = await import('./src/character/nd47.mjs');
    const { validate, tiers } = await import('./src/character/recipe.mjs');
    const { makeRig } = await import('./src/character/rig.mjs');
    const { sample } = await import('./src/character/performance.mjs');
    const [head, outfit] = await Promise.all(['face0', 'outfit0'].map(k => pack(k)));
    const cast = await (await fetch('./assets/character/audition.json')).json();
    const scene = new T.Scene(), camera = new T.OrthographicCamera(-0.118, 0.118, 0.089, -0.089, 0.1, 2);
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(472, 356);
    renderer.setClearColor(0x222932);
    const key = new T.DirectionalLight(0xfff6eb, 2.7);
    key.position.set(0.6, 0.7, -0.5);
    scene.add(key, new T.HemisphereLight(0xffffff, 0xcddcff, 1.05));
    const mat = color => new T.MeshStandardMaterial({ color, roughness: 0.8, side: T.DoubleSide });
    const g = new T.BufferGeometry();
    g.setIndex(new T.BufferAttribute(outfit.ix, 1));
    let start = 0;
    for (const [i,n] of Object.values(outfit.groups).entries()) {
      g.addGroup(start,n,i);
      start += n;
    }
    const shirt = new T.Mesh(g, [0xc48669,0xe3dbcd,0x354f64,0x374557,0x999999,0xa8afb4].map(mat));
    scene.add(shirt);
    for (const name of ['Ellis','Reed','Soren']) {
      const recipe = validate({...cast.find(r => r.name === name), maturity: 1});
      const time = 167 / 24, v = sample(take, time);
      const state = makeRig(outfit, recipe).pose('Talk', time, v);
      g.setAttribute('position', new T.BufferAttribute(state.positions, 3));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      for (const mode of ['original','current']) {
        const { faceRig } = await import('./src/character/face.mjs?' + mode);
        const actor = faceRig(recipe, {...tiers.mobile, face: 0}, {...head,eyes:[]}, null, null);
        actor.animate(v, time, state);
        const skin = new T.Mesh(actor.mesh.geometry, mat(0xcb9074));
        skin.position.copy(state.eye);
        skin.quaternion.copy(state.rotation);
        skin.scale.copy(actor.head.scale);
        scene.add(skin);
        const aim = state.collar.origin.clone().add(new T.Vector3(0,0.055,0));
        for (const [i, offset] of [[0.6,0.22,-0.4],[0,0.65,-0.4]].entries()) {
          camera.position.copy(aim).add(new T.Vector3(...offset));
          camera.lookAt(aim);
          renderer.render(scene,camera);
          await window.savePose(name+'-'+i+'-'+mode,renderer.domElement.toDataURL().split(',')[1]);
        }
        scene.remove(skin);
      }
    }
  }, take);
});
