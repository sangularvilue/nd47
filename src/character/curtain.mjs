// Front layers on long cuts. Work in head-local millimetres, from the
// actual follicle to a temple sweep and a loose spiral beside the cheek.
const clamp = x => Math.min(1, Math.max(0, x));
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));

export function frontLayers(strokes, recipe, reserved = new Set()) {
  const result = new Set();
  const amount = recipe.frontLayers / 100;
  const long = smooth((recipe.length - 20) / 9);
  if (!(amount > 0 && long > 0)) return result;
  const curl = recipe.curl / 100;
  const split = Math.max(-55, Math.min(55, 0.68 * recipe.part));
  // Blend through the centre part instead of flipping the whole sweep.
  const leftBias = smooth((split + 12) / 24);
  for (let i = 0; i < strokes.length; i++) {
    const { line, h } = strokes[i];
    if (reserved.has(i) || h < 0.79 || line[2] < -0.021) continue;
    const x = 1000 * line[0], y = 1000 * line[1], z = 1000 * line[2];
    const side = x < split ? -1 : 1;
    const span = 59 - split * side;
    const q = (x - split) * side / span;
    if (q < 0.015 || q > 1 || y < 26) continue;
    // Stable selection by scalp coordinates. Raising density reveals
    // additional strands without switching an existing lock to a new path.
    const hash = Math.sin(12.9898 * x + 43.761 * z + 9.37 * y) * 43758.5453;
    const scatter = hash - Math.floor(hash);
    const prominence = side < 0 ? leftBias : 1 - leftBias;
    const count = long * amount * (0.60 + 0.31 * prominence) * smooth((h - 0.79) / 0.15);
    if (scatter >= count) continue;
    const band = q < 0.32 ? 0 : q < 0.71 ? 1 : 2;
    const phase = 2.14 * band + 1.31 * (1 - prominence);
    const offset = Math.sin(x * 32.53 + y * 9.63);
    const spread = 4.3 * offset + 2.8 * Math.sin(z * 5.24);
    const brow = 41 - 9 * prominence + 6 * band + spread;
    const endX = 61 + 6 * band + spread;
    const endZ = 37 - 8 * band + 2.5 * offset;
    const extent = Math.min(recipe.length * 10 - 126, 160) *
      (0.58 + 0.16 * band + 0.09 * offset + 0.06 * Math.sin(y * 17));
    const exit = 0.38 + 0.09 * (1 - q);
    const n = line.length / 3 - 1;
    for (let j = 1; j <= n; j++) {
      const t = j / n, u = Math.min(t / exit, 1), v = 1 - u;
      const drop = Math.max(0, (t - exit) / (1 - exit)) * extent;
      const turn = drop * (0.026 + 0.05 * curl) + phase + offset * 0.24;
      const loop = (3 + 12 * curl) * smooth(drop / 35);
      const a = v ** 3, b = 3 * v * v * u, c = 3 * u * u * v, d = u ** 3;
      const dx = a * side * x + b * (side * x + 8) + c * (endX - 9) + d * endX;
      const dy = a * y + b * (y + 11 + 3 * offset) + c * (brow + 9) + d * brow;
      const dz = a * z + b * (z + 30) + c * (endZ + 11) + d * endZ;
      line[3*j] = side * (dx + loop * Math.sin(turn) + 8 * smooth(drop / 110)) / 1000;
      line[3*j+1] = (dy - drop) / 1000;
      line[3*j+2] = (dz + loop * Math.cos(turn) - 0.14 * drop) / 1000;
    }
    result.add(i);
  }
  return result;
}
