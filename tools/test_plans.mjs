// [THREE=<three.module.js>] node tools/test_plans.mjs : the plans in data/plans are what the page would work out today. With THREE every number of all of them, otherwise
// the roads' numbers, and of the walks the survey and the code they were made from.
import { spawnSync } from 'node:child_process'; import { THREE_AT, marks, open, work } from './plans_lib.mjs'; import { BY } from '../src/plans_by.js';
if (process.argv[2] === 'read') { const { seen, used, left } = await work(true); console.log(JSON.stringify({ seen, used, left })); process.exit(0); }
let bad = 0; const ok = (n, v, note = '') => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n + (note ? '  ' + note : '')); }, M = marks();
const { out, sums, seen } = await work(), fix = 'run tools/plans.mjs again';
for (const n of Object.keys(M)) {
  ok(n + ': made by the code of today', BY[n] === M[n], BY[n] === M[n] ? '' : fix); let b; try { b = open(n); } catch (e) { ok(n + ': file', false, e.message); continue; } const d = new DataView(b.buffer, b.byteOffset), sum = (out[n]?.sum || sums[n]).join();
  ok(n + ': file carries the mark of its code', d.getUint32(0, true) === M[n]); ok(n + ': made from the survey of today', d.getUint32(4, true) + ',' + d.getUint32(8, true) === sum, sum);
  if (out[n]) ok(n + ': equal in every byte', Buffer.compare(b, Buffer.from(out[n].bytes)) === 0, b.length + ' bytes'); else console.log('     ' + n + ': numbers not compared, no THREE');
}
if (THREE_AT) ok('all plans were worked out', Object.keys(M).every((n) => out[n]));
{ const r = spawnSync(process.execPath, [new URL(import.meta.url).pathname, 'read'], { encoding: 'utf8' }), l = (r.stdout || '').trim().split('\n').pop(); let q = {}; try { q = JSON.parse(l); } catch (e) { console.log(r.stderr.slice(0, 600)); }
  ok('a page that reads the files uses them', !q.left?.length && q.used?.length >= (THREE_AT ? 2 : 1), (q.used || []).join(', ') + ' ' + (q.left || []).join(', ')); ok('and has the same roads, ground maps and joints as one that works them out', q.seen === seen, seen); }
process.exit(bad ? 1 : 0);
