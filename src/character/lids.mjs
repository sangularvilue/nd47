import { smooth } from './performance.mjs';

// The ICT upper and lower landmarks are offset horizontally. Compare the
// two full lid edges at a common X instead of pinning mismatched points.
function profile(positions, edge, values, x) {
  const coord = (idx) => Math.abs(positions[edge[idx]]);
  if (x <= coord(0)) return values[0];
  for (let j = 1; j < edge.length; j++) {
    const a = coord(j - 1),
      b = coord(j);
    if (x <= b && b > a) return values[j - 1] + ((values[j] - values[j - 1]) * (x - a)) / (b - a);
  }
  return values.at(-1);
}

export function lidContact(asset) {
  // Only full topology preserves both continuous rims.
  const sides = ['L', 'R'].map((side) => {
    const offset = side === 'L' ? 2214 : 0;
    const top = Array.from({ length: 13 }, (_, j) => asset.src.indexOf(offset + 1533 + j) * 3);
    const bottom = Array.from({ length: 16 }, (_, j) => asset.src.indexOf(offset + 1523 - j) * 3);
    if ([...top, ...bottom].some((k) => k < 0)) throw Error('Missing ICT lid landmarks');
    const key = 'eyeBlink_' + side;
    const region = [];
    asset[key + '$'].forEach((id, i) => {
      const descent = -asset[key][3 * i + 1] * 0.00001;
      const weight = smooth(0.0018, 0.005, descent) * smooth(0.048, 0.038, Math.abs(asset.pos[3 * id]));
      if (weight > 0) region.push([3 * id, weight]);
    });
    return { key, top, bottom, region };
  });
  return (p, channels) => {
    for (const { key, top, bottom, region } of sides) {
      const blend = smooth(0.7, 0.94, channels[key] ?? 0);
      if (!blend) continue;
      const lower = bottom.map((k) => p[k + 1]);
      const drop = top.map((k) => {
        const margin = profile(p, bottom, lower, Math.abs(p[k]));
        return Math.min(0.0021, Math.max(0, p[k + 1] - margin + 0.00018));
      });
      // Move just beyond the lower margin and slightly forward to avoid
      // coincident surfaces. Keep the original blink's horizontal motion.
      for (const [k, weight] of region) {
        p[k + 1] -= blend * weight * profile(p, top, drop, Math.abs(p[k]));
        p[k + 2] += 0.00037 * blend * weight;
      }
    }
  };
}

// The supratarsal fold is compressed above the open eye and unfolds
// during a blink. Bind it in the scan chart, outside both contact rims.
export function lidFold(asset, maturity = 0) {
  const age = Math.max(0, Math.min(1, maturity));
  const fold = [];
  for (let i = 0; i < asset.src.length; i++) {
    if (asset.src[i] >= 11248) continue;
    const x = asset.uv[i * 2] * 1536 - 512;
    const y = (1 - asset.uv[i * 2 + 1]) * 1024;
    const q = (Math.abs(x) - 150) / 58;
    if (Math.abs(q) >= 1 || y < 231 || y > 275) continue;
    const dy = y - (258 + 5 * q * q + 1.2 * q);
    const crease = Math.exp(-((dy / 4.3) ** 2));
    const overhang = Math.exp(-(((dy + 6.7) / 6.8) ** 2));
    const width = smooth(1, 0.46, Math.abs(q));
    // Descend the lateral brow fat pad into the upper lid. The broad
    // peak sits above the crease. Keep the mobile lid margin unchanged.
    const hood = age * (0.58 + 0.42 * smooth(-0.65, 0.4, q)) *
      Math.exp(-(((dy + 10.5) / 10.8) ** 2)) * smooth(269, 256, y);
    fold.push([
      3 * i,
      x < 0 ? 'eyeBlink_R' : 'eyeBlink_L',
      width * (0.00046 * overhang + 0.00110 * hood),
      width * (0.00042 * overhang - 0.00084 * crease + 0.00074 * hood),
    ]);
  }
  return (p, channels) => {
    for (const [k, key, drop, depth] of fold) {
      const tension = 1 - smooth(0.2, 0.84, channels[key] ?? 0);
      p[k + 1] -= drop * tension;
      p[k + 2] += depth * tension;
    }
  };
}

// Neutral ICT rim midpoint relative to the displaced eyeball centre, in mm.
// Keep the original Reed 80% eyeline as the reference. Use the same fit on
// the reduced meshes where some lid landmarks have been removed.
// Refit from the 100% row of socket-test.mjs --report minus the 0.90 mm base.
const socketSlope = {
  Reed: [-1.08, -1.012],
  Ellis: [1.427, 1.17],
  Lane: [-0.123, -0.45],
  Amara: [0.461, 0.299],
  Mina: [-0.346, -0.645],
  Soren: [-1.526, -1.298],
  Celia: [-0.648, -1.115],
  Niko: [0.022, 0.511],
  Imani: [0.031, 0.532],
  Tomas: [0.83, 0.47],
};
export function socketLift(r, sign) {
  const side = sign > 0 ? 0 : 1;
  return 0.001 * (socketSlope[r.identity][side] * (r.strength / 100) - socketSlope.Reed[side] * 0.8);
}

// Front-to-back offset from the shared globe seat in metres. Measured on
// the audition shapes against the upper and lower external skin, separately
// from the vertical opening. Interpolate back to zero on the neutral basis.
export function socketDepth(r, sign) {
  if (r.identity === 'Amara') return -(sign > 0 ? 0.00185 : 0.0015) * (r.strength / 107);
  if (r.identity === 'Tomas') return -(sign > 0 ? 0.00115 : 0.0008) * (r.strength / 90);
  return 0;
}

// The coarser pack keeps the next inner ring instead of the full margin.
// Return a head-local sampler so eye rotation cannot drag the shadow.
export function upperMargin(asset, sign, level, enclosure = false) {
  const ids = level === 0 ? Array.from({length: 13}, (_, i) => 1533 + i) :
    [1568, 1570, 1572, 1576, 1578];
  const edge = ids.map(id => asset.src.indexOf(id + (sign > 0 ? 2214 : 0)) * 3);
  if (edge.some(i => i < 0)) throw Error('Missing upper lid margin');
  const heights = new Float32Array(edge.length);
  const lower = !enclosure ? [] : (level === 0
    ? Array.from({ length: 16 }, (_, i) => 1523 - i)
    : sign > 0 ? [1523, 1561, 1518, 1515, 1553, 1510] : [1563, 1519, 1517, 1514, 1508])
    .map(id => asset.src.indexOf(id + (sign > 0 ? 2214 : 0)) * 3);
  if (lower.some(i => i < 0)) throw Error('Missing lower lid margin');
  const base = new Float32Array(lower.length);
  return positions => {
    for (let i = 0; i < edge.length; i++) heights[i] = positions[edge[i] + 1];
    for (let i = 0; i < lower.length; i++) base[i] = positions[lower[i] + 1];
    return (x, y) => {
      const gap = profile(positions, edge, heights, Math.abs(x)) - y;
      const top = 0.43 + 0.57 * smooth(-0.0007, 0.0055, gap);
      if (!enclosure) return top;
      const below = y - profile(positions, lower, base, Math.abs(x));
      return top * (0.50 + 0.50 * smooth(-0.0004, 0.0036, below));
    };
  };
}

// Each film lash card has six rows of nineteen vertices. Translate each
// shaft with the nearest point along the lid, preserving curl and length.
// Use the same row and column order as eyelids.lash_grid in Cycles.
function bindLashTravel(asset, side, vertices) {
  const offset = side === 'L' ? 2214 : 0;
  const first = side === 'L' ? 25351 : 26035;
  const cards = [[], [], []];
  asset.src.forEach((id, i) => {
    const card = Math.floor((id - first) / 114);
    if (card >= 0 && card < 3) cards[card].push(i);
  });
  if (!cards[0].length) return;
  const rim = Array.from({ length: 13 }, (_, j) => asset.src.indexOf(offset + 1533 + j) * 3);
  if (rim.some(k => k < 0)) return;
  const lookup = new Map(vertices.map(v => [v[0], v]));
  const drops = rim.map(k => lookup.get(k)?.[1] ?? 0);
  const arcs = rim.map(k => lookup.get(k)?.[2] ?? 0);
  for (const card of cards) {
    if (card.length !== 114) continue;
    card.sort((a, b) => asset.uv[b * 2 + 1] - asset.uv[a * 2 + 1]);
    const rows = Array.from({ length: 6 }, (_, j) => card.slice(j * 19, (j + 1) * 19)
      .sort((a, b) => asset.uv[a * 2] - asset.uv[b * 2]));
    rows[0].forEach((root, col) => {
      const x = Math.abs(asset.pos[root * 3]);
      const fade = smooth(0.015, 0.023, x) * smooth(0.049, 0.044, x);
      const drop = fade * profile(asset.pos, rim, drops, x);
      const arc = fade * profile(asset.pos, rim, arcs, x);
      for (const row of rows) vertices.push([row[col] * 3, drop, arc]);
    });
  }
}

// Resting coverage and opening effort vary between actors. Borrow the
// upper-lid travel of each pack's blink without changing the blink clock,
// dragging the lower edge or transmitting the action into the lower face.
export function weightedLids(asset) {
  const sides = ['L', 'R'].map(side => {
    const key = 'eyeBlink_' + side;
    const vertices = [];
    asset[key + '$']?.forEach((id, j) => {
      const k = 3 * id;
      const descent = -asset[key][3 * j + 1] * 0.00001;
      if (asset.src[id] >= 11248 || descent <= 0 || asset.pos[k + 1] < -0.009) return;
      const mask = smooth(0.0002, 0.002, descent) * smooth(0.058, 0.043, Math.abs(asset.pos[k]));
      if (!mask) return;
      // The upper rim travels over the convex cornea before folding in.
      vertices.push([k, descent * mask, mask * 0.00042 * smooth(0.002, 0.008, descent)]);
    });
    bindLashTravel(asset, side, vertices);
    return { side, key, vertices };
  });
  return (p, values, strength) => {
    if (!strength) return;
    for (const { side, key, vertices } of sides) {
      const blink = values[key] ?? 0;
      const raised = values['cheekRaiser_' + side] ?? 0;
      const wide = values['eyeWide_' + side] ?? 0;
      const down = Math.max(-0.12, Math.min(0.12, -(values.gazeY ?? 0)));
      const rest = 0.16 - 0.09 * smooth(0.1, 0.55, raised) + 0.32 * down;
      // A lighter upper lid retracts less when the gaze drops. Leave room
      // for the actor's own widening and release before the blink seats.
      const effort = strength < 0
        ? 0.165 * (1 - 0.75 * smooth(0, 0.12, down)) * (1 - smooth(0, 0.58, wide))
        : rest * (side === 'L' ? 1.07 : 0.93) + 0.25 * wide;
      const travel = strength / 100 * smooth(0.68, 0.07, blink) * effort;
      if (!travel) continue;
      for (const [k, drop, arc] of vertices) {
        p[k + 1] -= drop * travel;
        p[k + 2] += arc * travel;
      }
    }
  };
}
