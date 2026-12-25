// The three premium levels over the west and east stands (Duncan and Corbett). Slab edges, terrace ends and roof lines are from the lidar survey (edges at 25.5, 30.2, 35.5
// and 41.2 m on both sides). West: levels, glazing, loge boxes under their sloping canopy and the row of floodlights by eye from photographs. East: the survey shows the same
// slab edges but rows up to the rim and no canopy; what stands between the slabs there is assumed to be like the west.
import * as THREE from 'three';
import { patch } from '../../materials.js';
import { GLASS_GLSL, ROOM_GLSL, glassUniforms } from '../../masonry.js';
import { Mesh3 } from './bowl.js';

const up = [0, 1, 0], down = [0, -1, 0];
export const EDGE = { W: (y) => 348.3 - (y + 459) * 0.006, E: (y) => 528.8 - (y + 457) * 0.0096 }, LOGE = { y0: -543, y1: -486, x: 358.7 };
export const inLoge = (x, y) => x < LOGE.x && y > LOGE.y0 - 0.4 && y < LOGE.y1 + 0.4;

// large panes with rooms behind them; the metal frames are drawn on the glass, so that they stay thin and calm from across the field
export function wideGlass() {
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, envMapIntensity: 0.6, side: THREE.DoubleSide }), 'wideGlass', (sh) => {
    glassUniforms(sh); sh.uniforms.uCell = { value: new THREE.Vector3(6.2, 4.2, 6) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vXp, vXn; varying vec2 vXu;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vXp = (modelMatrix * vec4(transformed, 1.0)).xyz; vXu = uv; vXn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vXp, vXn; varying vec2 vXu; uniform vec3 uCell;' + GLASS_GLSL + ROOM_GLSL) // uv: metres along the wall and above the floor
      .replace('#include <map_fragment>', `vec3 gV = normalize(vXp - cameraPosition), gW = normalize(vXn), roomCol; vec4 cover; vec2 q = max(fwidth(vXu), vec2(1e-4)); float far = smoothstep(0.05, 0.5, q.x);
        roomLook(vXu / uCell.xy, gV, gW, 41.0 + gW.x * 7.0, vec4(0.0, 0.05, 1.0, 0.95), 1.0 - far, roomCol, cover); vec2 pid = floor(vXu / vec2(1.55, 1.25)); float p1 = mH(pid + 3.0), p2 = mH(floor(vXu.xx / 6.2) + 11.0);
        float on = step(0.30, p2), lx = fract(vXu.x / 2.07) - 0.5, ly = vXu.y - 2.55; // most rooms have their lamps on: warm back walls, a row of pendants
        roomCol = mix(min(roomCol, vec3(0.6)) * vec3(0.55, 0.50, 0.42), vec3(0.030, 0.030, 0.027), 0.35 * far) + on * vec3(0.20, 0.125, 0.06) * (0.45 + 0.55 * p2) * exp(-0.5 * ly * ly) * (0.7 + 0.3 * mH(floor(vXu.xx / 2.07) + 5.0)) + on * vec3(1.5, 0.95, 0.45) * smoothstep(0.10 + q.x * 0.5, 0.03, length(vec2(lx * 2.07, ly))) * (1.0 - 0.5 * far);
        float who = step(0.38, mH(floor(vXu.xx / 0.9) + 7.0)) * step(length(vec2((fract(vXu.x / 0.9) - 0.5) * 1.6, max(0.0, vXu.y - 1.05) * 1.4)), 0.42) * (1.0 - 0.45 * far); roomCol = mix(roomCol, 0.6 * mix(vec3(0.02, 0.024, 0.04), vec3(0.09, 0.075, 0.06), mH(floor(vXu.xx / 0.9) + 2.0)), who); // people at the window
        vec2 e = vec2(0.5 * 1.55 - abs(fract(vXu.x / 1.55) * 1.55 - 0.5 * 1.55), abs(vXu.y - 1.12)), w = vec2(0.06, 0.05), f = clamp((w - e) / q + 0.5, 0.0, 1.0) * min(vec2(1.0), 2.0 * w / q); float fr = max(f.x, f.y);
        diffuseColor.rgb = mix(vec3(0.0), vec3(0.46, 0.46, 0.44), fr);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.06, 0.45, fr);')
      .replace('#include <normal_fragment_maps>', 'vec3 paneN = paneNormal(vXp, gW, vec2(mH(pid), mH(pid + 5.3)) * 0.5 - 0.25, 0.1); normal = normalize((viewMatrix * vec4(paneN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n vec4 gl = glassLook(gV, paneN); gl.rgb = mix(gl.rgb, vec3(dot(gl.rgb, vec3(0.3, 0.55, 0.15))) * vec3(1.03, 1.0, 0.93), 0.75) * 0.6; totalEmissiveRadiance += (roomCol * vec3(1.0, 1.0, 0.95) * (1.0 - gl.a) + gl.rgb * gl.a) * (1.0 - fr);');
  });
}

export function buildPremium({ lite = false, rim }) {
  const pale = new Mesh3(), soffit = new Mesh3(), glass = new Mesh3(), teal = new Mesh3(), bench = new Mesh3(), metal = new Mesh3(), roof = new Mesh3(), led = [], lamps = [], people = [], boxes = [];
  let s0 = 97; const rnd = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647);
  for (const side of ['W', 'E']) {
    const sg = side === 'W' ? 1 : -1, X = EDGE[side], n = [sg, 0, 0], back = [-sg, 0, 0], P = (y, d, h) => [X(y) - sg * d, h, -y], DEEP = 7.1, yaw = side === 'W' ? -Math.PI / 2 : Math.PI / 2, faceUp = Math.atan2(-sg, 0);
    void yaw;
    const wall = (m, a, b, d, h0, h1, k = 1, hint = n) => { const L = Math.ceil((b - a) / 14); for (let i = 0; i < L; i++) { const u = a + (b - a) * i / L, v = a + (b - a) * (i + 1) / L; m.quad(P(u, d, h0), P(v, d, h0), P(v, d, h1), P(u, d, h1), hint, k, [u - a, h0 - h0, v - a, 0, v - a, h1 - h0, u - a, h1 - h0]); } };
    const flat = (m, a, b, d0, d1, h, k = 1, hint = up, h1 = h) => m.quad(P(a, d0, h), P(b, d0, h), P(b, d1, h1), P(a, d1, h1), hint, k);
    const end = (m, y, d0, d1, h0, h1, dir, k = 0.9) => m.quad(P(y, d0, h0), P(y, d1, h0), P(y, d1, h1), P(y, d0, h1), [0, 0, -dir], k, [d0, 0, d1, 0, d1, h1 - h0, d0, h1 - h0]);
    // a slab with its upstand: outer face, groove under the coping, soffit that runs back into the dark
    const slab = (a, b, h0, floor, top) => { wall(pale, a, b, 0, h0, top); wall(pale, a, b, -0.05, top - 0.16, top + 0.02); flat(pale, a - 0.03, b + 0.03, -0.05, 0.3, top + 0.02); wall(pale, a, b, 0.3, floor, top, 0.7, back); flat(soffit, a, b, 0, DEEP, h0, [[0.62, 0.62, 0.62], [0.62, 0.62, 0.62], [0.22, 0.22, 0.22], [0.22, 0.22, 0.22]], down); flat(pale, a, b, 0.3, DEEP, floor, 0.75); for (const [y, k] of [[a, -1], [b, 1]]) end(pale, y, 0, DEEP, h0, top, k); };
    const LV = [[-575.6, -445.4, 23.55, 24.5, 25.4], [-575.6, -447.5, 28.75, 29.6, 30.2], [-575.0, -448.5, 34.0, 34.9, 35.5]], R0 = -562.6, R1 = -459.4;
    LV.forEach((l) => slab(...l));
    // terraces: four steps with benches, people, and glazed rooms behind
    const terrace = (a, b, floor, ceil, full = 0.86) => {
      for (let j = 0; j < 4; j++) { const d = 0.75 + j * 1.0, h = floor + 0.02 + j * 0.42; flat(pale, a, b, d, d + 1.0, h, [[0.8, 0.8, 0.8], [0.8, 0.8, 0.8], [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]]); wall(pale, a, b, d, h - 0.42, h, 0.55);
        for (let y = a; y < b - 1; ) { const w = 4.6 + rnd() * 2.2, z = Math.min(b, y + w); flat(bench, y + 0.5, z - 0.5, d + 0.45, d + 0.78, h + 0.44, 0.9); wall(bench, y + 0.5, z - 0.5, d + 0.45, h + 0.34, h + 0.44, 0.7); const c = Math.floor((z - y - 1) / 0.56), gap = rnd() < 0.12 ? 0.2 : full; for (let i = 0; i < c; i++) if (rnd() < gap) { const p = P(y + 0.5 + (i + 0.5) * (z - y - 1) / c, d + 0.6, h); people.push([p[0], h, p[2], faceUp, 0, 0, rnd() < 0.72 ? 5 : -1, 1.1]); } y = z; } }
      const g = floor + 0.02 + 3 * 0.42; flat(pale, a, b, 4.75, DEEP, g, 0.5); wall(glass, a, b, 6.0, g, ceil); for (const [y, k] of [[a, -1], [b, 1]]) { const m = teal; end(m, y, 0.1, 4.7, floor + 0.3, floor + 2.5, k); }
      for (let y = a + 5; y < b - 2; y += 9.3) { wall(pale, y - 0.3, y + 0.3, 4.6, floor, ceil, 0.7); for (const k of [-1, 1]) end(pale, y + k * 0.3, 4.6, 5.2, floor, ceil, k, 0.55); } };
    const G0 = -541, G1 = -481; terrace(-575.2, -445.8, 24.5, 28.75); terrace(-575.2, -447.9, 29.6, 34.0); // open rows from end to end, the rooms lie behind them
    for (const y of [-534, -508, -487]) for (const k of [-1, 1]) wall(pale, y + k * 3.1 - 0.12, y + k * 3.1 + 0.12, 0.35, 24.5, 26.2, 0.9); // low partitions
    // the glass hall under the roof
    wall(glass, R0, R1, 2.6, 34.92, 39.7); flat(pale, R0, R1, 0.3, 2.6, 34.9, 0.8); wall(teal, R0, R1, 0.14, 35.5, 36.0); for (let y = R0 + 1; y < R1 - 1; y += 0.9 + rnd() * 1.6) { const p = P(y, 0.75 + rnd() * 0.8, 34.92); people.push([p[0], 34.9, p[2], faceUp + (rnd() - 0.5), 0, 0, -1, 1.1]); }
     for (const [y, k] of [[R0, -1], [R1, 1]]) end(glass, y, 2.6, DEEP, 34.92, 39.7, k);
    for (const [a, b] of [[-575, R0], [R1, -448.5]]) { wall(teal, a, b, 0.14, 35.5, 36.3); for (let i = 0; i < 9; i++) { const y = a + (b - a) * rnd(), d = 0.8 + rnd() * 4.5, p = P(y, d, 34.92); people.push([p[0], 34.9, p[2], faceUp + (rnd() - 0.5) * 2, 0, 0, -1, 1.1]); } wall(glass, a, b, DEEP - 0.05, 34.92, 36.9); }
    wall(pale, R0 - 0.4, R1 + 0.4, -0.15, 39.7, 41.15); flat(roof, R0 - 0.4, R1 + 0.4, -0.15, DEEP + 1, 41.2); flat(soffit, R0 - 0.4, R1 + 0.4, -0.15, DEEP, 39.7, 0.6, down); for (const [y, k] of [[R0 - 0.4, -1], [R1 + 0.4, 1]]) end(pale, y, -0.15, DEEP, 39.7, 41.15, k);
    // back of the low terraces beyond the hall
    for (const [a, b] of [[-576, R0], [R1, -445.2]]) wall(pale, a, b, DEEP, 21.7, 36.9, 0.8);
    // behind the last row: floor, wall and the shade under the first slab
    { const N = 26, a = -576, b = -445.2; for (let i = 0; i < N; i++) { const u = a + (b - a) * i / N, v = a + (b - a) * (i + 1) / N, x = (y) => { const X1 = X(y) - sg * 2.2, q = rim(y, sg); return sg > 0 ? Math.max(q + 0.3, X1) : Math.min(q - 0.3, X1); }; pale.quad([x(u), 21.7, -u], [x(v), 21.7, -v], P(v, 2.4, 21.7), P(u, 2.4, 21.7), up, 0.7); } wall(pale, a, b, 2.4, 21.7, 23.55, [[0.45, 0.45, 0.45], [0.45, 0.45, 0.45], [0.2, 0.2, 0.2], [0.2, 0.2, 0.2]]); wall(glass, G0, G1, 2.35, 21.75, 23.5); }
    led.push({ a: P(-575.5, -0.06, 28.82), b: P(-447.6, -0.06, 28.82), h: 1.12, n: sg });
    // floodlights on the edge of the roof, in groups with every other group burning
    metal.beam(P(R0 + 1, -0.3, 41.75), P(R1 - 1, -0.3, 41.75), 0.12); for (let k = 0, y = R0 + 2; y < R1 - 1; k++, y += 1.16) { const g = Math.floor(k / 6); if (k % 6 === 5) { metal.beam(P(y, 0.6, 41.15), P(y, -0.3, 41.75), 0.1); continue; } metal.beam(P(y, -0.3, 41.75), P(y, -0.3, 42.2), 0.06); lamps.push({ p: P(y, -0.35, 42.4), n: sg, on: g % 2 === 0 }); }
    if (side === 'W') { // loge boxes under a sloping metal canopy
      const { y0, y1 } = LOGE, C = (y, x, h) => [x, h, -y], xa = (y) => X(y) + 0.9, xb = 354.3; const S = 19; for (let i = 0; i < S; i++) { const u = y0 + (y1 - y0) * i / S, v = y0 + (y1 - y0) * (i + 1) / S; roof.quad(C(u, xa(u), 24.42), C(v, xa(v), 24.42), C(v, xb, 23.62), C(u, xb, 23.62), up, 1); soffit.quad(C(u, xa(u), 24.1), C(v, xa(v), 24.1), C(v, xb, 23.3), C(u, xb, 23.3), down, 0.6); pale.quad(C(u, xb, 23.3), C(v, xb, 23.3), C(v, xb, 23.62), C(u, xb, 23.62), n, 1); metal.beam(C(u, xa(u), 24.46), C(u, xb, 23.66), 0.05, 5);
        glass.quad(C(u, 353.5, 20.45), C(v, 353.5, 20.45), C(v, 353.5, 23.35), C(u, 353.5, 23.35), n, 1, [u - y0, 0, v - y0, 0, v - y0, 2.9, u - y0, 2.9]); pale.quad(C(u, 353.55, 19.2), C(v, 353.55, 19.2), C(v, 353.55, 20.45), C(u, 353.55, 20.45), n, 0.85); }
      for (const [y, k] of [[y0, -1], [y1, 1]]) pale.quad(C(y, xa(y), 19.5), C(y, 353.5, 19.5), C(y, 353.5, 23.4), C(y, xa(y), 24.1), [0, 0, -k], 0.8);
      for (const [y, k] of [[y0 - 0.3, -1], [y1 + 0.3, 1]]) { for (const kk of [-1, 1]) pale.quad(C(y + kk * 0.12, 353, 20.9), C(y + kk * 0.12, LOGE.x, 18.4), C(y + kk * 0.12, LOGE.x, 19.5), C(y + kk * 0.12, 353, 22.1), [0, 0, -kk], 0.95); void k; pale.quad(C(y - 0.12, 353, 22.1), C(y + 0.12, 353, 22.1), C(y + 0.12, LOGE.x, 19.5), C(y - 0.12, LOGE.x, 19.5), up, 1); }
      [[354.7, 20.4], [356.4, 19.6], [358.1, 18.8]].forEach(([x, h], j) => { flat3(x - 0.75, x + 0.85, h, y0, y1); for (let y = y0 + 1.6; y < y1 - 1; y += 3.4) { if (rnd() < 0.06) continue; boxes.push({ t: 'loge', p: [x, h, -y], yaw: Math.PI / 2 }); for (const q of [-0.85, 0, 0.85]) { let up = false; if (rnd() < 0.6) { const sits = rnd() < 0.8; people.push([x - 0.15, h, -(y + q), faceUp, 0, 0, sits ? 5 : -1, 1.1]); up = !sits; } boxes.push({ t: 'logechair', p: [x - (up ? 0.67 : 0.17), h, -(y + q)], yaw: Math.PI / 2 + (up ? 0.35 : 0.12) * Math.sin(y * 9 + q * 5) }); } } void j; });
    }
  }
  function flat3(x0, x1, h, y0, y1) { pale.quad([x0, h, -y0], [x1, h, -y0], [x1, h, -y1], [x0, h, -y1], up, 0.8); pale.quad([x1, h - 0.8, -y0], [x1, h - 0.8, -y1], [x1, h, -y1], [x1, h, -y0], [1, 0, 0], 0.85); }
  void lite;
  return { pale, soffit, glass, teal, bench, metal, roof, led, lamps, people, boxes };
}
