// Head-local metres. Sample downward crossings in a 40 mm strip behind
// the skull, counting each guide at most once on each horizontal plane.
export function curlShape(guides) {
  const rear = Array.from({ length: 8 }, () => new Set());
  const rates = [];
  for (const [i, path] of guides.entries()) {
    let previous, first, last, turns = 0, count = 0;
    for (let k = 3; k < path.length; k += 3) {
      const x = path[k], y = path[k + 1], z = path[k + 2];
      const a = path[k - 3], b = path[k - 2], c = path[k - 1];
      for (let j = 0; j < rear.length; j++) {
        const h = 0.02 + 0.01 * j;
        if (y > h || b <= h) continue;
        const t = (h - b) / (y - b);
        if (Math.abs(a + t * (x - a)) < 0.02 && c + t * (z - c) < -0.15)
          rear[j].add(i);
      }
      // Unwrap the tangent in the horizontal plane along the hanging
      // portion. Use the same vertical interval regardless of tip length.
      if (y >= -0.02 || b <= -0.15) continue;
      const direction = Math.atan2(z - c, x - a);
      last = (b + y) / 2;
      if (!count++) first = last;
      else {
        const delta = direction - previous;
        turns += Math.atan2(Math.sin(delta), Math.cos(delta));
      }
      previous = direction;
    }
    if (count >= 4 && first > last) rates.push(Math.abs(turns) / (first - last));
  }
  rates.sort((a, b) => a - b);
  return {
    rearCrossings: rear.map(bin => bin.size),
    radiansPerMetre: [0.1, 0.5, 0.9].map(p => rates[Math.floor(p * rates.length)] ?? null),
  };
}
