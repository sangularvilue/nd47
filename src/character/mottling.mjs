// Pigment in the original ICT face chart, measured in 1536-wide atlas pixels.
function randomFor(identity) {
  let state = 2166136261;
  for (let i = 0; i < identity.length; i++) {
    state = Math.imul(state ^ identity.charCodeAt(i), 16777619);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function ease(t) {
  return t * t * (3 - 2 * t);
}

function field(random, spacing) {
  const stride = Math.ceil(1024 / spacing) + 1;
  const values = Float32Array.from(
    { length: stride * (Math.ceil(730 / spacing) + 1) },
    () => 2 * random() - 1,
  );
  return (x, y) => {
    const u = x / spacing,
      v = y / spacing;
    const col = Math.floor(u),
      row = Math.floor(v);
    const a = ease(u - col),
      b = ease(v - row);
    const i = row * stride + col;
    const top = values[i] + a * (values[i + 1] - values[i]);
    const bottom = values[i + stride] + a * (values[i + stride + 1] - values[i + stride]);
    return top + b * (bottom - top);
  };
}

function area(x, y, cx, cy, rx, ry) {
  return ease(Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2));
}

function protection(distance) {
  return ease(Math.min(1, Math.max(0, (distance - 1) / 0.52)));
}

export function mottle(ctx, identity, amount) {
  if (!(amount > 0)) return;
  const strength = Math.min(1, amount / 100);
  const scale = ctx.canvas.width / 1536;
  const left = Math.floor(64 * scale),
    top = Math.floor(85 * scale);
  const width = Math.ceil(960 * scale) - left;
  const height = Math.min(ctx.canvas.height, Math.ceil(725 * scale)) - top;
  const image = ctx.getImageData(left, top, width, height);
  const pixels = image.data;

  const random = randomFor(identity);
  const warmth = field(random, 73);
  const pigment = field(random, 31);
  const clusters = field(random, 13);
  const granules = field(random, 4.3);
  const flecks = field(random, 2.7);

  for (let row = 0; row < height; row++) {
    const y = (row + top + 0.5) / scale;
    for (let col = 0; col < width; col++) {
      const x = (col + left + 0.5) / scale;
      const u = Math.abs(x - 512);
      const eye = ((u - 150) / 99) ** 2 + ((y - 286) / 53) ** 2;
      const lips = (u / 134) ** 2 + ((y - 585) / 86) ** 2;
      const mask = protection(eye) * protection(lips);
      if (!mask) continue;

      const cheek = area(u, y, 264, 410 + 0.12 * (u - 264), 188, 161);
      const temple = area(u, y, 347, 238, 96, 151);
      const forehead = area(u, y, 125, 130, 199, 45);
      const nose = area(u, y, 49, 403, 80, 111);
      const jaw = area(u, y, 251, 580, 129, 144);
      const exposure = cheek + 0.85 * temple + 0.4 * forehead + 0.38 * nose + 0.18 * jaw;
      if (exposure < 0.004) continue;

      const medium = pigment(x, y);
      const small = clusters(x, y);
      const grain = granules(x, y);
      const flush = (0.75 * warmth(x, y) + 0.25 * small) * (cheek + 0.46 * temple + 0.64 * nose);
      const patch = medium * 0.49 + small * 0.38 + grain * 0.13;
      const brown = (0.022 * patch + 0.29 * Math.max(0, patch - 0.29) ** 2) * exposure;
      const micro = Math.max(0, flecks(x, y) - 0.55) * Math.max(0, small + 0.15);
      const vascular = 0.025 * flush + 0.2 * micro * (cheek + 0.66 * temple + 0.48 * nose);
      const texture = 0.009 * grain * exposure;
      const gain = mask * strength;
      const i = 4 * (row * width + col);

      // Relative changes keep the selected skin tone and existing shading.
      pixels[i] *= 1 + gain * (texture - 0.43 * brown + 0.7 * vascular);
      pixels[i + 1] *= 1 + gain * (texture - brown - vascular);
      pixels[i + 2] *= 1 + gain * (texture - 1.3 * brown - 0.77 * vascular);
    }
  }

  ctx.putImageData(image, left, top);
}
