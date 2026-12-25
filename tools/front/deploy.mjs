// Puts worker.js in front of an address on your own Cloudflare account, with the public list of reports. Later releases of the game need no deployment.
//   node tools/front/deploy.mjs play.example.com               put it there (asks to sign in at Cloudflare if it has to)
//   node tools/front/deploy.mjs play.example.com --remove ID   take one report and its picture off the public list
//   node tools/front/deploy.mjs play.example.com --undo        take it away again; the address shows what it showed before, the reports are kept
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const [host, flag, id] = process.argv.slice(2), NAME = 'campus-front', DATA = 'campus-reports', SITE = 'https://sangularvilue.github.io/nd47';
if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host || '') || (flag && !['--undo', '--dry', '--remove'].includes(flag)) || (flag === '--remove' && !/^[\w-]{6,60}$/.test(id || ''))) { console.error('usage: node tools/front/deploy.mjs <address> [--remove ID | --undo | --dry]'); process.exit(1); }
const zone = host.split('.').slice(-2).join('.'), dir = mkdtempSync(join(tmpdir(), 'front-')), conf = (more) => writeFileSync(join(dir, 'wrangler.json'), JSON.stringify({ name: NAME, main: 'worker.js', compatibility_date: '2026-09-01', ...more }, null, 2));
const run = (...a) => execFileSync('npx', ['--yes', 'wrangler@4', ...a], { cwd: dir, stdio: 'inherit' });
const read = (...a) => execFileSync('npx', ['--yes', 'wrangler@4', ...a], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
const list = (...a) => { const s = read(...a).replace(/\x1b\[[0-9;]*m/g, ''), i = s.search(/^\[/m); if (i < 0) throw new Error('no list in the answer of wrangler ' + a.join(' ')); return JSON.parse(s.slice(i, s.lastIndexOf(']') + 1)); };
// one small database for the reports and one store for their pictures: made the first time, found again later
const database = () => list('d1', 'list', '--json').find((d) => d.name === DATA), pictures = () => list('kv', 'namespace', 'list').find((k) => k.title === DATA);
const signIn = () => { try { database(); } catch (e) { console.log('Cloudflare wants you to sign in: a page opens in your browser. Please allow it there within two minutes.'); run('login'); database(); } };
try {
  for (const f of ['worker.js', 'reports.js']) copyFileSync(join(dirname(fileURLToPath(import.meta.url)), f), join(dir, f));
  conf(); if (flag !== '--dry') signIn();
  if (flag === '--undo') run('delete', '--name', NAME);
  else if (flag === '--remove') { run('d1', 'execute', DATA, '--remote', '--yes', '--command', `DELETE FROM reports WHERE id = '${id}'`); run('kv', 'key', 'delete', id, '--namespace-id', pictures().id, '--remote'); } // id: letters, digits, _ and - only, see above
  else {
    const store = {}; if (!flag) {
      console.log('Looking for the store of the reports…'); if (!database()) read('d1', 'create', DATA); if (!pictures()) read('kv', 'namespace', 'create', DATA); const d = database(), k = pictures(); if (!d || !k) throw new Error('could not make the store for the reports');
      store.d1_databases = [{ binding: 'DB', database_name: DATA, database_id: d.uuid }]; store.kv_namespaces = [{ binding: 'PHOTOS', id: k.id }];
    }
    conf({ workers_dev: false, vars: { SITE }, ...store, routes: [{ pattern: `${host}/*`, zone_name: zone }] }); run('deploy', ...(flag ? ['--dry-run'] : []));
    if (!flag) { const at = async (p) => (await fetch(`https://${host}${p}`).catch(() => ({ ok: false }))).ok; await new Promise((r) => setTimeout(r, 4000)); const a = await at('/index.html'), b = await at('/reports/list'); console.log(a && b ? `https://${host} answers, and so does its list of reports.` : `deployed, but ${a ? 'the list of reports' : 'the page'} does not answer yet; try again in a minute.`); }
  }
} catch (e) { console.error(`\nThis did not work: ${(e.stderr || e.message || '').toString().trim().split('\n').slice(-6).join('\n')}`); process.exitCode = 1; } finally { rmSync(dir, { recursive: true, force: true }); }
