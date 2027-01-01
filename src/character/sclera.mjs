// Frontal atlas in millimetres. The upper image edge is eye-local +Y.
const extent = 15.23;
const irisRadius = 6.10;

function smoothstep(low, high, value) {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

export function scleraPixels(side, size = 512, identity = 0) {
  if (side !== -1 && side !== 1) throw new RangeError('Expected eye side -1 or 1');
  if (!Number.isInteger(size) || size < 1) throw new RangeError('Expected positive texture size');
  const pixels = new Uint8ClampedArray(size * size * 4);
  const scale = size / (2 * extent);
  let seed = side < 0 ? 392571 : 582607;
  seed ^= identity;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };

  for (let row = 0; row < size; row++) {
    const y = extent - (row + 0.5) / scale;
    for (let col = 0; col < size; col++) {
      const x = (col + 0.5) / scale - extent;
      const radius = Math.hypot(x, y);
      const rim = smoothstep(irisRadius - 0.35, irisRadius - 0.04, radius)
        * (1 - smoothstep(irisRadius, irisRadius + 0.72, radius));
      const corner = smoothstep(6.7, 13, Math.abs(x)) * Math.exp(-((y / 6) ** 2));
      const blush = corner * (
        0.82 - 0.13 * side * Math.sign(x) + 0.16 * Math.sin(0.8 * y + side + 0.5 * x) + 0.09 * Math.sin(3 * y + x)
      );
      const i = 4 * (row * size + col);
      pixels[i] = 255 - 29 * rim - 3 * blush;
      pixels[i + 1] = 255 - 21 * rim - 23 * blush;
      pixels[i + 2] = 255 - 15 * rim - 16 * blush;
      pixels[i + 3] = 255;
    }
  }

  const vessel = new Float32Array(size * size);
  function stroke(x, y, endX, endY, bend, width, strength) {
    const phase = random() * Math.PI * 2;
    const height = t => y + (endY - y) * t + Math.sin(Math.PI * t) *
      (bend + 0.14 * Math.sin(15 * t + phase) + 0.045 * Math.sin(37 * t + phase));
    const steps = Math.ceil(Math.abs(endX - x) * scale * 2) + 1;
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const px = (extent + x + (endX - x) * t) * scale - 0.5;
      const py = (extent - height(t)) * scale - 0.5;
      const radius = Math.max(0.65, width * scale * (1 - 0.55 * t));
      const depth = strength * (1 - smoothstep(0.55, 1, t)) * Math.min(1, width * scale);
      for (let row = Math.max(0, Math.floor(py - radius)); row <= Math.min(size - 1, py + radius); row++) {
        for (let col = Math.max(0, Math.floor(px - radius)); col <= Math.min(size - 1, px + radius); col++) {
          const i = row * size + col;
          const coverage = 1 - smoothstep(0, radius, Math.hypot(col - px, row - py));
          vessel[i] = Math.max(vessel[i], coverage * depth);
        }
      }
    }
    return height;
  }

  for (const corner of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = corner * (13.2 + random() * 2);
      const y = (i - 2.5) * 1.5 + (random() - 0.5);
      const endX = corner * (6.9 + random() * 1.65);
      const endY = y * 0.55 + (random() - 0.5) * 1.1;
      const bend = (random() - 0.5) * 1.45;
      const strength = 27 + random() * 28;
      const trunk = stroke(x, y, endX, endY, bend, 0.090 + random() * 0.047, strength);
      const fork = 0.22 + random() * 0.37;
      const forkX = x + (endX - x) * fork;
      const forkY = trunk(fork);
      const branchY = endY + (random() < 0.5 ? -1 : 1) * (0.8 + random() * 1.7);
      stroke(forkX, forkY, endX + corner * 0.3, branchY, -bend * 0.5, 0.079, strength * 0.72);
    }
  }
  for (let i = 0; i < vessel.length; i++) {
    const k = i * 4;
    pixels[k] -= 0.28 * vessel[i];
    pixels[k + 1] -= vessel[i];
    pixels[k + 2] -= 0.77 * vessel[i];
  }
  return pixels;
}
