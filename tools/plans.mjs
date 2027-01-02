// THREE=<three.module.js> node tools/plans.mjs : writes data/plans/*.bin and src/plans_by.js, the plans the page need not work out (src/plans.js). Half a minute, no browser.
// Run it again whenever tools/test_plans.mjs says that a file is out of date.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { BY, OUT, THREE_AT, marks, page, work } from './plans_lib.mjs';
if (!THREE_AT) { console.error('THREE=<path of three.module.js 0.170> is needed'); process.exit(2); }
fs.writeFileSync(BY, page(marks())); fs.mkdirSync(OUT, { recursive: true }); const { out } = await work();
for (const [n, { bytes }] of Object.entries(out)) { const z = zlib.gzipSync(bytes, { level: 9, memLevel: 9 }); fs.writeFileSync(path.join(OUT, n + '.bin'), z); console.log(n, bytes.length, 'bytes,', z.length, 'packed'); }
process.exit(0);
