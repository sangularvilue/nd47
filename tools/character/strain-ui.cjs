const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    const page = await browser.newPage();
    const url = new URL('docs/character/strain.html', process.env.STUDIO_URL || 'http://127.0.0.1:4173/character.html');
    await page.goto(url.href);
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 810 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      for (const name of ['original', 'soft', 'posed']) {
        await page.getByRole('button').nth(['original', 'soft', 'posed'].indexOf(name)).click();
        const image = page.locator('img.active');
        assert.equal(await image.getAttribute('src'), 'evidence/strain-' + name + '.png');
        assert.equal(await image.evaluate(i => i.naturalWidth), 448);
      }
    }
    const video = page.locator('video');
    await video.evaluate(async v => { v.muted = true; await v.play(); });
    await page.waitForFunction(() => document.querySelector('video').currentTime > 1.2);
    assert.ok(await video.evaluate(v => Math.abs(v.duration - 3) < 0.05 && v.videoWidth > 0));
    console.log('Three images, two layouts and half-speed replay loaded');
  } finally {
    await browser.close();
  }
})();
