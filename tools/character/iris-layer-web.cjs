// Serve the checkout on port 4173 before running this study.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { runCache } = require('./browser.cjs');

async function capture(level, track, oldFace) {
  let result;
  await runCache(async (page) => {
    if (oldFace) {
      await page.route('**/src/character/face.mjs', (route) =>
        route.fulfill({ body: oldFace, contentType: 'text/javascript' }));
    }
    result = await page.evaluate(async ({ level, track }) => {
      const { createStage } = await import('./src/character/stage.mjs');
      const { withContour } = await import('./src/character/contour.mjs');
      const response = await fetch('./assets/character/ages.json');
      if (!response.ok) throw Error('Could not load ages.json');
      const actors = await response.json();
      const recipe = withContour(actors.find(({ name }) => name === 'Soren'));
      const mount = document.createElement('div');
      mount.style.cssText = 'width:512px;height:512px';
      document.body.append(mount);
      const stage = createStage(mount);
      await stage.load(recipe, { level, view: 'Face', mode: 'Talk', filmAngle: true }, track);
      stage.render(165 / 24, true);
      const { head, mesh } = stage.actor.actor;
      head.updateWorldMatrix(true, true);
      const irises = [];
      head.traverse((object) => {
        if (object.name === 'iris') irises.push(object.matrixWorld.toArray());
      });
      if (irises.length !== 2) throw Error('Expected two iris transforms');
      const positions = Array.from(mesh.geometry.attributes.position.array);
      if (!positions.every(Number.isFinite) || !irises.flat().every(Number.isFinite)) {
        throw Error('Nonfinite face positions or iris transforms');
      }
      if (stage.canvas.width !== 512 || stage.canvas.height !== 512) {
        throw Error('Expected a 512-square capture');
      }
      return { positions, irises, png: stage.canvas.toDataURL('image/png').split(',')[1] };
    }, { level, track });
  });
  return result;
}

async function main() {
  const [dir, take] = process.argv.slice(2);
  assert.ok(dir && take, 'Usage: node tools/character/iris-layer-web.cjs output-dir take.json');
  const track = JSON.parse(readFileSync(take, 'utf8'));
  const oldFace = execFileSync('git', ['show', 'e306125:src/character/face.mjs'], { encoding: 'utf8' });
  mkdirSync(dir, { recursive: true });
  for (const level of ['film', 'studio']) {
    const before = await capture(level, track, oldFace);
    const after = await capture(level, track);
    assert.deepEqual(after.positions, before.positions, level + ' posed vertices');
    assert.deepEqual(after.irises, before.irises, level + ' iris transforms');
    const original = Buffer.from(before.png, 'base64');
    const layered = Buffer.from(after.png, 'base64');
    assert.ok(original.length && layered.length, level + ' PNG payloads');
    assert.ok(!original.equals(layered), level + ' captures should differ');
    writeFileSync(join(dir, 'soren-' + level + '-before.png'), original);
    writeFileSync(join(dir, 'soren-' + level + '-after.png'), layered);
    console.log(JSON.stringify({ level, frame: 165, vertices: before.positions.length / 3, irises: 2 }));
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
