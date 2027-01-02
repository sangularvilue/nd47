// The left 1024 square of the ICT chart. Each stroke is a shallow valley.
// Reuse coverage for pigment and tangent-space slope in the same UVs.
import { lipCreaseField, paintLipCreases } from './lip-detail.mjs';
import { rng } from '../people2/outfit.js';
import { identities } from './identities.mjs';
import { stageOf } from './recipe.mjs';

export function agePigment(ctx, maturity) {
  if (!(maturity > 0)) return;
  const random = rng(823);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const regions = [
    [331, 383, 76, 58, 9],
    [707, 394, 83, 58, 8],
    [406, 157, 69, 28, 4],
    [630, 159, 74, 26, 5],
    [513, 357, 20, 36, 3],
  ];
  for (const [cx, cy, rx, ry, count] of regions) {
    for (let i = 0; i < count; i++) {
      const theta = random() * 2 * Math.PI;
      const distance = Math.sqrt(random());
      const x = cx + Math.cos(theta) * rx * distance;
      const y = cy + Math.sin(theta) * ry * distance;
      const radius = 1.6 + 6.4 * random() ** 2;
      const aspect = 0.57 + 0.38 * random();
      const turn = Math.PI * random();
      const threshold = 0.55 * random();
      const strength = 0.18 + 0.29 * random();
      const opacity = strength * Math.max(0, (maturity - threshold) / (1 - threshold));
      const color = random() < 0.65 ? '125,83,58' : '109,88,73';

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.scale(1, aspect);
      ctx.globalAlpha = opacity;
      const edge = ctx.createRadialGradient(-0.15 * radius, 0, 0, 0, 0, 1.2 * radius);
      edge.addColorStop(0, `rgba(${color},1)`);
      edge.addColorStop(0.51, `rgba(${color},0.74)`);
      edge.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = edge;
      ctx.beginPath();
      for (let k = 0; k < 16; k++) {
        const t = (k * Math.PI) / 8;
        const rim = radius * (0.81 + 0.36 * random());
        const px = Math.cos(t) * rim;
        const py = Math.sin(t) * rim;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function skinFolds(r) {
  const age = r.age / 100;
  const adult = 1 - stageOf(r).youth;
  let random = rng(771);
  const el = document.createElement('canvas');
  el.width = el.height = 1024;
  const c = el.getContext('2d', { willReadFrequently: true });
  c.lineCap = 'round';
  function fold(x, y, dx, dy, bow, width, amount) {
    const phase = random() * 6.28;
    const n = Math.ceil(Math.hypot(dx, dy) / 4);
    const point = (t) => {
      const wave = Math.sin(Math.PI * t);
      const offset = wave * (bow + 0.55 * Math.sin(t * 13 + phase) + random() - 0.5);
      return Math.abs(dx) > Math.abs(dy)
        ? [x + dx * t, y + dy * t + offset]
        : [x + dx * t + offset, y + dy * t];
    };
    let p = point(0);
    for (let j = 1; j <= n; j++) {
      const q = point(j / n);
      const weight = Math.sin((Math.PI * (j - 0.5)) / n);
      c.globalAlpha = Math.min(1, amount * weight * (0.68 + 0.45 * random()));
      c.lineWidth = width * (0.45 + 0.65 * weight);
      c.beginPath();
      c.moveTo(...p);
      c.lineTo(...q);
      c.stroke();
      p = q;
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = 319 + random() * 122;
    fold(
      x,
      87 + 16 * i + random() * 8,
      2 * (512 - x) + 55 * random(),
      13 * random() - 6,
      3 + random() * 8,
      1.7,
      age * adult * (0.28 + 0.45 * random()),
    );
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      fold(
        512 + side * (203 + 18 * random()),
        285 + 4 * i,
        side * (27 + 54 * random()),
        (i - 3) * 10,
        4 * random(),
        1.4,
        age * adult * 0.68,
      );
    }
    for (let i = 0; i < 4; i++) {
      fold(
        512 + side * (79 + 20 * random()),
        313 + 8 * i,
        side * 113,
        -10,
        13,
        1.6,
        adult * (0.13 + age * 0.36),
      );
    }
  }
  // The identity, not the display name or current pose, owns the pattern.
  const seed = 42436 + Number(identities[r.identity].slice(2));
  const lip = lipCreaseField({ age, youth: 1 - adult, seed, strength: (r.lipDetail ?? 60) * 0.0225 });
  paintLipCreases(c, lip);
  // Keep the established adult wrinkle locations independent of lip edits.
  // Before the separate lip field, this was the RNG state after 3100 draws.
  random = rng(-92744241);
  const maturity = adult === 1 ? r.maturity ?? 0 : 0;
  if (maturity > 0) {
    const strength = maturity * adult;
    // Wider, softly tapering furrows survive the portrait camera's filter.
    // Work on either side of the orbital rim, away from the lid contact line.
    c.save();
    // Soften the wider folds before converting their gradients to tangent
    // normals. A sharp black trace duplicates the geometric cheek crease.
    c.filter = 'blur(1.7px)';
    for (const side of [-1, 1]) {
      fold(512 + side * 12, 177, side * 9, 67, 4 * side, 3.4, strength * 0.14);
      fold(512 + side * 22, 184, side * 12, 41, -3 * side, 2.1, strength * 0.12);
      fold(512 + side * 83, 317, side * 122, -6 + side * 3, 24, 3.9, strength * 0.84);
      fold(512 + side * 95, 329, side * 98, -1, 22, 2.6, strength * 0.55);
      fold(512 + side * 126, 582, side * 33, 69, side * 5, 3.1, strength * 0.21);
      for (let i = 0; i < 5; i++) {
        fold(512 + side * (197 + 9 * random()), 278 + 8 * i,
          side * (54 + 26 * random()), (i - 1.5) * 16, 4 * random(), 2.6, strength * 0.78);
      }
    }
    c.restore();
    for (let i = 0; i < 13; i++) {
      const x = 324 + 337 * random();
      fold(x, 116 + 92 * random(), 14 + 43 * random(), 12 * random() - 6,
        3.7 * random() - 1.8, 0.7 + 0.55 * random(), strength * (0.23 + 0.24 * random()));
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const outer = i < 7;
        const x = 512 + side * (outer ? 218 + 48 * random() : 95 + 101 * random());
        fold(x, (outer ? 278 : 332) + 27 * random(),
          side * (12 + 35 * random()), outer ? (i - 2) * 4 + 7 * random() : -9 * random(),
          5 * random() - 2.5, 0.65 + 0.6 * random(), strength * (0.25 + 0.29 * random()));
      }
      for (let i = 0; i < 4; i++) {
        fold(512 + side * (136 + 22 * random()), 472 + 101 * random(),
          side * (3 - 12 * random()), 13 + 26 * random(),
          side * (2 + 3 * random()), 0.7 + 0.6 * random(), strength * (0.20 + 0.23 * random()));
      }
    }
  }
  return el;
}

export function foldNormals(source, folds, wear = null, amount = 0) {
  const el = document.createElement('canvas');
  el.width = source.width;
  el.height = source.height;
  const c = el.getContext('2d');
  c.drawImage(source, 0, 0);
  const image = c.getImageData(0, 0, 1024, 1024);
  const p = image.data;
  const f = folds.getContext('2d').getImageData(0, 0, 1024, 1024).data;
  for (let i = 4096; i < p.length - 4096; i += 4) {
    const j = i / 4;
    const dx = f[i + 7] - f[i - 1] + (wear ? 5.1 * amount * (wear[j + 1] - wear[j - 1]) : 0);
    const dy = f[i + 4099] - f[i - 4093] + (wear ? 5.1 * amount * (wear[j + 1024] - wear[j - 1024]) : 0);
    if (!dx && !dy) continue;
    const x = p[i] - 127.5 + 0.21 * dx;
    const y = p[i + 1] - 127.5 - 0.21 * dy;
    const scale = 127.5 / Math.hypot(x, y, p[i + 2] - 127.5);
    p[i] = 127.5 + scale * x;
    p[i + 1] = 127.5 + scale * y;
    p[i + 2] = 127.5 + scale * (p[i + 2] - 127.5);
  }
  c.putImageData(image, 0, 0);
  return el;
}
