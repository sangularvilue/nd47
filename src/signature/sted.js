// Saint Edward's: the hand-made model put where the survey has the hall (USGS lidar of 2017). South walls 0.75 m further out, the shallow bays of the south and west
// front nearly flush as on the hall's page (tour.nd.edu), eaves 0.95 m and the flat top 0.75 m lower. Every ornament stays, moved with the wall it sits on; no imports, tools/roofcheck uses it too.
// p: a east, b south, y up in the frame of the God Quad models
const BAYS = [[61.7, 67.95, -56.2], [76.4, 82.2, -56.5]], OUT = 0.75, clamp = (t) => Math.min(1, Math.max(0, t));
export function setEdward(p) {
  const [a, b, y] = p, bay = BAYS.find(([l, r]) => a > l && a < r); let s = OUT * clamp((b + 69) / 11.2);
  if (bay && b > bay[2] - 1.8) s = OUT * clamp((bay[2] - b) / 1.8);
  if (b > -54.6) s = 0; // steps and porches, drawn in north.js
  p[1] = b + s;
  if (b > -80 && b < -74 && a < 49.49) p[0] = a + OUT * clamp(49.5 - a);
  if (y > 2.05) p[2] = y < 14.7 ? 2.05 + (y - 2.05) * 0.925 : y < 15.2 ? y - 0.95 : Math.min(y - 0.75, 14.25 + (y - 15.2) * 1.0455);
}
const CS = Math.cos(0.0412241), SN = Math.sin(0.0412241);
export function setEdwardAt(t) { const x = t[0] - 19.4, y = -t[2] + 28.5, p = [x * CS + y * SN, x * SN - y * CS, t[1]]; setEdward(p); return [19.4 + p[0] * CS + p[1] * SN, p[2], 28.5 - p[0] * SN + p[1] * CS]; }
