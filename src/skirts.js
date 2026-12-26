// Which kind an unnamed conifer of the survey becomes. Spruces and arborvitae carry branches down to the ground: where that skirt would reach over a kerb, a white pine with a clear trunk stands instead.
export const HARD = /^(plaza|paved|parking|court)$/;
export function kerbs(data) { // distance from a point to the nearest edge of a road, walk or paved area, in metres
  const hard = [...(data?.roads || []).map((r) => [r.p, r.w / 2]), ...(data?.areas || []).filter((a) => HARD.test(a.t)).map((a) => [[...a.o, a.o[0]], 0])], S = [], G = new Map(), C = 16, k = (a, b) => a * 100003 + b;
  for (const [p, w] of hard) for (let i = 1; i < p.length; i++) { const n = S.push([p[i - 1][0], p[i - 1][1], p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], w]) - 1, [a, b, u, v] = S[n], m = w + 8; for (let x = Math.floor((Math.min(a, a + u) - m) / C); x <= Math.floor((Math.max(a, a + u) + m) / C); x++) for (let y = Math.floor((Math.min(b, b + v) - m) / C); y <= Math.floor((Math.max(b, b + v) + m) / C); y++) (G.get(k(x, y)) || G.set(k(x, y), []).get(k(x, y))).push(n); }
  return (x, y) => { let m = 8; for (const n of G.get(k(Math.floor(x / C), Math.floor(y / C))) || []) { const [a, b, u, v, w] = S[n], t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); m = Math.min(m, Math.hypot(x - a - u * t, y - b - v * t) - w); } return m; };
}
export const skirt = (h) => Math.min(h * 0.36, 1.2 + h * 0.21);       // the widest skirt of any spruce of that height
export function conifer(u, h, kerb) { const s = h < 6 && u > 0.45 ? 'arbor' : u < 0.5 ? 'spruce' : u < 0.6 && h < 14 ? 'bspruce' : 'pine'; return s !== 'pine' && kerb < (s === 'arbor' ? h * 0.2 : skirt(h)) ? 'pine' : s; }
