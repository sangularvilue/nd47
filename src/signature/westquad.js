// Keough, O'Neill Family, McGlinn and Welsh Family: four halls of one plan on the West Quad. Their windows were a wide band of the common academic facade; the photographs show upright
// two-light windows of a bedroom's width, small square ones of the bathrooms between them, tall lounge windows on the ground floor of the ends towards the walk, and two thin stone courses.
// Kinds and proportions by eye: residentiallife.nd.edu and tour.nd.edu, pages of the four halls. Walls, eaves and the four storeys: lidar 2017 and the survey. Assumed: the exact spacing, and the sides no picture shows.

export const WEST = [76245802, 76245842, 76245786, 76245815];
const ROWS = [[1.05, 1.9], [4.75, 1.65], [8.0, 1.65], [11.25, 1.65]], WIDE = 1.4, PITCH = 3.45; // sill and height of each storey

export function prepareWestQuad(data) {
  for (const b of data.buildings) {
    if (!WEST.includes(b.id) || !b.w) continue; const cs = Math.cos(b.ax), sn = Math.sin(b.ax), doors = (data.doors || []).filter((d) => d[5] === b.id); b.belts = [[0.72, 0.9], [4.02, 4.16]]; b.lean = (g) => ({ ...g, plain: g.blend || g.plain }); // light, dark and grey bricks laid at random
    b.plan = ([x0, y0, x1, y1, z0, z1]) => {
      const L = Math.hypot(x1 - x0, y1 - y0), n = [(y1 - y0) / L, -(x1 - x0) / L], north = -n[0] * sn + n[1] * cs > 0.7, lo = Math.max(z0, 0), out = [], low = z0 <= 0; if (z1 - lo < 2.6 || L < 2.2) return { win: [] };
      const put = (s, y, w, h) => { if (s - w / 2 < 0.35 || s + w / 2 > L - 0.35 || y < lo + 0.3 || y + h > z1 - 0.35) return; if (y < 3 && doors.some((d) => Math.abs((d[0] - x0) * n[0] + (d[1] - y0) * n[1]) < 0.9 && Math.abs((d[0] - x0) * (x1 - x0) / L + (d[1] - y0) * (y1 - y0) / L - s) < w / 2 + 1.7)) return; out.push([s, y, w, h]); };
      if (L > 10.8 && L < 11.6) { // a gable end
        for (const [y, h] of ROWS.slice(1)) for (const s of [-2.9, 2.9]) put(L / 2 + s, y, WIDE, h);
        for (const s of [-3.3, 0, 3.3]) if (north) put(L / 2 + s, 0.95, 1.8, 2.75); else put(L / 2 + s, ROWS[0][0], WIDE, ROWS[0][1]);
      } else {
        const N = Math.max(1, Math.round(L / PITCH)), B = L / N;
        for (const [y, h] of ROWS) { for (let i = 0; i < N; i++) put((i + 0.5) * B, y, WIDE, h); for (let i = 0; i + 1 < N; i += 2) put((i + 1) * B, y + h - 0.75, 0.6, 0.75); }
      }
      return { win: out, belts: low && z1 > 5 ? b.belts : low ? [b.belts[0]] : null };
    };
  }
}
