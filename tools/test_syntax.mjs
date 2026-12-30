// Every file under src parses as a module. The other node tests never load the halls, so a slip there would pass them.
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const src = new URL('../src/', import.meta.url), files = readdirSync(src, { recursive: true }).filter((f) => /\.m?js$/.test(f));
let bad = 0;
for (const f of files) { const r = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(new URL(f, src)), encoding: 'utf8' }); if (r.status) { bad++; console.error(f + '\n' + r.stderr.split('\n').slice(0, 5).join('\n')); } }
console.log(`${files.length} files, ${bad} do not parse`);
process.exit(bad || !files.length ? 1 : 0);
