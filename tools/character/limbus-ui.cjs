const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
runCache(async page => {
  await page.goto(new URL('/docs/character/cast.html#limbus', page.url()).href);
  const link = await page.locator('#limbus a[href*="edit=iris"]').getAttribute('href');
  const target = new URL(link, page.url());
  target.searchParams.set('test', '1');
  await page.goto(target.href);
  await page.waitForFunction(() => window.ready);
  const sample = async color => {
    await page.waitForFunction(c => test.stage.actor?.recipe.iris === c, color);
    return page.evaluate(async () => {
      const maps = { iris: [], sclera: [] };
      test.stage.actor.root.traverse(o => {
        if (!Object.hasOwn(maps, o.name)) return;
        const ctx = o.material.map.image.getContext('2d');
        maps[o.name].push(crypto.subtle.digest('SHA-256', ctx.getImageData(0, 0, 512, 512).data)
          .then(buffer => Array.from(new Uint8Array(buffer)).join(',')));
      });
      return { iris: await Promise.all(maps.iris), sclera: await Promise.all(maps.sclera),
        frame: Math.round(test.stage.state.time * 24) };
    });
  };
  const control = page.locator('#edit-iris');
  const initial = await control.inputValue();
  const original = await sample(initial);
  assert.equal(original.frame, 199);
  for (const values of [original.iris, original.sclera]) assert.equal(new Set(values).size, 2);
  await control.fill('#765332');
  const edited = await sample('#765332');
  assert.deepEqual(edited.sclera, original.sclera);
  assert.notDeepEqual(edited.iris, original.iris);
  await page.locator('#undo').click();
  assert.deepEqual(await sample(initial), original);
  console.log('Both eye maps survived an iris colour edit and undo at frame 199');
});
