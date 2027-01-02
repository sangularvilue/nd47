const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    for (const width of [390, 1366]) {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      const url = new URL('docs/character/sheen.html', process.env.STUDIO_URL || 'http://127.0.0.1:4173/');
      assert.ok((await page.goto(url.href)).ok());
      for (const mode of ['sheen', 'loft', 'relief', 'sheen']) {
        await page.locator('[data-mode="' + mode + '"]').click();
        await page.evaluate(async mode => {
          if (document.documentElement.scrollWidth > innerWidth) throw Error('Page exceeds viewport');
          if (document.querySelector('#gap').hidden === (mode === 'loft')) throw Error('Wrong gap study');
          const images = [...document.querySelectorAll('figure img')], links = [...document.querySelectorAll('nav a')];
          if (images.length !== 2 || links.length !== 2) throw Error('Missing pair');
          await Promise.all(images.map(img => img.decode()));
          for (const [i, name] of ['Celia', 'Imani'].entries()) {
            const img = images[i], url = new URL(links[i].href);
            if (img.naturalWidth !== (mode === 'relief' ? 640 : 1536) ||
                img.naturalHeight !== (mode === 'relief' ? 348 : 768) ||
                !img.src.endsWith(mode + '-' + name.toLowerCase() + '.webp') ||
                url.searchParams.get('actor') !== name || url.searchParams.get('frame') !== '135' ||
                url.searchParams.get('crownBreak') !== (mode === 'loft' ? '100' : '0'))
              throw Error('Wrong image or editor link for ' + name);
          }
        }, mode);
      }
      console.log(width, 'all six image pairs and editor links passed');
      await page.close();
    }
  } finally { await browser.close(); }
})();
