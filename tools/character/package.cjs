// Build a self-contained static distribution outside the ND47 tree.
const { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } = require('node:fs');
const { resolve, join, dirname } = require('node:path');
const source = resolve(__dirname, '../..');
const out = resolve(process.argv[2] || 'character-dist');
const three = dirname(require.resolve('three'));
const copy = (name, original = join(source, name)) => {
  const destination = join(out, name);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(original, destination);
};
for (const dir of ['src/character', 'assets/character']) {
  for (const f of readdirSync(join(source, dir))) copy(dir + '/' + f);
}
for (const file of [
  'src/people2/outfit.js',
  'README.md',
  'assets/people2/LICENSE.txt',
  'assets/people2/man_c.webp',
  'assets/people2/man_d.webp',
  'assets/people2/man_n.webp',
])
  copy(file);
copy('vendor/three.module.js', join(three, 'three.module.js'));
copy('vendor/LICENSE', join(three, '../LICENSE'));
const index = readFileSync(join(source, 'character.html'), 'utf8').replace(
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
  './vendor/three.module.js',
);
if (index.includes('cdn.jsdelivr.net')) throw Error('Expected the pinned Three r170 module');
for (const f of ['index.html', 'character.html']) writeFileSync(join(out, f), index);
console.log(out);
