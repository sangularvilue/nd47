// Pose the real studio meshes off-screen, with a single fixed lens and distance.
const { runCache } = require('./browser.cjs');
const fs = require('node:fs');
const { resolve } = require('node:path');
const output = resolve(process.argv[2] || 'arm-study.png');
runCache(async (page) => {
  const data = await page.evaluate(async () => {
    const { createStage } = await import('./src/character/stage.mjs');
    const { cast } = await import('./src/character/recipe.mjs');
    const container = document.createElement('div');
    container.style.cssText = 'position:absolute;left:-800px;top:0;width:420px;height:470px';
    document.body.append(container);
    const stage = createStage(container);
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d');
    const poses = [
      ['Walk', 8 / 24, 0.13],
      ['Sit', 0, 0.52],
      ['Reach', 0, -0.35],
      ['Turn', 0.78, 0.28],
    ];
    canvas.width = 4 * 286;
    canvas.height = cast.length * 500;
    ctx.fillStyle = '#1e272f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '500 15px sans-serif';
    ctx.fillStyle = '#f5f7fa';
    for (const [row, r] of cast.entries()) {
      await stage.load(r, { level: 'studio', view: 'Body', zoom: 0.87 });
      for (const [col, [mode, t, yaw]] of poses.entries()) {
        Object.assign(stage.state, { mode, yaw });
        stage.render(t, true);
        const x = col * 286,
          y = row * 500;
        ctx.fillText(r.name + '   /   ' + mode, x + 16, y + 20);
        ctx.drawImage(stage.canvas, 67, 0, 286, 470, x, y + 30, 286, 470);
      }
    }
    container.remove();
    return canvas.toDataURL('image/png');
  });
  fs.writeFileSync(output, Buffer.from(data.split(',')[1], 'base64'));
});
