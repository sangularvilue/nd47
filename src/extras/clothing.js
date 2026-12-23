// clothing: fabrics, outfits and carried gear for the crowd. The work is in ./clothing/ and is used by avatars.js and crowd.js;
// this module only lays out a fitting-room for the test stage. Interface: see src/extras.js.
const AT = [423, -180]; // open lawn south of the library
export async function build(ctx) {
  if (!ctx.stage) return null;
  const { loadKit } = await import('../avatars.js'), { makeCrowd } = await import('../crowd.js'), q = new URLSearchParams(location.search);
  const kit = await loadKit(null, { lite: ctx.lite }), people = [], names = Object.keys(kit.avatars).filter((n) => !/Security/.test(n)), acts = ['idle', 'idle', 'listen', 'talk', 'idle', 'phone', 'idle', 'drink', 'idle', 'walk'], off = +(q.get('off') || 0);
  for (let i = 0; i < 10; i++) people.push({ x: AT[0] - 3.6 + i * 0.8, y: AT[1], h: (q.has('back') ? Math.PI : 0) + (((i * 7) % 5) - 2) * 0.12, act: acts[i], role: '' }); // facing south
  for (let i = 0; i < 30; i++) people.push({ x: AT[0] + 30 + ((i % 10) - 4.5) * 1.05 + ((i * 13) % 7) * 0.05, y: AT[1] + ((i / 10) | 0) * 1.2, h: (((i * 11) % 7) - 3) * 0.3, act: acts[(i * 3) % 10], role: i % 11 === 5 ? 'child' : '' });
  for (let i = 0; i < off; i++) kit.wardrobe.outfit(names[i % names.length]);
  const crowd = makeCrowd(kit, people, ctx.scene, { lod: [14, 30, 85] }); window.__crowd = { crowd, people, kit };
  return { update: (dt, cam) => crowd.update(dt, cam) };
}
