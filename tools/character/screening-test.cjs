// Two renders as fixtures only. Never write a mock response to the study.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const dir = path.resolve(__dirname, '../../docs/character');
const file = (name) => path.join(dir, 'evidence', name + '.mp4');
async function main() {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 820 } });
    const errors = [];
    p.on('pageerror', (error) => errors.push(error.message));
    const url = new URL('docs/character/screening.html', process.env.STUDIO_URL || 'http://127.0.0.1:4173/')
      .href;
    p.on('request', (r) => {
      if (/^http/.test(r.url()) && r.url() !== url) errors.push('Unexpected network request');
    });
    await p.goto(url);
    const prepare = async (other) => {
      await p.locator('#render').setInputFiles(file('window'));
      await p.locator('#control').setInputFiles(file(other));
      await p.locator('#prepare button').click();
    };
    await prepare('window');
    await p.getByText(/two files are identical/).waitFor();
    await prepare('reading');
    await p.locator('#watch').click();
    await p.locator('#answer').waitFor({ timeout: 35000 });
    assert.equal(await p.locator('#setup').count(), 0);
    assert.equal(await p.evaluate(() => document.body.scrollWidth <= innerWidth), true);
    await p.locator('[value="filmed"]').check();
    await p.locator('[value="guess"]').check();
    await p.locator('#answer button').click();
    await p.locator('#save').waitFor();
    const download = p.waitForEvent('download');
    await p.locator('#save').click();
    const local = await download;
    const bytes = [];
    for await (const part of await local.createReadStream()) bytes.push(part);
    const result = JSON.parse(Buffer.concat(bytes));
    assert.equal(result.choice, 'filmed');
    assert.equal(result.confidence, 'guess');
    assert.ok(['control', 'render'].includes(result.stimulus));
    assert.match(result.render, /^[a-f0-9]{64}$/);
    assert.notEqual(result.render, result.control);
    assert.doesNotMatch(JSON.stringify(result), /mp4|window|reading/);
    await local.delete();
    await p.reload();
    await prepare('reading');
    await p.locator('#watch').click();
    await p.locator('video').evaluate((v) => (v.currentTime = 5));
    await p.locator('#invalid').waitFor();
    assert.equal(await p.locator('#answer').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log('Local screening UI passed. Test responses discarded.');
  } finally {
    await b.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
