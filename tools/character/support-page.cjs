const {runCache} = require('./browser.cjs');
const assert = require('node:assert/strict');
runCache(async page => {
  const address = new URL('docs/character/corners.html',page.url());
  await page.setViewportSize({width: 375, height: 812});
  await page.goto(address.href);
  const menu = page.getByRole('combobox', {name:'Performance'});
  for (const [name, count, restraint] of [['plain', '836 → 22', 0], ['reading', '869 → 21', 100], ['short', '128 → 0', 100]]) {
    await menu.selectOption(name);
    await page.waitForFunction(expected => document.querySelector('#total').textContent.startsWith(expected),count);
    assert.equal(await page.locator('tbody tr').count(),10);
    const link = new URL(await page.getByRole('link',{name:'Soren'}).getAttribute('href'));
    assert.equal(link.searchParams.get('actor'),'Soren');
    assert.equal(link.searchParams.get('restraint'),String(restraint));
    assert.equal(link.searchParams.get('cornerSupport'),'100');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth && document.querySelector('img').naturalWidth > 0));
  }
  console.log('Verified all three reports and editor links at 375px');
});
