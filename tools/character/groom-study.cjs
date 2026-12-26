// Hold the camera and performance fixed across the WebGL representations.
const { runCache } = require('./browser.cjs');
const fs = require('node:fs');
const output = process.argv[2] || 'groom.png';
runCache(async (page) => {
  const data = await page.evaluate(async () => {
    const { createStage } = await import('./src/character/stage.mjs');
    const { cast } = await import('./src/character/recipe.mjs');
    const container = document.createElement('div');
    container.style.cssText = 'position:absolute;left:-800px;top:0;width:384px;height:384px';
    document.body.append(container);
    const stage = createStage(container);
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d');
    const levels = ['film', 'studio', 'game', 'mobile'];
    canvas.width = 320 * levels.length;
    canvas.height = cast.length * 222;
    ctx.fillStyle = '#1e272f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '500 15px sans-serif';
    ctx.fillStyle = '#f5f7fa';
    for (const [row, r] of cast.entries()) {
      for (const [col, level] of levels.entries()) {
        await stage.load(r, { level, view: 'Face', zoom: 0.84, yaw: 0.145, time: 115 / 24 });
        const x = col * 320,
          y = row * 222;
        ctx.fillText(r.name + '   /   ' + r.cut + '   /   ' + level, x + 14, y + 21);
        ctx.drawImage(stage.canvas, 32, 0, 320, 192, x, y + 30, 320, 192);
      }
    }
    container.remove();
    return canvas.toDataURL('image/png');
  });
  fs.writeFileSync(output, Buffer.from(data.split(',')[1], 'base64'));
});
