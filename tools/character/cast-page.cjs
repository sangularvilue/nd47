const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const actors = require('../../assets/character/audition.json');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
    await page.goto(new URL('docs/character/cast.html', process.env.STUDIO_URL || 'http://127.0.0.1:4173/').href);
    await page.waitForFunction(() => document.querySelectorAll('#grid a').length === 10 &&
      [...document.querySelectorAll('video')].every(v => v.readyState >= 1));
    assert.deepEqual(await page.locator('#grid a').evaluateAll(links =>
      links.map(a => new URL(a.href).searchParams.get('actor'))), actors.map(a => a.name));
    assert.deepEqual(await page.locator('img[src="evidence/cast.png"]').evaluate(i => [i.naturalWidth, i.naturalHeight]), [2240, 1004]);
    assert.deepEqual(await page.locator('#lashes img').evaluate(async image => {
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }), [966, 312]);
    assert.deepEqual(await page.locator('#chamber video').evaluate(v =>
      [v.videoWidth, v.videoHeight, v.muted, v.loop]), [384, 576, true, true]);
    assert.deepEqual(await page.locator('#chamber img').evaluate(async image => {
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }), [768, 768]);
    for (const suffix of ['-off', '']) {
      await page.check('#orbit input[value="' + suffix + '"]');
      const files = await page.locator('#orbit img').evaluateAll(async images => {
        await Promise.all(images.map(i => i.decode()));
        return images.map(i => i.src.split('/').at(-1));
      });
      assert.deepEqual(files, ['Reed', 'Imani', 'Soren'].map(a => 'orbit-' + a + suffix + '.jpg'));
    }
    assert.deepEqual(await page.locator('#crowns img').evaluateAll(async images => {
      await Promise.all(images.map(image => image.decode()));
      return images.map(image => [image.naturalWidth, image.naturalHeight]);
    }), [[1484, 744], [480, 110]]);
    assert.deepEqual(await page.locator('#iris-layer img').evaluateAll(async images => {
      await Promise.all(images.map(image => image.decode()));
      return images.map(image => [image.naturalWidth, image.naturalHeight]);
    }), [[1024, 768], [644, 300]]);
    assert.deepEqual(await page.locator('#iris-layer video').evaluate(v =>
      [v.videoWidth, v.videoHeight, v.muted, v.loop]), [640, 320, true, true]);
    assert.deepEqual(await page.locator('#temples img').evaluateAll(async images => {
      await Promise.all(images.map(image => image.decode()));
      return images.map(image => [image.naturalWidth, image.naturalHeight]);
    }), [[966, 624], [966, 644]]);
    assert.deepEqual(await page.locator('#silver img').evaluateAll(async images => {
      await Promise.all(images.map(image => image.decode()));
      return images.map(image => [image.naturalWidth, image.naturalHeight]);
    }), [[1170, 472], [966, 644]]);
    for (const [i, length] of [7.75, 4, 4, 4, 4, 4, 4, 4, 3, 3, 4, 4, 4, 4, 1, 1, 7.75, 1, 3, 3, 2].entries()) {
      const video = page.locator('video').nth(i);
      assert.ok(Math.abs(await video.evaluate(v => v.duration) - length) < 0.002);
      await video.evaluate(v => { v.muted = true; return v.play(); });
      await page.waitForFunction(i => document.querySelectorAll('video')[i].currentTime > 0.25, i);
      await video.evaluate(v => v.pause());
    }
    for (const original of [true, false]) {
      await page.locator('#originalShapes').setChecked(original);
      const links = await page.locator('#contourCards a').evaluateAll(nodes => nodes.map(a => a.href));
      assert.equal(links.length, 10);
      for (const [i, link] of links.entries()) {
        const q = new URL(link).searchParams;
        assert.equal(q.get('actor'), require('../../assets/character/ages.json')[i].name);
        assert.equal(q.has('contour'), !original);
      }
      const size = await page.locator('#contourCards span').first().evaluate(async tile => {
        const image = new Image();
        image.src = getComputedStyle(tile).backgroundImage.slice(5, -2);
        await image.decode();
        return [image.width, image.height];
      });
      assert.deepEqual(size, [1920, 768]);
    }
    assert.deepEqual(await page.locator('#rangeCards a').evaluateAll(nodes =>
      nodes.map(a => new URL(a.href).search)), require('../../assets/character/ages.json')
      .map(a => '?take=quiet&cast=ages&actor=' + a.name + '&frame=115'));
    assert.deepEqual(await page.evaluate(async () => {
      const sheet = new Image();
      sheet.src = 'evidence/quiet-range.jpg';
      await sheet.decode();
      return [sheet.width, sheet.height];
    }), [2240, 896]);
    const curls = await page.locator('#curls img').evaluateAll(async images => {
      await Promise.all(images.map(img => img.decode()));
      return images.map(img => [img.naturalWidth, img.naturalHeight]);
    });
    assert.deepEqual(curls, [...Array(4).fill([512, 512]), ...Array(2).fill([1024, 1104])]);
    await page.click('#releaseStudy summary');
    const release = page.locator('#releaseFrame');
    for (const [key, frame] of [['Home', 108], ['ArrowRight', 108.5], ['End', 110]]) {
      await release.press(key);
      assert.equal(await page.locator('#releaseTime').textContent(), 'Frame ' + frame);
      assert.equal(await page.locator('#releaseStudy').evaluate(el => el.style.getPropertyValue('--column')),
        (frame - 108) * 50 + '%');
    }
    assert.deepEqual(await page.evaluate(async () => {
      const sheet = new Image();
      sheet.src = 'evidence/soren-release.png';
      await sheet.decode();
      return [sheet.width, sheet.height];
    }), [1395, 372]);
    await page.click('#releaseStudy summary');
    const split = page.locator('#skinMove');
    for (const key of ['Home', 'End']) {
      await split.press(key);
      const value = key === 'Home' ? '0%' : '100%';
      assert.equal(await page.locator('#skinPair').evaluate(el => el.style.getPropertyValue('--cut')), value);
    }
    const pair = page.locator('#skinPair');
    await pair.click({ position: { x: (await pair.boundingBox()).width / 4, y: 26 } });
    assert.equal(await split.inputValue(), '25');
    const cards = page.locator('#portraits a');
    assert.equal(await cards.count(), actors.length);
    await page.waitForFunction(() => [...document.querySelectorAll('#portraits img')].every(i => i.complete));
    const sizes = await cards.evaluateAll(nodes => nodes.map(card => {
      const img = card.querySelector('img');
      return [img.naturalWidth, img.naturalHeight];
    }));
    for (const dims of sizes) assert.deepEqual(dims, [1792, 448]);
    for (const [index, n] of [0, 111, 115, 123].entries()) {
      await page.click('#poses button[data-frame="' + n + '"]');
      const selected = await cards.evaluateAll(nodes => nodes.map(card => {
        const crop = card.querySelector('span').getBoundingClientRect();
        const image = card.querySelector('img').getBoundingClientRect();
        return [new URL(card.href).search, Math.round((crop.left - image.left) / crop.width)];
      }));
      assert.deepEqual(selected, actors.map(a => ['?take=quiet&actor=' + a.name + '&frame=' + n, index]));
    }
    for (const id of [4, 5, 6, 8]) {
      await page.selectOption('#subject', String(id));
      for (const [slot, frame] of [0, 111, 115, 123].entries()) {
        await page.selectOption('#moment', String(frame));
        await page.waitForFunction(() => [...document.querySelectorAll('#retakes img')].every(i => i.complete));
        const rows = await page.locator('#retakes img').evaluateAll(images => images.map(i => {
          const tile = i.parentElement.getBoundingClientRect(), rect = i.getBoundingClientRect();
          return [i.naturalWidth, i.naturalHeight, Math.round((tile.left - rect.left) / tile.width),
            Math.round((tile.top - rect.top) / tile.height)];
        }));
        assert.deepEqual(rows, [[1792, 896, slot, 0], [1792, 896, slot, 1]]);
        const query = await page.locator('#editRetake').evaluate(link => new URL(link.href).search);
        assert.equal(query, '?take=quiet&actor=' + actors[id].name + '&frame=' + frame);
      }
    }
    assert.deepEqual(await page.locator('#smile img').evaluate(async image => {
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }), [1158, 1158]);
    assert.deepEqual(await page.locator('#smile a[href*="character.html"]').evaluateAll(links =>
      links.map(a => new URL(a.href).search)),
      ['Reed', 'Imani', 'Soren'].map(actor => '?take=flow&warmth=100&actor=' + actor + '&frame=136'));
    assert.deepEqual(await page.locator('#concern img').evaluate(async image => {
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }), [1064, 440]);
    const take = page.locator('#take');
    for (const [selector, frame] of [['[data-at="123"]', 123], ['#back', 122], ['#forward', 123], ['[data-at="200"]', 200], ['[data-at="220"]', 220]]) {
      await page.click(selector);
      await page.waitForFunction(n => {
        const video = document.getElementById('take');
        return video.paused && !video.seeking && Math.floor(video.currentTime * 24) + 50 === n;
      }, frame);
      assert.equal(await page.innerText('#source'), 'Frame ' + frame);
      const params = await page.locator('#editPose').evaluate(a => new URL(a.href).search);
      assert.equal(params, '?take=flow&actor=Reed&frame=' + frame);
    }
    for (const rate of [0.5, 1]) {
      await page.click('#slow');
      assert.equal(await take.evaluate(t => t.playbackRate), rate);
    }
    await page.click('#slow');
    for (const name of ['mature', 'quiet', 'story', 'warmth', 'attention', 'diction', 'inflection', 'warning', 'response', 'glance', 'flow']) {
      await page.click('[data-reading="' + name + '"]');
      await page.waitForFunction(name => {
        const film = document.getElementById('take');
        return !document.querySelector('[data-reading]').disabled && !film.seeking &&
          document.getElementById('editPose').href.endsWith('?take=' + ({glance:'flow&warmth=100&attention=100&diction=100&inflection=100&warning=100&response=100&settle=100&recovery=100',response:'flow&warmth=100&attention=100&diction=100&inflection=100&warning=100&response=100',warning:'flow&warmth=100&attention=100&diction=100&inflection=100&warning=100',inflection:'flow&warmth=100&attention=100&diction=100&inflection=100&eyeSmile=0',diction:'flow&warmth=100&attention=100&diction=100&eyeSmile=0',warmth:'flow&warmth=100',attention:'flow&warmth=100&attention=100'}[name] || name) + '&actor=Reed&frame=220');
      }, name);
      assert.equal(await take.evaluate(t => Math.floor(t.currentTime * 24) + 50), 220);
      assert.equal(await take.evaluate(t => t.playbackRate), 0.5);
    }
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 850 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    const deepLink = new URL(page.url());
    deepLink.search = '?reading=attention';
    deepLink.hash = 'reading';
    await page.goto(deepLink.href);
    await page.waitForFunction(() => document.querySelector('[data-reading="attention"]').getAttribute('aria-pressed') === 'true'
      && document.getElementById('take').readyState >= 1);
    await page.click('#reading [data-at="128"]');
    await page.waitForFunction(() => document.getElementById('editPose').href.endsWith(
      '?take=flow&warmth=100&attention=100&actor=Reed&frame=128'));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
    deepLink.search = '?reading=warning';
    await page.goto(deepLink.href);
    await page.waitForFunction(() => document.querySelector('[data-reading="warning"]').getAttribute('aria-pressed') === 'true'
      && document.getElementById('take').readyState >= 1);
    await page.click('#reading [data-at="217"]');
    await page.waitForFunction(() => document.getElementById('editPose').href.endsWith(
      'warning=100&actor=Reed&frame=217'));
    assert.deepEqual(await page.locator('#lid-lift img').evaluate(async img => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }), [768, 768]);
    assert.deepEqual(await page.locator('#response img').evaluateAll(images =>
      Promise.all(images.map(async image => {
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }))), [[904, 400], [1056, 726], [828, 544]]);
    assert.deepEqual(await page.locator('#glance video').evaluate(v =>
      [v.videoWidth, v.videoHeight]), [768, 384]);
    assert.deepEqual(await page.locator('#glance img').evaluate(async image => {
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }), [702, 468]);
    assert.deepEqual(await page.locator('#settle video').evaluate(v =>
      [v.videoWidth, v.videoHeight, v.muted, v.loop]), [384, 384, true, true]);
    assert.deepEqual(await page.locator('#settle img').evaluate(async image => {
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }), [1152, 384]);
    assert.deepEqual(await page.locator('#nape img').evaluateAll(images =>
      Promise.all(images.map(async image => {
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }))), [[1416, 708], [948, 1074]]);
    assert.deepEqual(errors, []);
    console.log('Ten cast links, full sheet, synchronized studies and phone layout passed');
  } finally {
    await browser.close();
  }
})();
