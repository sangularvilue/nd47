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
  for (const f of readdirSync(join(source, dir), { withFileTypes: true }))
    if (f.isFile() && !['pal.json', 'pal-plants.json'].includes(f.name)) copy(dir + '/' + f.name);
}
for (const file of [
  'src/people2/outfit.js',
  'src/crowd/acts.js',
  'README.md',
  'assets/people2/LICENSE.txt',
  'assets/people2/man_c.webp',
  'assets/people2/man_d.webp',
  'assets/people2/man_n.webp',
])
  copy(file);
copy('docs/character/CONTRACT.md');
copy('vendor/three.module.js', join(three, 'three.module.js'));
copy('vendor/LICENSE', join(three, '../LICENSE'));
const index = readFileSync(join(source, 'character.html'), 'utf8').replace(
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
  './vendor/three.module.js',
);
if (index.includes('cdn.jsdelivr.net')) throw Error('Expected the pinned Three r170 module');
for (const f of ['index.html', 'character.html']) writeFileSync(join(out, f), index);
writeFileSync(
  join(out, 'START.txt'),
  [
    'ND47 character studio',
    '',
    'Run a static HTTP server from this directory, for example',
    'python -m http.server 4173 --bind 127.0.0.1',
    '',
    'Open http://127.0.0.1:4173/ in a browser with WebGL 2.',
    'Open http://127.0.0.1:4173/character.html?take=audition for ten editable actors on one performance.',
    'Save JSON preserves the recipe. Performance & export accepts human.v1 JSON and numeric capture CSV.',
    'Choose the CSV frame rate first for non-drop timecode. The required columns are described in docs/character/CONTRACT.md.',
    'Choose media pairs local video or audio with the loaded performance. Save tracks exports only the performance JSON.',
    'Use the audio control in Talk mode to hear the supplied narration.',
    'Performance & export > Pitch take opens the recital at frame 50. Save tracks keeps the pitch cues.',
    'Pitch take > Expression intensity adjusts the brow, cheek, jaw and mouth corners. Smile uses 85%.',
    'Film take opens the revised look at frame 133. Gaze & eyelids adds timed corrections. Save tracks preserves the keys.',
    'The editor previews the WebGL rig. The offline clips use Cycles with the same guides and a denser groom.',
    'Build > Growth stage changes head, face and limb proportions and adjusts the height and weight ranges.',
    'Credits and license information are in assets/character/NOTICE.md and vendor/LICENSE.',
    ...(process.argv.includes('--review')
      ? [
          'Review the clips at http://127.0.0.1:4173/docs/character/review.html',
          'Select frame 111 to compare lip closure. Use the hair slider below the speech players at frame 115.',
        ]
      : []),
    '',
  ].join('\n'),
);
if (process.argv.includes('--review')) {
  copy('docs/character/review.html');
  copy('docs/character/cast.html');
  copy('docs/character/age-study.html');
  copy('docs/character/screening.html');
  for (const name of readdirSync(join(source, 'docs/character/evidence')))
    copy('docs/character/evidence/' + name);
}
console.log(out);
