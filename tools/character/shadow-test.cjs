// Opus's stock test returns success at 0.95. The integration target for near figures is 0.98.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const dest = path.resolve(process.argv[2] || 'kit-check');
fs.mkdirSync(dest, { recursive: true });
const results = [];
for (const level of [0, 1, 2]) {
  const output = path.join(dest, 'level' + level);
  const r = spawnSync(process.execPath, [path.resolve(__dirname, '../shadowfit.cjs'), output, 'kit'], {
    env: { ...process.env, HEADS: '1', LOD: String(level) },
    encoding: 'utf8',
  });
  process.stdout.write(r.stdout);
  process.stderr.write(r.stderr);
  if (r.status || r.error || /GL_INVALID|GLSL|Shader Error|PAGE |failed to load/i.test(r.stdout))
    throw r.error || Error('Invalid shadow run for level ' + level);
  const values = JSON.parse(r.stdout.split(' cast nothing:')[0]);
  const people = Array.from({ length: 6 }, (_, j) => values['person ' + j]);
  if (!people.every((x) => Number.isFinite(x) && x >= 0.98 && x <= 1))
    throw Error('Kit silhouette overlap below 0.98 at level ' + level);
  results.push({ level, people, min: Math.min(...people) });
}
fs.writeFileSync(path.join(dest, 'overlap.json'), JSON.stringify(results, null, 2) + '\n');
