// Compare Film mesh geometry in Node with full contact solvers and no textured eyeballs.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { faceRig } from '../../src/character/face.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';
import { sample } from '../../src/character/performance.mjs';
import { withContour } from '../../src/character/contour.mjs';

const [track, option] = process.argv.slice(2);
if (!track || (option && !['--smoke', '--lift'].includes(option))) {
  throw Error('Usage: node tools/character/lid-weight-audit.mjs track.json [--smoke|--lift]');
}
const read = (file) => readFileSync(new URL('../../assets/character/' + file, import.meta.url));
const clip = JSON.parse(readFileSync(track));
const asset = readPack(Uint8Array.from(gunzipSync(read('face0.bin.gz'))).buffer);
const cast = JSON.parse(read('ages.json'));
const smoke = option === '--smoke';
const strength = option === '--lift' ? -100 : 100;
const actors = smoke ? cast.slice(0, 1) : cast;
const frames = Array.from({ length: smoke ? 1 : 186 }, (_, i) => 50 + i);
const source = (id) => {
  const i = asset.src.indexOf(id);
  if (i < 0) throw Error('Missing landmark ' + id);
  return i * 3;
};
const eyes = [['R', 0], ['L', 2214]].map(([side, offset]) => ({
  side,
  top: source(1539 + offset),
  lower: Array.from({ length: 16 }, (_, i) => source(1523 - i + offset)),
  rim: Array.from({ length: 38 }, (_, i) => source(1508 + i + offset)),
}));

const mouthY = (asset.pos[source(5533) + 1] + asset.pos[source(5517) + 1]) / 2;
const mouth = [];
for (let i = 0; i < asset.pos.length; i += 3) {
  if (Math.abs(asset.pos[i]) < 0.048 && Math.abs(asset.pos[i + 1] - mouthY) < 0.022) {
    mouth.push(i);
  }
}

function gap(p, { top, lower, side }) {
  const x = Math.abs(p[top]);
  for (let i = 1; i < lower.length; i++) {
    const a = lower[i - 1], b = lower[i];
    const lo = Math.abs(p[a]), hi = Math.abs(p[b]);
    if (lo <= x && x <= hi && hi > lo) {
      const y = p[a + 1] + (p[b + 1] - p[a + 1]) * (x - lo) / (hi - lo);
      return p[top + 1] - y;
    }
  }
  throw Error('No lower rim below upper landmark for eye ' + side);
}

function sameVertices(before, after, indices) {
  return indices.every((i) =>
    before[i] === after[i] && before[i + 1] === after[i + 1] && before[i + 2] === after[i + 2]);
}

const audit = actors.map((actor) => {
  const recipe = withContour(actor);
  const face = faceRig(recipe, { ...tiers.mobile, face: 0 }, { ...asset, eyes: [] }, null, null);
  const p = face.mesh.geometry.attributes.position.array;
  const mm = 1000 * face.head.scale.y * recipe.height / 177;
  const before = new Float32Array(p.length);
  const rows = frames.map((frame) => {
    const t = frame / 24;
    const values = sample(clip, t, true);
    face.animate(values, t, undefined, recipe.eyeSmile, recipe.crownRound, 0);
    before.set(p);
    face.animate(values, t, undefined, recipe.eyeSmile, recipe.crownRound, strength);
    if (!sameVertices(before, p, mouth)) throw Error(actor.name + ' mouth moved at frame ' + frame);
    const eyesMm = Object.fromEntries(eyes.map((eye) => {
      const blink = values['eyeBlink_' + eye.side];
      const fullyClosed = blink >= 0.98;
      if (fullyClosed && !sameVertices(before, p, eye.rim)) {
        throw Error(actor.name + ' closed ' + eye.side + ' rim moved at frame ' + frame);
      }
      const off = gap(before, eye) * mm, on = gap(p, eye) * mm;
      return [eye.side, { blink, fullyClosed, off, on, delta: on - off }];
    }));
    return { frame, eyesMm };
  });
  const samples = rows.flatMap(r => Object.values(r.eyesMm));
  const opened = samples.filter(s => s.blink < 0.1);
  const held = rows.find(r => r.frame === 165) ?? rows[0];
  return { actor: recipe.name, growth: recipe.growth, frames: rows.length,
    closed: samples.filter(s => s.fullyClosed).length,
    ...(strength < 0 ? {
      minLift: Math.min(...samples.map(s => s.delta)),
      maxLift: Math.max(...samples.map(s => s.delta)),
    } : {}),
    openMeanDrop: opened.reduce((v,s) => v - s.delta, 0) / opened.length,
    newlyCrossed: samples.filter(s => s.on <= 0 && s.off > 0).length,
    held };
});
console.log(JSON.stringify(audit, null, 2));
