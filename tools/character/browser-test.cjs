const { run } = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const out = process.argv[2] || 'review';
fs.mkdirSync(out, { recursive: true });
run(
  async (p) => {
    await p.screenshot({ path: out + '/editor.png' });
    const results = await p.evaluate(async () => {
      const { character, pack } = await import('./src/character/nd47.mjs');
      const { cast } = await import('./src/character/recipe.mjs');
      const { src } = await pack('face0');
      const rows = [];
      for (const recipe of cast) {
        const actor = await character(recipe, 'film');
        try {
          const { geometry, material } = actor.actor.mesh;
          const y = (k) => 1000 * geometry.attributes.position.getY(src.indexOf(k));
          const gap = () => [
            (y(3751) - y(3732) + y(3756) - y(3725)) / 2,
            (y(1542) - y(1511) + y(1537) - y(1518)) / 2,
          ];
          const open = gap();
          const closures = actor.clip.delivery.blinks.map((time) => {
            // Sample the centre of the shared 9–26 ms bilateral hold.
            actor.seek(Math.round((time + 0.0175) * 24) / 24, 'Talk', true);
            return gap();
          });
          const lip = [];
          for (const [a, b, phone] of actor.clip.phones) {
            if (!/^[BMP]$/.test(phone)) continue;
            actor.seek(Math.round((a + b) * 12) / 24, 'Talk', true);
            lip.push(y(5533) - y(5517));
          }
          // Compare the same moving jaw with and without the tongue control.
          const { sample } = await import('./src/character/performance.mjs');
          const values = sample(actor.clip, 91 / 24);
          const deltas = [];
          for (const lift of [0, 1]) {
            actor.actor.animate({ ...values, tongueLift: lift }, 91 / 24);
            deltas.push([y(14227), y(14846), y(15306), y(18067), y(20349), y(16758)]);
          }
          const liftMm = deltas[1].map((v, i) => v - deltas[0][i]);
          rows.push({
            liftMm,
            name: recipe.name,
            open,
            closures,
            lip,
            tearLine: geometry.groups[5].count,
            maps: ['map', 'roughnessMap', 'normalMap'].every((k) => material[0][k]?.image.width > 0),
          });
        } finally {
          actor.dispose();
        }
      }
      return rows;
    });
    fs.writeFileSync(out + '/contact.json', JSON.stringify(results, null, 2) + '\n');
    for (const row of results) {
      assert.deepEqual(row.liftMm.slice(0, 5), [0, 0, 0, 0, 0], row.name);
      assert.ok(row.liftMm[5] > 4 && row.liftMm[5] < 6.001, row.name + ' tip ' + row.liftMm[5]);
      assert.ok(row.maps && row.tearLine > 0, row.name);
      assert.ok(
        row.open.every((g) => g > 4),
        row.name,
      );
      assert.equal(row.closures.length, 6);
      assert.ok(
        row.closures.flat().every((g) => Math.abs(g) < 1.2),
        row.name + ' lid ' + row.closures,
      );
      assert.equal(row.lip.length, 10);
      assert.ok(
        row.lip.every((g) => Math.abs(g) < 0.5),
        row.name + ' lip ' + row.lip,
      );
    }
    await p.click('#copy');
    assert.equal(await p.inputValue('#name'), 'Reed copy');
    await p.click('#undo');
    assert.equal(await p.inputValue('#name'), 'Reed');
    await p.locator('#edit-height').press('ArrowRight');
    await p.waitForFunction(() => test.stage.actor.recipe.height === 178);
    await p.click('#undo');
    await p.waitForFunction(() => test.stage.actor.recipe.height === 177);
    await p.getByRole('button', { name: 'Hair', exact: true }).click();
    await p.selectOption('#edit-cut', 'Chin bob');
    assert.equal(await p.inputValue('#edit-length'), '20');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
    const file = await dl.path();
    assert.equal(JSON.parse(fs.readFileSync(file)).cut, 'Chin bob');
    await p.click('#reset');
    await p.setInputFiles('#file', file);
    await p.waitForFunction(() => test.stage.actor.recipe.cut === 'Chin bob');
    await p.setInputFiles('#file', {
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"version":2}'),
    });
    await p.waitForFunction(() => document.querySelector('#status').textContent.includes('v1'));
    assert.equal(await p.inputValue('#edit-cut'), 'Chin bob');
    await p.click('#reset');
    await p.selectOption('#tier', 'game');
    await p.waitForFunction(() => test.stage.actor.level === 'game');
    await p.click('#play');
    await p.waitForFunction(() => +document.querySelector('#time').value > 0);
    await p.click('#play');
    await p.click('.edit > details > summary');
    await p.click('#gesture');
    await p.waitForFunction(() => test.stage.actor.clip.targets?.hand_l && test.stage.state.view === 'Body');
    await p.evaluate(() => test.seek(1.1));
    await p.screenshot({ path: out + '/reach.png' });
    await p.click('#speech');
    await p.waitForFunction(
      () => test.stage.actor.clip.audio === 'cart.ogg' && test.stage.state.view === 'Face',
    );
    await p.click('.edit > details > summary');
    await p.click('#views button:nth-child(3)');
    await p.waitForFunction(() => test.stage.state.view === 'Crowd' && test.stage.stats().triangles === 386);
    await p.selectOption('#batch', 'mesh');
    // The closed mobile crown drops one degenerate triangle per segment.
    // 192 baked walkers at 1,080 triangles each, plus the two-triangle floor.
    await p.waitForFunction(() => !test.stage.state.impostors && test.stage.stats().triangles > 386);
    assert.equal(await p.evaluate(() => test.stage.stats().triangles), 192 * 1080 + 2);
    await p.click('#views button:first-child');
    await p.waitForFunction(() => test.stage.state.view === 'Face' && test.stage.actor.level === 'game');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(() => test.stage.canvas.width === 390);
    await p.screenshot({ path: out + '/phone.png' });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
    console.log('Browser controls, invalid load, JSON round trip, playback and narrow viewport passed');
  },
  { width: 1280, height: 840 },
);
