// Decode a kit shoe with the same palette, fold rows and quantization thresholds as kBody().
import { talkPose, applyPlants } from '../../src/character/nd47-kit/shot.mjs';
import { Terrain } from '../../src/terrain.js';
import { axisMove } from '../../src/axis.js';
import * as T from 'three';
import { readFile, writeFile } from 'node:fs/promises';
import { loadRig, loadGarment, makeCast } from '../../src/people2/kit.js';
import { addMotion } from '../../src/people2/motion.js';
const url = (path) => new URL('../../assets/' + path, import.meta.url);
const recipe = JSON.parse(await readFile(url('character/pal.json')));
const original = globalThis.fetch;
globalThis.fetch = async (f) => {
  const source = new URL(f);
  if (!source.href.startsWith(url('').href)) throw Error('Expected local ND47 asset');
  return new Response(await readFile(source));
};
const R = await loadRig('man');
const p = {
  sex: 'man',
  height: recipe.heightScale,
  build: recipe.build,
  wear: Object.fromEntries(Object.entries(recipe.garments).map(([slot, g]) => [slot, g.item])),
  dye: {},
  x: 0,
  y: 0,
  z: 0,
  h: 0,
  clip: 'pal',
  t: 0,
  fade: 1,
  skin: [1, 1, 1],
};
await addMotion(R, ['skin', ...Object.values(p.wear)]);
const cast = await makeCast(
  { man: R },
  [p],
  { fab: new T.DataArrayTexture(), shoe: new T.Texture(), shoeN: new T.Texture() },
  new T.Vector3(0, 1, 0),
);
if (!process.argv.includes('--collar')) globalThis.fetch = original;
const shoe = await loadGarment(R, 'sneaker');
const { state } = cast.swayOf(p);
const cam = new T.Vector3(0, 1.7, 3.5);
function deform(g, slot, i, local = false, level = 0) {
  const { position, aBi, aBw } = g.geo.attributes,
    xyz = position.array;
  const data = g.fold.image.data;
  let x = xyz[i * 3],
    y = xyz[i * 3 + 1],
    z = xyz[i * 3 + 2];
  const used = level === 0 ? g.S : Math.min(g.S, level === 1 ? 12 : 4);
  for (let j = 0; j < used; j++) {
    const s = g.H.sp[j] * state[R.B * 12 + slot + j],
      o = (j * 2 * g.rows * 1024 + i) * 4;
    x += s * Math.max(-127, data[o]);
    y += s * Math.max(-127, data[o + 1]);
    z += s * Math.max(-127, data[o + 2]);
  }
  let X = 0,
    Y = 0,
    Z = 0;
  for (let j = i * 4; j < i * 4 + 4; j++) {
    const w = aBw.array[j] / 255;
    if (w < 0.004) continue;
    const b = aBi.array[j] * 12;
    X += w * (state[b] * x + state[b + 1] * y + state[b + 2] * z + state[b + 3]);
    Y += w * (state[b + 4] * x + state[b + 5] * y + state[b + 6] * z + state[b + 7]);
    Z += w * (state[b + 8] * x + state[b + 9] * y + state[b + 10] * z + state[b + 11]);
  }
  if (local) return new T.Vector3(X, Y, Z);
  const c = Math.cos(p.h),
    s = Math.sin(p.h);
  const u = (c * X + s * Z) * p.height + p.x,
    w = (c * Z - s * X) * p.height - p.y;
  return [u, Y * p.height + p.z - ground.h(u, -w), w];
}
const dtm = Buffer.from(await readFile(url('../data/dtm.b64.txt'), 'utf8'), 'base64');
const ground = new Terrain(
  dtm.buffer.slice(dtm.byteOffset, dtm.byteOffset + dtm.length),
  JSON.parse(await readFile(url('../data/campus.json'))).bounds,
);
const vertices = [...new Set(shoe.ix[0].array)];
const feet = [1, -1].map((sign) => vertices.filter((i) => sign * shoe.geo.attributes.position.getX(i) > 0));
const rate = 120;
const track = { rate, keys: [] },
  palette = cast.swayOf(p);
const update = (i, hz, fix) => {
  const a = talkPose(R, p.height, i / hz);
  Object.assign(p, a, { clip: a.body, z: ground.h(a.x, a.y), h: a.heading || 0 });
  cast.update(0, cam);
  if (fix) applyPlants(palette, track, i / hz);
};
if (process.argv.includes('--axis')) {
  const distances = [];
  for (let i = 0; i <= 2640; i++) {
    const { x, y } = talkPose(R, p.height, i / 240);
    const [east, south] = axisMove(x, y);
    if (east || south) throw Error('Path crosses new axis at ' + i / 240);
    distances.push((x - 19.4) * Math.sin(0.0412241) - (y + 28.5) * Math.cos(0.0412241));
  }
  console.log({ samples: distances.length, minB: Math.min(...distances), maxB: Math.max(...distances) });
} else if (process.argv.includes('--collar')) {
  const { collarAudit } = await import('./kit-collar.mjs');
  const clothes = await Promise.all([p.wear.top, p.wear.bottom].map((g) => loadGarment(R, g)));
  const checks = await collarAudit({ url, R, p, cast, palette, recipe, clothes, update, deform });
  globalThis.fetch = original;
  console.log(JSON.stringify(checks, null, 2));
} else if (process.argv.includes('--cloth')) {
  const { measure } = await import('./kit-layers.mjs');
  const clothes = await Promise.all([p.wear.top, p.wear.bottom, 'skin'].map((g) => loadGarment(R, g)));
  const data = measure(clothes, update, deform, p, palette);
  console.log(JSON.stringify(data, null, 2));
} else {
  const n = rate * 11;
  const rows = [[], []];
  for (let i = 0; i <= n; i++) {
    update(i, rate, false);
    for (const [side, list] of feet.entries()) {
      const vs = list.map((j) => deform(shoe, 16, j));
      const low = Math.min(...vs.map((v) => v[1]));
      const prev = rows[side].at(-1);
      let dx = 0,
        dz = 0,
        sum = 0;
      if (prev)
        for (let j = 0; j < vs.length; j++) {
          const v = vs[j],
            u = prev.vs[j],
            w = Math.max(0, 0.005 - Math.max(v[1] - low, u[1] - prev.low));
          dx += w * (v[0] - u[0]);
          dz += w * (v[2] - u[2]);
          sum += w;
        }
      if (prev) delete prev.vs;
      rows[side].push({ vs, dx: sum ? dx / sum : 0, dz: sum ? dz / sum : 0, low, h: p.h, clip: p.clip });
    }
  }
  const lerp = (a, b, f) => a + (b - a) * f;
  // A swinging toe can skim the floor. Require both low height and low velocity to
  // anchor a foot. Lift moving toes clear rather than pinning them halfway through a step.
  for (let i = 0; i <= n; i++) {
    const cost = rows.map((list) => {
      const a = list[i],
        b = list[i + 1] || a;
      a.speed = Math.max(Math.hypot(a.dx, a.dz), Math.hypot(b.dx, b.dz));
      return a.low + 4 * a.speed;
    });
    rows.forEach((list, side) => {
      const a = list[i];
      a.support = a.low < 0.012 && a.speed < 0.004;
      a.clearance = Math.min(0.009, Math.max(0, (a.speed - 0.002) * 3.4));
      if (cost[side] <= cost[1 - side]) {
        a.support = true;
        a.clearance = 0;
      }
    });
  }
  for (const list of rows) {
    // Begin support one key early so there is no airborne interval on a switch of feet.
    const endKeys = list.map((v) => v.support);
    for (let i = 0; i < n; i++) if (endKeys[i + 1]) list[i].support = true;
    let start = 0;
    while (start <= n) {
      if (!list[start].support) {
        start++;
        continue;
      }
      let end = start;
      while (end < n && list[end + 1].support) end++;
      let x = 0,
        z = 0;
      const phase = list.slice(start, end + 1);
      phase.forEach((v, i) => {
        v.x = x -= i ? v.dx : 0;
        v.z = z -= i ? v.dz : 0;
      });
      for (const key of ['x', 'z']) {
        const mid = phase.reduce((a, v) => a + v[key], 0) / phase.length;
        for (const v of phase) v[key] -= mid;
      }
      start = end + 1;
    }
    for (let i = 0; i <= n; i++) {
      const a = list[i];
      a.y = a.support ? -a.low - 0.001 : Math.max(0, a.clearance - a.low);
      if (a.x !== undefined) continue;
      let l = i,
        r = i;
      while (l > 0 && list[l].x === undefined) l--;
      while (r < n && list[r].x === undefined) r++;
      const k = (i - l) / Math.max(1, r - l);
      for (const key of ['x', 'z']) a[key] = lerp(list[l][key] || 0, list[r][key] || 0, k);
    }
  }
  for (let i = 0; i <= n; i++)
    track.keys.push(
      rows.flatMap((list) => {
        const { x, y, z, h } = list[i],
          c = Math.cos(h),
          s = Math.sin(h);
        return [c * x - s * z, y, s * x + c * z].map((v) => Math.round((v / p.height) * 10000));
      }),
    );
  function audit(fix) {
    const result = {};
    let maxLift = -Infinity;
    let prev = new Map(),
      worst = 0,
      when = 0;
    for (let i = 0; i <= n * 2; i++) {
      update(i, rate * 2, fix);
      const group = (result[p.clip] ??= { frames: 0, sink: 0, slide: 0 });
      group.frames++;
      let nearest = Infinity;
      for (const j of vertices) {
        const [x, y, z] = deform(shoe, 16, j);
        nearest = Math.min(nearest, y);
        group.sink = Math.max(group.sink, Math.round(-y * 10000) / 10);
        if (y > 0.004) {
          prev.delete(j);
          continue;
        }
        if (!prev.has(j)) prev.set(j, { x, z, i });
        const u = prev.get(j);
        const drift = Math.round(10000 * Math.hypot(x - u.x, z - u.z)) / 10;
        group.slide = Math.max(group.slide, drift);
        if (drift > worst) {
          worst = drift;
          when = [u.i, i].map((k) => k / (rate * 2));
        }
      }
      maxLift = Math.max(maxLift, Math.round(nearest * 10000) / 10);
    }
    return { maxLift, byClip: result, worst, when };
  }
  const report = {
    hz: rate * 2,
    seconds: n / rate,
    vertices: vertices.length,
    maxCorrectionMm: Math.max(...track.keys.flat().map(Math.abs)) / 10,
    raw: audit(false),
    planted: audit(true),
  };
  console.log(JSON.stringify(report, null, 2));
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(track) + '\n');
  if (
    report.planted.worst >= 15 ||
    Object.values(report.planted.byClip).some((v) => v.sink >= 5) ||
    report.planted.maxLift > 3
  )
    throw Error('Pal shoe contacts failed');
}
