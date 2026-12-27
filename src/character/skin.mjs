// The left 1024 square of the ICT chart. Each stroke is a shallow valley.
// Reuse coverage for pigment and tangent-space slope in the same UVs.
import { rng } from '../people2/outfit.js';
import { stageOf } from './recipe.mjs';

export function skinFolds(r) {
  const age = r.age / 100;
  const adult = 1 - stageOf(r).youth;
  const random = rng(771);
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
  // Short radial furrows stop before the moist line and thin at the corners.
  for (let i = 0; i < 56; i++) {
    const u = (random() - 0.5) * 174;
    const h = Math.sqrt(1 - (u / 93) ** 2);
    const upper = i % 2 === 0;
    fold(
      512 + u,
      583 + (upper ? -1 : 1) * (5 + 12 * random()),
      u * 0.1 + random() * 6 - 3,
      (upper ? -1 : 1) * h * (19 + 27 * random()),
      random() * 5 - 2.5,
      1.8,
      0.4 + age * 0.3,
    );
  }
  return el;
}

export function foldNormals(source, folds) {
  const el = document.createElement('canvas');
  el.width = source.width;
  el.height = source.height;
  const c = el.getContext('2d');
  c.drawImage(source, 0, 0);
  const image = c.getImageData(0, 0, 1024, 1024);
  const p = image.data;
  const f = folds.getContext('2d').getImageData(0, 0, 1024, 1024).data;
  for (let i = 4096; i < p.length - 4096; i += 4) {
    const dx = f[i + 7] - f[i - 1];
    const dy = f[i + 4099] - f[i - 4093];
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
