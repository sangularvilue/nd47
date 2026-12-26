// Rebuild the four stages in the editor, then photograph the same pose on a fixed set.
const { run } = require('./browser.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const out = process.argv[2] || 'growth-study';
fs.mkdirSync(out, { recursive: true });
run(
  async (p) => {
    await p.selectOption('#tier', 'game');
    await p.waitForFunction(() => test.stage.actor.level === 'game');
    const stage = p.locator('#edit-growth');
    for (const [label, height, weight] of [
      ['Age 5', 110, 19],
      ['Age 9', 134, 31],
      ['Age 13', 157, 47],
    ]) {
      await stage.selectOption(label);
      await p.waitForFunction((name) => test.stage.actor.recipe.growth === name, label);
      assert.equal(await p.inputValue('#edit-height'), String(height));
      assert.equal(await p.inputValue('#edit-weight'), String(weight));
    }
    await p.click('#undo');
    await p.waitForFunction(() => test.stage.actor.recipe.growth === 'Age 9');
    const pending = p.waitForEvent('download');
    await p.click('#save');
    const saved = await pending;
    const file = await saved.path();
    const recipe = JSON.parse(fs.readFileSync(file));
    assert.equal(recipe.growth, 'Age 9');
    await p.click('#reset');
    await p.waitForFunction(() => test.stage.actor.recipe.growth === 'Adult');
    await p.locator('#file').setInputFiles(file);
    await p.waitForFunction(() => test.stage.actor.recipe.growth === 'Age 9');
    assert.deepEqual(await p.evaluate(() => test.recipe()), recipe);
    const data = await p.evaluate(async () => {
      const { createStage } = await import('./src/character/stage.mjs');
      const { cast, growthCast } = await import('./src/character/recipe.mjs');
      const container = document.createElement('div');
      container.style.cssText = 'position:absolute;left:-800px;top:0;width:520px;height:640px';
      document.body.append(container);
      const s = createStage(container);
      const sheet = document.createElement('canvas'),
        ctx = sheet.getContext('2d');
      sheet.width = 1200;
      sheet.height = 916;
      ctx.fillStyle = '#1e272f';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      const rows = [];
      const list = [...growthCast, cast[0]];
      for (const [i, r] of list.entries()) {
        await s.load(r, { level: 'studio', view: 'Body', mode: 'Stand', zoom: 0.793 });
        const left = i * 300;
        ctx.drawImage(s.canvas, 110, 0, 300, 640, left, 44, 300, 640);
        const a = s.actor;
        const { ids, points, eye, height, floor } = a.seek(0, 'Stand', true);
        const joint = (k) => points[ids[k]];
        const length = (from, to) => height * joint(from).distanceTo(joint(to));
        const arm = length('upperarm_l', 'lowerarm_l') + length('lowerarm_l', 'hand_l');
        const leg = length('thigh_l', 'calf_l') + length('calf_l', 'foot_l');
        const pos = a.actor.mesh.geometry.attributes.position;
        let crown = -Infinity,
          chin = Infinity;
        for (let n = 0; n < pos.count; n++) {
          const y = pos.getY(n);
          crown = Math.max(crown, y);
          if (pos.getZ(n) > -0.01 && Math.abs(pos.getX(n)) < 0.025) chin = Math.min(chin, y);
        }
        const scale = height * a.actor.head.scale.y;
        const stature = (eye.y - floor) * height + crown * scale;
        const face = (crown - chin) * scale;
        const mm = (x) => Math.round(1000 * x);
        rows.push({
          stage: r.growth,
          heightCm: r.height,
          soleToCrownMm: mm(stature),
          headMm: mm(face),
          heads: +(stature / face).toFixed(2),
          armMm: mm(arm),
          legMm: mm(leg),
        });
        ctx.fillStyle = '#f5f7fa';
        ctx.font = '500 17px sans-serif';
        ctx.fillText(r.growth + '  ·  ' + r.height + ' cm', left + 18, 28);
        s.state.view = 'Face';
        s.state.zoom = 0.95;
        s.render(0, true);
        ctx.drawImage(s.canvas, 0, 82, 520, 400, left, 686, 300, 230);
      }
      container.remove();
      return { image: sheet.toDataURL('image/png'), rows };
    });
    console.table(data.rows);
    fs.writeFileSync(path.join(out, 'growth.png'), Buffer.from(data.image.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(out, 'growth.json'), JSON.stringify(data.rows, null, 2) + '\n');
    for (let i = 1; i < data.rows.length; i++) {
      const a = data.rows[i - 1],
        b = data.rows[i];
      assert.ok(a.heads < b.heads);
      for (const k of ['armMm', 'legMm']) assert.ok(a[k] / a.soleToCrownMm < b[k] / b.soleToCrownMm, k);
    }
  },
  { width: 836, height: 600 },
);
