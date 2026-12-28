// What the ground, trees, shrubs, lawn blades and fallen leaves of a stage scene hold: textures, buffers, programs, copies in main memory.
//   EV="import('/tools/foliage/count.js').then((m) => m.count(__stage.scene, __stage.renderer))" with node stage (tools/stage.html, lite=1)
const KIND = [[/^\|?(ground|paint|decal|water)/, 'ground'], [/leafS|shrub/, 'old shrubs'], [/leaf[NM]|bark|(?<!planting-)impostor|fallingLeaf|litter|needle/i, 'trees'], [/planting|mulch/, 'planting'], [/turf|tuft|leaves/, 'lawn']];
export function count(scene, renderer) {
  const out = {}, seen = new Set(), list = [], cpu = {}, bump = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  const arr = (kind, a) => { if (!a || seen.has(a)) return; seen.add(a); const x = a.array; bump(out[kind], 'buffers', a.count * a.itemSize * x.BYTES_PER_ELEMENT); bump(cpu, kind, x.byteLength); }; // an array let go of is still on the graphics card
  const CH = { 1028: 1, 1030: 2 }; // red, red and green; everything else as four
  const tex = (kind, t) => { if (!t?.isTexture || seen.has(t.source)) return; seen.add(t.source); const im = t.image || {}, w = im.width || t.userData.size || 0, h = im.height || t.userData.size || 0, d = im.depth || 1, mip = t.generateMipmaps || t.mipmaps?.length > 1 ? 4 / 3 : 1, b = w * h * d * mip * (t.isCompressedTexture ? 1 : (CH[t.format] || 4) * (t.type === 1015 ? 4 : t.type === 1016 ? 2 : 1)); if (!w) return;
    bump(out[kind], 'textures', b); list.push([kind, `${w}x${h}${d > 1 ? 'x' + d : ''}${mip > 1 ? ' mips' : ''}${t.isCompressedTexture ? ' etc2' : ''}`, +(b / 1048576).toFixed(2), (im.src || '').split('/').pop() || (t.isRenderTargetTexture ? 'drawn' : 'array')]); let c = im.data?.byteLength || 0; for (const m of t.mipmaps || []) if (m.data !== im.data) c += m.data?.byteLength || 0; bump(cpu, kind, c); };
  scene.traverse((o) => {
    const m = [o.material].flat()[0]; if (!o.isMesh || !m) return; const key = (m.userData.key || '') + ' ' + o.name, kind = KIND.find(([re]) => re.test(key))?.[1]; if (!kind) return; const k = out[kind] ||= { textures: 0, buffers: 0, meshes: 0, materials: 0 }; k.meshes++;
    for (const n in o.geometry.attributes) arr(kind, o.geometry.attributes[n]); arr(kind, o.geometry.index); arr(kind, o.instanceMatrix); arr(kind, o.instanceColor);
    for (const q of [m, o.customDepthMaterial]) if (q && !seen.has(q)) { seen.add(q); k.materials++; const u = renderer.properties.get(q).uniforms || {}; for (const n of ['map', 'normalMap', 'roughnessMap']) tex(kind, q[n]); for (const n in u) if (/uNor|uTuft|uBl|tLeaf|uFall|uGA|uGB|uGE|uGN|uGC|uGM|uGL|uTf[CN]|uTerr/.test(n)) tex(kind, u[n].value); }
  });
  const MB = (o) => { for (const k in o) if (typeof o[k] === 'object') MB(o[k]); else if (k !== 'meshes' && k !== 'materials') o[k] = +(o[k] / 1048576).toFixed(2); return o; };
  const progs = {}; for (const p of renderer.info.programs) { const k = KIND.find(([re]) => re.test(p.cacheKey.slice(-400)) || re.test(p.name))?.[1]; if (k) bump(progs, k, 1); }
  return { gpu: MB(out), cpu: MB(cpu), progs, programs: renderer.info.programs.length, list: list.sort((a, b) => b[2] - a[2]) };
}
