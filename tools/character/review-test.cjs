const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.goto(
      new URL('docs/character/review.html', process.env.STUDIO_URL || 'http://127.0.0.1:4173/').href,
    );
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll('video')).every((v) => v.readyState >= 1 || v.error),
    );
    await page.locator('img').evaluateAll(async (images) => {
      for (const image of images) image.loading = 'eager';
      await Promise.all(images.map((image) => image.decode()));
    });
    const media = await page
      .locator('video')
      .evaluateAll((vs) => vs.map((v) => v.error?.message || v.duration));
    console.log('Video durations', media);
    assert.equal(media[0], 8);
    assert.ok(Math.abs(media[1] - 64 / 12) < 0.01);
    const compare = page.locator('#compare');
    assert.deepEqual(await compare.evaluate((v) => [v.videoWidth, v.videoHeight]), [704, 388]);
    await compare.click();
    await page.waitForFunction(() => document.querySelector('#compare').currentTime > 1);
    await compare.evaluate((v) => v.pause());
    assert.ok(await page.locator('video').evaluateAll((vs) => vs.every((v) => v.paused)));
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual(errors, []);
    console.log('Synchronized comparison and phone width passed');
  } finally {
    await browser.close();
  }
})();
