// Automation checks only. Discard the synthetic answers after validation.
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    const page = await browser.newPage({ viewport: {width: 375, height: 820} });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', req => {
      if (req.method() !== 'GET') errors.push(req.url());
    });
    await page.goto(new URL('docs/character/age-study.html', process.env.STUDIO_URL || 'http://127.0.0.1:4173/').href);
    await page.waitForSelector('#age');
    const shown = new Set();
    for (let i = 0; i < 10; i++) {
      assert.equal(await page.innerText('#progress'), 'Portrait ' + (i + 1) + ' of 10');
      assert.ok(await page.isDisabled('#next'));
      shown.add(await page.locator('canvas').evaluate(c => c.toDataURL('image/jpeg', 0.2)));
      await page.selectOption('#age', 'Cannot tell');
      await page.click('#next');
    }
    assert.equal(shown.size, 10);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
    const download = page.waitForEvent('download');
    await page.click('#save');
    const file = await download;
    const { study, results } = JSON.parse(readFileSync(await file.path()));
    assert.equal(study, 'nd47-age-01');
    assert.equal(results.length, 10);
    assert.deepEqual(results.map(r => r.tile).sort(), [0,1,2,3,4,5,6,7,8,9]);
    assert.ok(results.every(r => r.response === 'Cannot tell'));
    await file.delete();
    assert.deepEqual(errors, []);
    console.log('Ten unique portrait crops, response gating, phone layout and local export passed');
  } finally {
    await browser.close();
  }
})();
