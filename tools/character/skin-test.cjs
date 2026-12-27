const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');

runCache(async (page) => {
  const result = await page.evaluate(async () => {
    const { skinFolds, foldNormals } = await import('./src/character/skin.mjs');
    const { skinMap } = await import('./src/character/face.mjs');
    const { cast } = await import('./src/character/recipe.mjs');
    const read = (canvas, x, y, w, h) => canvas.getContext('2d').getImageData(x, y, w, h).data;
    const difference = (a, b) => a.reduce((sum, v, i) => sum + (v !== b[i]), 0);
    const sample = (age) => read(skinFolds({ ...cast[0], age }), 300, 50, 420, 130);
    const a = sample(32);
    const total = (data) => data.reduce((sum, v) => sum + v, 0);
    const flat = document.createElement('canvas');
    flat.width = 1536;
    flat.height = 1024;
    const c = flat.getContext('2d');
    c.fillStyle = '#8080ff';
    c.fillRect(0, 0, 1536, 1024);
    const normal = foldNormals(flat, skinFolds(cast[0]));
    const patch = (canvas) => read(canvas, 380, 510, 260, 150);
    const other = (canvas) => read(canvas, 1024, 0, 512, 1024);
    const cheeks = cast.map((recipe) => {
      const paint = (freckles) => skinMap({ ...recipe, makeup: 0, freckles }, flat, 512).image;
      const blank = paint(0);
      const few = paint(12);
      const marked = paint(60);
      const base = read(blank, 80, 126, 179, 45);
      const many = read(marked, 80, 126, 179, 45);
      const lost = read(few, 80, 126, 179, 45).some(
        (v, i) => i % 4 === 1 && v < base[i] - 2 && many[i] > v + 1,
      );
      if (lost) throw Error('Increasing freckle density removed an existing mark');
      return [80, 178].map((x) => difference(read(blank, x, 126, 81, 45), read(marked, x, 126, 81, 45)));
    });
    return {
      repeat: difference(a, sample(32)),
      depth: [0, 32, 90].map((age) => total(sample(age))),
      lips: difference(patch(flat), patch(normal)),
      outside: difference(other(flat), other(normal)),
      cheeks,
    };
  });
  console.log(JSON.stringify(result));
  assert.equal(result.repeat, 0);
  assert.equal(result.outside, 0);
  assert.ok(result.lips > 100);
  assert.ok(result.depth[0] === 0 && result.depth[1] > 0 && result.depth[2] > result.depth[1]);
  assert.ok(result.cheeks.flat().every((count) => count > 100));
});
