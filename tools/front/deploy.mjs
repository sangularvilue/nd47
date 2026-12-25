// Puts worker.js in front of an address on your own Cloudflare account. Once is enough: later releases of the game need no deployment.
//   node tools/front/deploy.mjs play.example.com          put it there (asks wrangler to sign in if it has to)
//   node tools/front/deploy.mjs play.example.com --undo   take it away again; the address shows what it showed before
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const [host, flag] = process.argv.slice(2), NAME = 'campus-front', SITE = 'https://sangularvilue.github.io/nd47';
if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host || '') || (flag && !['--undo', '--dry'].includes(flag))) { console.error('usage: node tools/front/deploy.mjs <address> [--undo | --dry]'); process.exit(1); }
const zone = host.split('.').slice(-2).join('.'), dir = mkdtempSync(join(tmpdir(), 'front-'));
try {
  copyFileSync(join(dirname(fileURLToPath(import.meta.url)), 'worker.js'), join(dir, 'worker.js'));
  writeFileSync(join(dir, 'wrangler.json'), JSON.stringify({ name: NAME, main: 'worker.js', compatibility_date: '2026-09-01', workers_dev: false, vars: { SITE }, routes: [{ pattern: `${host}/*`, zone_name: zone }] }, null, 2));
  const args = flag === '--undo' ? ['delete', '--name', NAME] : ['deploy', ...(flag === '--dry' ? ['--dry-run'] : [])];
  execFileSync('npx', ['--yes', 'wrangler@4', ...args], { cwd: dir, stdio: 'inherit' });
  if (!flag) { const r = await fetch(`https://${host}/index.html`).catch((e) => ({ ok: false, status: e.message })); console.log(r.ok ? `https://${host} answers.` : `deployed, but https://${host} says ${r.status}; try again in a minute.`); }
} finally { rmSync(dir, { recursive: true, force: true }); }
