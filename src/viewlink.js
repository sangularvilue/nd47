// A camera view as text: x,h,y,tx,th,ty,fov in plan metres (x east, y north, h above the ground there), the same order the picture tools use.
// ?view=… in the address opens the campus at that view (&level=… inside the library, &roll=… for a tilted camera).
export function parseView(s) {
  if (typeof s !== 'string' || s.length > 160) return null;
  const a = s.split(','); if (a.length !== 7 || a.some((t) => !/^-?\d{1,6}(\.\d{1,6})?$/.test(t.trim()))) return null;
  const [x, h, y, tx, th, ty, fov] = a.map(Number);
  if (Math.max(Math.abs(x), Math.abs(y), Math.abs(tx), Math.abs(ty)) > 5000 || h < -60 || h > 3000 || Math.abs(th) > 5000 || fov < 5 || fov > 120) return null;
  if (Math.hypot(tx - x, th - h, ty - y) < 0.05) return null;
  return { p: [x, h, y], t: [tx, th, ty], fov };
}
const whole = (s, a, b) => (/^-?\d{1,3}(\.\d{1,2})?$/.test(s ?? '') && +s >= a && +s <= b ? +s : null);
export function parseLink(search) {
  const q = new URLSearchParams(search), v = parseView(q.get('view')); if (!v) return null;
  const lv = whole(q.get('level'), -1, 20); return { ...v, level: Number.isInteger(lv) ? lv : null, roll: whole(q.get('roll'), -90, 90) || 0 };
}
export function viewLink(r, base = location.origin + location.pathname) { return `${base}?view=${r.view}${r.level != null ? '&level=' + r.level : ''}${r.roll ? '&roll=' + r.roll : ''}`; }
// what a three.js camera sees now, as such a text; ground(x, y) is the height of the terrain
export function viewOf(camera, ground) {
  const q = (v) => +v.toFixed(3), e = camera.matrixWorld.elements, x = q(e[12]), y = q(-e[14]), tx = q(e[12] - e[8] * 30), ty = q(-e[14] + e[10] * 30);
  return [x, q(e[13] - ground(x, y)), y, tx, q(e[13] - e[9] * 30 - ground(tx, ty)), ty, +camera.fov.toFixed(2)].join(',');
}
