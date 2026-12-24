// How a small camera drone really moves. A shot is a list of stick targets; the aircraft chases them with mass, a limited tilt and a breath of
// wind, the pilot's yaw is slow and slightly corrected, and the gimbal keeps the horizon almost, but not perfectly, level.
// Comfort limits (nobody should feel sick): turns below 15 degrees a second, slow accelerations, corrections that are barely seen.
// No randomness beyond the shot's seed: the same shot always gives the same flight, so a render can stop and resume anywhere.
// Plan metres: x east, y north, z height above the terrain datum (same as TER.h). yaw 0 looks north, positive to the left; pitch + looks up.
export const COMFORT = { yaw: 14 * Math.PI / 180, yawAcc: 0.16, tilt: 0.09, tiltAcc: 0.1, acc: 2.2, climb: 1.2 };
const RATE = 240, TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rngOf = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const near = (a, b) => a - Math.round((a - b) / TAU) * TAU; // the same heading, counted from the turn b is in

function hermite(ts, vs, m) {
  const n = ts.length;
  return (t) => {
    if (t <= ts[0]) return vs[0] + m[0] * (t - ts[0]); if (t >= ts[n - 1]) return vs[n - 1] + m[n - 1] * (t - ts[n - 1]);
    let i = 0; while (t > ts[i + 1]) i++; const h = ts[i + 1] - ts[i], s = (t - ts[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * vs[i] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * vs[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}
// height and tilt: monotone between keys, so a level leg stays level
function level(ts, vs) {
  const n = ts.length; if (n === 1) return () => vs[0]; const d = [], m = new Array(n);
  for (let i = 0; i + 1 < n; i++) d.push((vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i])); m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { const h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i]; m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]); }
  return hermite(ts, vs, m);
}
// place and heading: the smooth curve a pilot draws between places
function glide(ts, vs) { const n = ts.length; if (n < 3) return level(ts, vs); return hermite(ts, vs, vs.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return (vs[b] - vs[a]) / (ts[b] - ts[a]); })); }
// slow band-limited wander, about ±1
function wander(rng, lo, hi, n = 5) { const p = Array.from({ length: n }, () => [lo * (hi / lo) ** rng(), rng() * TAU, 0.6 + rng() * 0.8]); return (t) => p.reduce((s, [f, a, g]) => s + g * Math.sin(TAU * f * t + a), 0) / Math.sqrt(n * 0.6); }

// shot: { sec, seed, wind, keys: [{ t, at: [x, y, z], look: [x, y, z] }] }
export function fly(shot) {
  const K = shot.keys, ts = K.map((k) => k.t), rng = rngOf(shot.seed || 1), W = shot.wind ?? 1, LEAD = 8, n = Math.ceil((shot.sec + 0.5) * RATE), out = new Float64Array((n + 1) * 6), dt = 1 / RATE, C = COMFORT;
  const X = glide(ts, K.map((k) => k.at[0])), Y = glide(ts, K.map((k) => k.at[1])), Z = level(ts, K.map((k) => k.at[2])), L = [0, 1, 2].map((j) => glide(ts, K.map((k) => k.look[j]))), at3 = (t) => [X(t), Y(t), Z(t)];
  const gx = wander(rng, 0.1, 0.5), gy = wander(rng, 0.1, 0.5), gz = wander(rng, 0.07, 0.3), wy = wander(rng, 0.08, 0.3), wp = wander(rng, 0.06, 0.25), wr = wander(rng, 0.04, 0.2), bx = wander(rng, 1.6, 4), by = wander(rng, 1.6, 4);
  const p = at3(-LEAD), v = at3(1 - LEAD).map((q, j) => q - p[j]), a = [0, 0, 0]; let yaw = null, yr = 0, pit = 0, pr = 0, wantY = 0, wantP = 0, roll = 0;
  for (let i = -LEAD * RATE; i <= n; i++) {
    const t = i * dt, g = at3(t), h0 = at3(t - 0.05), h1 = at3(t + 0.05), gust = [gx(t) * 0.07 * W, gy(t) * 0.07 * W, gz(t) * 0.025 * W];
    for (let j = 0; j < 3; j++) { // critically damped chase; the airframe has to tilt before it accelerates
      const w = 1.1, lim = j < 2 ? C.acc : C.climb, want = clamp(w * w * (g[j] - p[j]) + 2 * w * ((h1[j] - h0[j]) * 10 - v[j]), -lim, lim) + gust[j]; a[j] += (want - a[j]) * (1 - Math.exp(-dt * 4)); v[j] += a[j] * dt; p[j] += v[j] * dt; }
    // the pilot frames the subject by eye: a soft follow with a breath of over- and undershoot
    const dx = L[0](t) - p[0], dy = L[1](t) - p[1]; wantY = Math.atan2(-dx, dy) + wy(t) * 0.0035 * W; wantP = Math.atan2(L[2](t) - p[2], Math.hypot(dx, dy)) + wp(t) * 0.0018 * W; if (yaw === null) { yaw = wantY; pit = wantP; }
    yr = clamp(yr + clamp(1.7 * (near(wantY, yaw) - yaw) - 2.4 * yr, -C.yawAcc, C.yawAcc) * dt, -C.yaw, C.yaw); yaw += yr * dt; pr = clamp(pr + clamp(1.9 * (wantP - pit) - 2.6 * pr, -C.tiltAcc, C.tiltAcc) * dt, -C.tilt, C.tilt); pit += pr * dt;
    roll += ((-(a[0] * Math.cos(yaw) + a[1] * Math.sin(yaw)) * 0.1 + wr(t) * 0.09 * W) * Math.PI / 180 - roll) * (1 - Math.exp(-dt * 3)); // sideways pull leaks a hair past the gimbal
    if (i >= 0) out.set([p[0], p[1], p[2], yaw + bx(t) * 0.00004 * W, pit + by(t) * 0.00004 * W, roll], i * 6);
  }
  const at = (t) => { const s = clamp(t * RATE, 0, n - 1e-6), i = s | 0, f = s - i, r = []; for (let j = 0; j < 6; j++) r.push(out[i * 6 + j] * (1 - f) + out[(i + 1) * 6 + j] * f); return { x: r[0], y: r[1], z: r[2], yaw: r[3], pitch: r[4], roll: r[5] }; };
  return { at, want: at3, look: (t) => L.map((f) => f(t)) };
}
