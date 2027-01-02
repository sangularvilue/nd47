// What tools/plans.mjs writes and tools/test_plans.mjs checks: the plans as the page would work them out on a phone, and the mark of the code they come from
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto';
export const ROOT = path.resolve(new URL('..', import.meta.url).pathname), OUT = path.join(ROOT, 'data/plans'), BY = path.join(ROOT, 'src/plans_by.js');
// three.js triangulates the squares of the walks: THREE=<three.module.js>, or CDN=<the folder of cached downloads the browser tests use>
const cached = process.env.CDN && path.join(process.env.CDN, encodeURIComponent('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js')); export const THREE_AT = process.env.THREE || (cached && fs.existsSync(cached) ? cached : null);
const text = (f) => fs.readFileSync(path.join(ROOT, f)), W = 'src/extras/walks/', part = (f, a, b) => { const t = text(f).toString(), i = t.indexOf(a), j = t.indexOf(b); if (i < 0 || j < i) throw new Error('not found in ' + f); return t.slice(i, j); };
const CODE = {
  roads: () => [text('src/roads.js')],
  walks: () => ['src/extras/walks.js', ...['plan', 'joints', 'squares', 'front', 'survey', 'pavers', 'oval'].map((n) => W + n + '.js'), 'src/axis.js', 'assets/godquad/ground_sdf.png', 'assets/godquad/mask.png'].map(text).concat(part('src/ground.js', 'export class GroundMaps', 'export const curbAt')),
};
const mark = (n) => { const h = createHash('sha256').update(text('src/plans.js')); for (const b of CODE[n]()) h.update(b); return h.digest().readUInt32LE(0); };
export const marks = () => Object.fromEntries(Object.keys(CODE).map((n) => [n, mark(n)]));
export const page = (m) => `// Written by tools/plans.mjs: the code each file in data/plans was made by\nexport const BY = { ${Object.entries(m).map(([k, v]) => k + ': ' + v).join(', ')} };\n`;
export const open = (n) => zlib.gunzipSync(fs.readFileSync(path.join(OUT, n + '.bin')));
// The modules that claim ground as they load, in the order in which the page loads them: what they claim is part of the survey (surveyed() in src/extras/walks.js)
export function claimers() {
  const seen = new Set(), out = [], go = (f) => { if (seen.has(f)) return; seen.add(f); const t = text(f).toString(); for (const m of t.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*'(\.[^']+)'|;\s*import\s[^'"]*?from\s*'(\.[^']+)'/gm)) go(path.join(path.dirname(f), m[1] || m[2])); if (/(?<!function )\bclaim\(/.test(t)) out.push(f.replace(/^src\//, '')); };
  go('src/main.js'); return out;
}
// { name: { sum, bytes } }. Without three.js the walks cannot be planned: then `sums` still says what survey they would be planned from
// read: take the plans from the files instead, as the page does. seen: a print of what the campus makes of them, the same either way
export async function work(read = false) {
  globalThis.__real = { keep: ['ground', 'street_paint'], three: THREE_AT && 'file://' + path.resolve(THREE_AT) }; const { campus, src } = await import('./nodeworld.mjs'), B = await src('plans.js'), out = {}, sums = {};
  if (read) { const f = globalThis.fetch; globalThis.fetch = (u) => (/data\/plans/.test(u) ? Promise.resolve(new Response(fs.readFileSync(path.join(ROOT, u)))) : f(u)); await B.fetchPlans(Object.keys(CODE)); }
  B.PLANS.give = (n, sum, bytes) => { out[n] = { sum, bytes }; }; const G = await src('ground.js'), C = await campus({ lite: true, ground2: { lite: true, turf: {}, gqs: await G.quadMap() } }); for (const f of claimers()) await src(f); await src('extras.js'); // whoever claims ground does so as it loads
  let joints = null; const any = globalThis.__any, scene = new Proxy({}, { get: (t, k) => (k === 'getObjectByName' ? () => null : k === 'add' ? (...l) => { joints = l.find((m) => m.name === 'joints') || joints; } : any()) }), walks = await src('extras/walks.js'); sums.walks = walks.surveyed(C.data, C.world.maps, fs.readFileSync(path.join(ROOT, 'data/walks.json'), 'utf8')).value;
  const seen = createHash('sha1').update(JSON.stringify(C.data.roads)); let laid = null; if (THREE_AT) laid = await walks.build({ scene, renderer: any(), quality: 'lite', lite: true, data: C.data, world: C.world, colliders: [] }); const { A, B: wear } = C.world.maps; seen.update(A).update(wear);
  if (laid) for (let x = -900; x < 1100; x += 45) for (let y = -1300; y < 900; y += 45) { laid.update(0, { x, y: 2, z: -y }); const g = joints.geometry; seen.update(new Uint8Array(g.attributes.aEnds.array.buffer, 0, g.instanceCount * 16)); } // every joint on the campus
  return { out, sums, used: B.PLANS.used, left: B.PLANS.left, seen: seen.digest('hex') };
}
