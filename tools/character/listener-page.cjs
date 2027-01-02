const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    const page = await browser.newPage();
    const url = new URL('docs/character/listener.html', process.env.STUDIO_URL || 'http://127.0.0.1:4173/');
    await page.goto(url.href);
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    assert.ok(await page.evaluate(() => [...document.images].every(i => i.naturalWidth > 0)));
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 810 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      for (const frame of [209, 214, 218]) {
        await page.locator('[data-frame="' + frame + '"]').click();
        await page.waitForFunction(f => {
          const v = document.querySelector('video');
          return v.paused && !v.seeking && Math.floor(v.currentTime * 24) === f - 204;
        }, frame);
      }
    }
    await page.locator('video').evaluate(async v => { v.muted = true; await v.play(); });
    await page.waitForFunction(() => document.querySelector('video').currentTime > 1.1);
    console.log('Three seeks, both viewport widths and replay passed');
  } finally {
    await browser.close();
  }
})();
