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
    page.setDefaultTimeout(60000);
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
    // The AAC track can extend the container by a fractional millisecond.
    assert.ok(Math.abs(media[0] - 186 / 24) < 0.001);
    assert.equal(media[1], 8);
    assert.ok(Math.abs(media[2] - 64 / 12) < 0.01);
    const delivery = page.locator('#delivery');
    assert.deepEqual(await delivery.evaluate((v) => [v.videoWidth, v.videoHeight]), [384, 384]);
    await delivery.click();
    await page.waitForFunction(() => document.querySelector('#delivery').currentTime > 0.3);
    for (const button of await page.locator('[data-frame]').all()) {
      const frame = Number(await button.getAttribute('data-frame'));
      await button.click();
      await page.waitForFunction((frame) => {
        const v = document.querySelector('#delivery');
        return v.paused && !v.seeking && Math.floor(v.currentTime * 24) + 50 === frame;
      }, frame);
    }
    await delivery.evaluate((v) => {
      v.textTracks[0].mode = 'hidden';
    });
    await page.waitForFunction(() => document.querySelector('#delivery track').readyState >= 2);
    assert.equal(await delivery.evaluate((v) => v.textTracks[0].cues?.length), 4);
    const compare = page.locator('#compare');
    assert.deepEqual(await compare.evaluate((v) => [v.videoWidth, v.videoHeight]), [704, 388]);
    await compare.click();
    await page.waitForFunction(() => document.querySelector('#compare').currentTime > 1);
    await compare.evaluate((v) => v.pause());
    assert.ok(await page.locator('video').evaluateAll((vs) => vs.every((v) => v.paused)));
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual(errors, []);
    console.log('Motion, frame cues, English captions, synchronized comparison and phone layout passed');
  } finally {
    await browser.close();
  }
})();
