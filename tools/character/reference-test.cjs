// Exercise the local media clock with our own rendered excerpt. The CSV is a
// synthetic adapter fixture. It contains no data from a human performance.
const { run } = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const out = process.argv[2] || 'review';
fs.mkdirSync(out, { recursive: true });
run(
  async (page) => {
    await page.locator('.edit > details > summary').click();
    await page.selectOption('#captureRate', '24');
    const csv = ['Seconds,JawOpen,EyeBlinkLeft,EyeBlinkRight,Unused'];
    for (let i = 0; i < 60; i++) csv.push([i / 24, i / 120, i === 55 ? 1 : 0, i === 55 ? 1 : 0, 0].join(','));
    const data = { name: 'fixture.csv', mimeType: 'text/csv', buffer: Buffer.from(csv.join('\n')) };
    await page.setInputFiles('#trackFile', data);
    await page.waitForFunction(() => test.stage.actor.clip.tracks.jawOpen?.length === 60);
    assert.ok((await page.innerText('#captureInfo')).includes('Skipped Unused'));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#saveTracks')]);
    const saved = JSON.parse(fs.readFileSync(await dl.path()));
    assert.ok(Math.abs(saved.duration - 2.5) < 1e-6);
    assert.equal(saved.tracks.eyeBlink_L[55][1], 1);
    await page.setInputFiles('#trackFile', { ...data, buffer: Buffer.from('Seconds,JawOpen\n0,0\n0,0.7') });
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('unordered'));
    assert.equal(await page.innerText('#clip'), 'fixture.csv');
    await page.setInputFiles(
      '#referenceFile',
      path.join(__dirname, '../../docs/character/evidence/phrase.mp4'),
    );
    const ref = page.locator('#referenceMount video');
    await ref.waitFor({ state: 'visible' });
    await page.fill('#offset', '0.25');
    await page.press('#offset', 'Tab');
    await page.click('#next');
    const check = async (time) => {
      console.log('Comparing actor and media at', time.toFixed(3), 'seconds');
      await page.waitForFunction(
        (time) => {
          const v = document.querySelector('#referenceMount video');
          return (
            v.paused &&
            !v.seeking &&
            Math.abs(v.currentTime - time - 0.25) < 0.001 &&
            Math.abs(test.stage.state.time - time) < 0.001
          );
        },
        time,
        { timeout: 18000 },
      );
    };
    await check(1 / 24);
    await page.click('#previous');
    await check(0);
    // Pause in the page on the first eligible media timeupdate. The host can
    // take longer to deliver another click than the entire two-second clip.
    await ref.evaluate((video) => {
      const stop = () => {
        if (video.currentTime < 0.46 || video.paused) return;
        video.removeEventListener('timeupdate', stop);
        document.querySelector('#play').click();
      };
      video.addEventListener('timeupdate', stop);
    });
    await page.click('#play');
    await page.waitForFunction(
      () => document.querySelector('#referenceMount video').paused && test.stage.state.time > 0.2,
    );
    const at = await page.evaluate(() => test.stage.state.time);
    assert.ok(at > 0.2 && at <= 2.25);
    await check(at);
    await page.evaluate(() => test.seek(0.71));
    await check(0.71);
    await page.screenshot({ path: path.join(out, 'reference.png') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => test.stage.canvas.width === 390);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await page.click('#detach');
    assert.equal(await ref.count(), 0);
    await page.setInputFiles('#trackFile', {
      name: dl.suggestedFilename(),
      mimeType: 'application/json',
      buffer: fs.readFileSync(await dl.path()),
    });
    await page.waitForFunction(
      () =>
        document.querySelector('#clip').textContent.endsWith('.json') &&
        document.querySelector('#audio').disabled,
    );
    assert.ok(await page.isDisabled('#audio'));
    await page.click('#speech');
    await page.waitForFunction(() => test.stage.actor.clip.audio === 'cart.ogg');
    assert.ok(await page.isEnabled('#audio'));
    console.log(
      'Capture conversion, invalid file rejection, local media offset, playback, stepping and reload passed',
    );
  },
  { width: 1280, height: 840 },
);
