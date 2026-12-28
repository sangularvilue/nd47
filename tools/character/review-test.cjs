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
    const hair = page.locator('#hair');
    const reveal = page.locator('#reveal');
    await hair.scrollIntoViewIfNeeded();
    const visibleHair = () =>
      hair.evaluate((box) => {
        const { x, y, width, height } = box.getBoundingClientRect();
        return [0.25, 0.75].map((p) => document.elementFromPoint(x + p * width, y + height / 2).naturalWidth);
      });
    const crop = await hair.boundingBox();
    assert.ok(Math.abs(crop.height / crop.width - 0.42) < 0.001);
    assert.deepEqual(await visibleHair(), [896, 768]);
    await reveal.press('Home');
    assert.deepEqual(await visibleHair(), [768, 768]);
    await reveal.press('End');
    assert.deepEqual(await visibleHair(), [896, 896]);
    const media = await page
      .locator('video')
      .evaluateAll((vs) => vs.map((v) => v.error?.message || v.duration));
    console.log('Video durations', media);
    // The AAC track can extend the container by a fractional millisecond.
    assert.equal(media.length, 7);
    assert.ok(Math.abs(media[0] - 186 / 24) < 0.001);
    assert.ok(Math.abs(media[1] - 1) < 0.002);
    assert.ok(Math.abs(media[2] - 1) < 0.002);
    assert.ok(Math.abs(media[3] - 186 / 24) < 0.001);
    assert.ok(Math.abs(media[4] - 186 / 24) < 0.001);
    assert.equal(media[5], 8);
    assert.ok(Math.abs(media[6] - 64 / 12) < 0.01);
    for (const id of ['collar', 'measured']) {
      const comparison = page.locator('#' + id);
      assert.deepEqual(await comparison.evaluate((v) => [v.videoWidth, v.videoHeight]), [768, 384]);
      await comparison.evaluate((v) => v.play());
      await page.waitForFunction((id) => document.getElementById(id).currentTime > 0.3, id);
      await comparison.evaluate((v) => v.pause());
    }
    const feature = page.locator('#feature');
    assert.deepEqual(await feature.evaluate((v) => [v.videoWidth, v.videoHeight]), [384, 384]);
    assert.equal(await page.locator('#openFrame').textContent(), 'Edit frame 115');
    await page.click('#blinkLoop');
    await page.waitForFunction(() => {
      const v = document.getElementById('feature');
      return !v.paused && !v.seeking && v.playbackRate === 0.25 && v.muted && v.currentTime >= 2.85;
    });
    await feature.evaluate((v) => {
      v.currentTime = 3.83;
    });
    await page.waitForFunction(() => {
      const v = document.getElementById('feature');
      return !v.paused && !v.seeking && v.currentTime > 2.83 && v.currentTime < 3.35;
    });
    await page.click('#playFull');
    await page.waitForFunction(() => {
      const v = document.getElementById('feature');
      return !v.paused && v.playbackRate === 1 && !v.muted && v.currentTime > 0.1 && v.currentTime < 2;
    });
    assert.equal(await page.locator('#blinkLoop').getAttribute('aria-pressed'), 'false');
    await feature.evaluate((v) => {
      function watch(_, metadata) {
        v.dataset.decoded = Math.round(metadata.mediaTime * 24) + 50;
        v.requestVideoFrameCallback(watch);
      }
      v.requestVideoFrameCallback(watch);
    });
    await page.fill('#look', '131');
    await page.waitForFunction(() => document.getElementById('feature').dataset.decoded === '131');
    await page.click('#nextLook');
    await page.waitForFunction(() => {
      const v = document.getElementById('feature');
      return (
        v.paused &&
        !v.seeking &&
        v.dataset.decoded === '132' &&
        document.getElementById('openFrame').textContent === 'Edit frame 132'
      );
    });
    assert.equal(
      await page.locator('#openFrame').getAttribute('href'),
      '../../character.html?take=settled&frame=132',
    );
    for (const id of ['smileTake', 'combedTake']) {
      const player = page.locator('#' + id);
      assert.deepEqual(await player.evaluate((v) => [v.videoWidth, v.videoHeight]), [384, 384]);
      // Verify the timestamp of the decoded frame sent to the compositor.
      // currentTime alone can report success before the image has changed.
      await player.evaluate((v) => {
        function watch(now, metadata) {
          v.dataset.decoded = Math.round(metadata.mediaTime * 24);
          v.requestVideoFrameCallback(watch);
        }
        v.requestVideoFrameCallback(watch);
      });
      await player.click();
      await page.waitForFunction((id) => document.getElementById(id).currentTime > 0.3, id);
      await player.evaluate((v) => {
        v.textTracks[0].mode = 'hidden';
      });
      await page.waitForFunction(
        (id) => document.getElementById(id).querySelector('track').readyState >= 2,
        id,
      );
      assert.equal(await player.evaluate((v) => v.textTracks[0].cues?.length), 4);
    }
    assert.equal(await page.locator('#metric').inputValue(), 'cornerLift');
    const cues = page.locator('[data-frame]');
    assert.equal(await cues.count(), 15);
    for (const button of await cues.all()) {
      const frame = Number(await button.getAttribute('data-frame'));
      await button.click();
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('[data-frame][aria-pressed="true"]').count(), 1);
      assert.equal(await page.locator('#position').inputValue(), String(frame));
      await page.waitForFunction(
        (frame) =>
          [
            ['smileTake', 50],
            ['combedTake', 50],
          ].every(([id, start]) => {
            const v = document.getElementById(id);
            return (
              v.paused &&
              !v.seeking &&
              Math.floor(v.currentTime * 24) + start === frame &&
              Number(v.dataset.decoded) + start === frame
            );
          }),
        frame,
      );
    }
    await page.click('[data-frame="108"]');
    assert.equal(await page.locator('#metric').inputValue(), 'gap');
    assert.equal(await page.locator('#now').textContent(), 'Smile -2.1 mm');
    assert.match(await page.locator('#depth').textContent(), /Smile \+6\.5 mm/);
    await page.getByRole('button', { name: 'M in “May” · Frame 111' }).click();
    assert.equal(await page.locator('#position').inputValue(), '111');
    assert.equal(await page.locator('#metric').inputValue(), 'cornerLift');
    assert.equal(await page.locator('#now').textContent(), 'Smile 2.6 mm');
    assert.equal(await page.locator('#then').textContent(), 'Combed 0.4 mm');
    assert.equal(await page.locator('#change').textContent(), 'Change +2.2 mm');
    await page.selectOption('#metric', 'gap');
    await page.click('#forward');
    await page.locator('#position').press('ArrowRight');
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll('video[data-start]')).every(
        (v) => v.paused && !v.seeking && Number(v.dataset.decoded) === 63,
      ),
    );
    assert.equal(await page.locator('#position').inputValue(), '113');
    assert.equal(await page.locator('#now').textContent(), 'Smile 6.7 mm');
    assert.equal(await page.locator('#then').textContent(), 'Combed 6.7 mm');
    assert.equal(await page.locator('#nowLine').evaluate((l) => l.points.length), 186);
    const line = await page.locator('#nowLine').getAttribute('points');
    await page.selectOption('#metric', 'cheek');
    assert.notEqual(await page.locator('#nowLine').getAttribute('points'), line);
    assert.equal(await page.locator('#now').textContent(), 'Smile 7.2 mm');
    assert.equal(await page.locator('#then').textContent(), 'Combed 7.0 mm');
    assert.ok(await page.locator('#depth').isHidden());
    await page.selectOption('#metric', 'brow');
    assert.equal(await page.locator('#now').textContent(), 'Smile -0.6 mm');
    assert.equal(await page.locator('#then').textContent(), 'Combed -0.6 mm');
    assert.equal(await page.locator('#position').inputValue(), '113');
    await page.selectOption('#metric', 'gap');
    assert.ok(await page.locator('#depth').isVisible());
    assert.equal(await page.locator('#nowLine').getAttribute('points'), line);
    await page.click('#back');
    assert.equal(await page.locator('#position').inputValue(), '112');
    await page.locator('#position').press('Home');
    assert.ok(await page.isDisabled('#back'));
    await page.locator('#position').press('End');
    assert.ok(await page.isDisabled('#forward'));
    const compare = page.locator('#compare');
    assert.deepEqual(await compare.evaluate((v) => [v.videoWidth, v.videoHeight]), [704, 388]);
    await compare.click();
    await page.waitForFunction(() => document.querySelector('#compare').currentTime > 1);
    await compare.evaluate((v) => v.pause());
    assert.ok(await page.locator('video').evaluateAll((vs) => vs.every((v) => v.paused)));
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await page.getByRole('button', { name: 'Cheek lift' }).click();
    assert.equal(await page.locator('#position').inputValue(), '115');
    assert.equal(await page.locator('#metric').inputValue(), 'cheek');
    assert.equal(await page.locator('#now').textContent(), 'Smile 9.0 mm');
    assert.equal(await page.locator('#then').textContent(), 'Combed 9.0 mm');
    assert.equal(await page.locator('#change').textContent(), 'Change 0.0 mm');
    await page.getByRole('button', { name: 'Lip gap in “them”' }).click();
    assert.equal(await page.locator('#position').inputValue(), '209');
    assert.equal(await page.locator('#metric').inputValue(), 'gap');
    assert.equal(await page.locator('#now').textContent(), 'Smile 4.2 mm');
    assert.equal(await page.locator('#then').textContent(), 'Combed 4.2 mm');
    assert.equal(await page.locator('#change').textContent(), 'Change 0.0 mm');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await page.getByRole('link', { name: 'Watch the synchronized comparison' }).click();
    await page.waitForURL('**/evidence/smile-comparison.mp4');
    const combined = page.locator('video');
    await combined.evaluate(async (v) => {
      v.muted = true;
      await v.play();
    });
    await page.waitForFunction(() => document.querySelector('video').currentTime > 0.3);
    assert.deepEqual(await combined.evaluate((v) => [v.videoWidth, v.videoHeight]), [768, 424]);
    assert.ok(Math.abs((await combined.evaluate((v) => v.duration)) - 186 / 24) < 0.001);
    assert.deepEqual(errors, []);
    console.log('Motion, frame cues, English captions, synchronized comparison and phone layout passed');
  } finally {
    await browser.close();
  }
})();
