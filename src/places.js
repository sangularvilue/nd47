// Places far from where the visitor begins whose drawing can wait: the Grotto's stones, the thickets round the lakes. What one bumps into, stands on or hears there,
// and every lamp (their number is written into all shaders), is there from the start; only the meshes come later, the nearest place first (src/late.js).
//   place(name, [x, y, r], make): where it is and how far it reaches, or a function that gives the metres from (x, y) to it. make(into) is a generator that adds to `into`. It yields where it may be interrupted; a promise it yields is waited for.
// Without anything to wait for (films, measurements, tools, the stage) it runs to its end at once, straight into the scene.
export const PLACES = { live: false, list: [] };
export function place(name, at, make, into) {
  const p = { name, far: typeof at === 'function' ? at : (x, y) => Math.hypot(at[0] - x, at[1] - y) - at[2], make, there: false };
  if (PLACES.live) PLACES.list.push(p); else { for (const wait of make(into)) void wait; p.there = true; }
  return p;
}
export const there = (name) => PLACES.list.every((p) => p.name !== name || p.there);
