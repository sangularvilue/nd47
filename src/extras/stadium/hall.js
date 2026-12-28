// Under the stands: the ground-level concourse between the outer wall and the lowest rows, its vomitories, and where one can walk.
// Its size follows the lidar bowl above it; the fit-out (columns, stalls, lamps, signs) is a plain reading of a 1930 concrete stadium, not a survey.
import * as THREE from 'three';
import { patch } from '../../materials.js';
import { Mesh3, runs, steps, WALK, TOP, HOOD, TUN } from './bowl.js';
import { Skin, tube } from './wall.js';
import { fitHall, WORDS, ROWS, POSTERS, NAVY, FOOT, WALL, LINE, CONC } from './fitout.js';

const TAU = Math.PI * 2, up = [0, 1, 0], down = [0, -1, 0], wrap = (t) => ((t % TAU) + TAU) % TAU, off = (a, b) => wrap(a - b + Math.PI) - Math.PI;
export const HALL = 1.75, CEIL = 8.3; // concourse floor, underside of the slab above it
export const inner = (B, t) => B.r(t, 5.3); // block wall that closes the wedge under the lowest rows

export const EYE = { value: 1 }; // lamplight as the eye takes it: full for someone in the hall, dim behind the gates for someone outside in the sun
// painted block walls and worn concrete, lit by their own lamps (the light is in the vertex colours). flat: courses follow uv in metres / 2.4
const cxy = [438, -509]; // middle of the bowl, set by buildHall
export const BAYS = { value: null }; // four texels to a bay of the hall, the third on its column: distance from the middle of the bowl of the block wall, of the two rows of columns, and of the rim columns
export function paintedBlock(flat = false) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), flat ? 'hallLit' : 'tunLit', (sh) => {
    sh.uniforms.uEye = EYE; sh.uniforms.uBays = BAYS;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp, vTn; varying vec2 vTu;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vTp = position; vTn = normal; vTu = uv * 2.4;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vTp, vTn; varying vec2 vTu; uniform float uEye; ${flat ? 'uniform sampler2D uBays;' : ''} vec3 tGlow; float th(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float tn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(th(i), th(i + vec2(1., 0.)), f.x), mix(th(i + vec2(0., 1.)), th(i + vec2(1., 1.)), f.x), f.y); } float tRgh;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 tw = ${flat ? 'vTu' : 'vec2(abs(vTn.x) > .5 ? vTp.z : vTp.x, vTp.y)'};
        tRgh = .6; float ab = fwidth(vTp.x) + fwidth(vTp.z), br0 = ${flat ? 'step(vColor.b * 1.7, vColor.r)' : '0.'}; if (vTn.y > .7) { // floor: panels of four metres, grey traffic film, spills, trodden gum
          vec2 g = ${flat ? 'abs(fract(vTp.xz / 4.) - .5) * 4.' : 'vec2(abs(fract(vTp.z / 3.) - .5) * 3.)'}; float a = tn(vTp.xz * .35) * .5 + tn(vTp.xz * 1.7) * .3 + tn(vTp.xz * 6.) * .2, jw = ${flat ? '2.' : '1.5'} - max(g.x, g.y), j = 1. - smoothstep(.006, .012 + ab, jw), ed = 1. - smoothstep(.02, .3, jw); vec2 pc = floor(vTp.xz / ${flat ? '4. + .5' : '3.'}); 
          diffuseColor.rgb *= mix(.80, 1.12, a) * (.95 + .1 * th(pc)) * (1. - .5 * j / (1. + ab * 25.)) * (1. - .10 * ed); vec2 gc = floor(vTp.xz * 2.2), gp = (gc + .2 + .6 * vec2(th(gc), th(gc + 9.))) / 2.2; diffuseColor.rgb *= 1. - .4 * step(.72, th(gc + 3.)) * (1. - smoothstep(.012, .02 + ab * .5, length(vTp.xz - gp))) / (1. + ab * 60.);
          float sp = smoothstep(.66, .86, tn(vTp.xz * 1.9 + 31.) * .8 + .2 * tn(vTp.xz * 9.)); diffuseColor.rgb *= mix(vec3(1.), vec3(.86, .84, .81), sp); tRgh = mix(.42, .7, a) - .08 * sp; }
        else if (vTn.y < -.7) { float pl = th(vec2(floor(vTp.x / .15), floor(vTp.z / 2.4))), pj = 1. - smoothstep(.0, .012 + ab, (.5 - abs(fract(vTp.x / 1.2) - .5)) * 1.2); diffuseColor.rgb *= (1. + .07 * (pl - .5) / (1. + ab * 8.)) * mix(.93, 1.05, tn(vTp.xz * .8)) * (1. - .25 * pj / (1. + ab * 25.)); tRgh = .9; } // slab: the marks of its boards
        else { ${flat ? 'vec2 BK = mix(vec2(.4064, .2032), vec2(.2032, .0677), br0);' : 'const vec2 BK = vec2(.4, .2);'} vec2 q = tw / BK; q.x += .5 * mod(floor(q.y), 2.); vec2 f = min(fract(q), 1. - fract(q)) * BK; float d = min(f.x, f.y), aa = fwidth(tw.y) + fwidth(tw.x), jt = (1. - smoothstep(.004, .006 + aa, d)) / (1. + aa * 60.); // painted block
          diffuseColor.rgb *= (1. - .42 * jt) * (.93 + .1 * th(floor(q))) * mix(.8, 1.06, tn(tw * vec2(.6, 1.6)) * .6 + tn(tw * 7.) * .4); tRgh = .42 + .3 * jt; ${flat ? `if (vColor.r > vColor.b * 1.7) { float br = th(floor(q) + 7.3), fd = 1. - smoothstep(.03, .10, aa); diffuseColor.rgb *= mix(vec3(1.0), br < .14 ? vec3(.66, .62, .62) : br < .45 ? vec3(.92, .86, .80) : br < .8 ? vec3(1.04, 1.0, .95) : vec3(1.2, 1.2, 1.18), fd) * vec3(.95, 1.0, 1.06); }` : ''} }`)
      .replace('#include <roughnessmap_fragment>', `tGlow = vec3(1.); ${flat ? `if (vTp.y < 8.5) { // the older hall: shade where slab, beam, column and wall meet, runs under the slab, pools of lamplight
          vec2 c = vec2(vTp.x - CX, -vTp.z - CY); float R = length(c), a = fract(atan(c.y, c.x) / 6.2831853) * 48., i = floor(a), side = abs(a - i - .5) * 6.2831853 / 48. * R; vec4 b = texelFetch(uBays, ivec2(int(i) * 4 + 2, 0), 0), b0 = texelFetch(uBays, ivec2(int(a * 4.), 0), 0), b1 = texelFetch(uBays, ivec2(int(mod(floor(a * 4.) + 1., 192.)), 0), 0); b.xw = mix(b0.xw, b1.xw, fract(a * 4.)); float in1 = 1. - smoothstep(b.w - 1.5, b.w + .5, R), s = 1.;
          if (vTn.y < -.7) { float be = exp(-max(side - .25, 0.) / .75); s *= 1. - .62 * be * in1; s *= 1. - .5 * exp(-max(R - b.x, 0.) / .9); float w = tn(vTp.xz * .8 + 17.) * .6 + tn(vTp.xz * 3.1 + 5.) * .28 + tn(vTp.xz * 9.) * .12, rim = smoothstep(.56, .64, w) * (1. - smoothstep(.64, .80, w)); diffuseColor.rgb *= mix(vec3(1.), vec3(.72, .62, .48), (.32 * rim + .22 * smoothstep(.60, .72, w)) * in1 * (.15 + .85 * max(smoothstep(.58, .74, tn(vTp.xz * .21 + 3.)), exp(-side / .9)))); diffuseColor.rgb *= mix(vec3(1.), vec3(.62, .57, .50), in1 * smoothstep(.55, .8, tn(vec2(a * 9., R * .5))) * exp(-abs(side - .55) / .35)); }
          else if (vTn.y > .7) { for (int k = 1; k < 3; k++) { vec2 q = abs(vec2(side, R - b[k])); float d = length(max(q - .42, 0.)); s *= 1. - .72 * exp(-d / .5); } s *= 1. - .5 * exp(-max(R - b.x, 0.) / .5); diffuseColor.rgb *= mix(1., .80, smoothstep(.5, .75, tn(vTp.xz * .8 + 5.)) * exp(-max(R - b.x, 0.) / 1.4)); }
          else if (in1 > .5) { float up = b.x + 1.2 > R ? 4.6 - vTp.y : 8.2 - vTp.y, u = a * 13.; s *= 1. - .5 * exp(-max(up, 0.) / .5); s *= 1. - .35 * exp(-max(vTp.y - 1.75, 0.) / .16); diffuseColor.rgb *= mix(vec3(1.), vec3(.66, .58, .47), smoothstep(.62, .86, tn(vec2(u * 2.2, vTp.y * .25))) * exp(-max(up, 0.) / 1.1)); }
          tGlow = mix(vec3(1.), s * vec3(1.10, 1.0, .88), in1); diffuseColor.rgb *= mix(1., .55 + .45 * s, in1); }` : ''}
        float roughnessFactor = tRgh;`.replace('CX', cxy[0].toFixed(3)).replace('CY', cxy[1].toFixed(3)))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * tGlow * vec3(.80, .72, .60) * uEye;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= mix(.07, .3, uEye); reflectedLight.indirectSpecular *= mix(.1, .3, uEye) * vec3(1.15, 1., .8); /* what a floor in here mirrors is lamps and brick, not sky */');
  });
}

export function buildHall(B, O, { gate, axis, ramp, yEnd, yMouth, lite, doors }) { // O: outline() of wall.js, doors: the gates that stand open
  cxy[0] = B.cx; cxy[1] = B.cy; { const d = new Float32Array(192 * 4), rm = (q, i) => q(i / 192 * TAU); for (let i = 0; i < 192; i++) d.set([rm((t) => inner(B, t), i), rm((t) => inner(B, t) + 6, i), rm((t) => B.r(t, 14.5) + 0.6, i), rm((t) => B.rim(t)[0] - 0.1, i)], i * 4); const t = BAYS.value = new THREE.DataTexture(d, 192, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; }
  const { cx, cy, P, r, vom } = B, m = new Skin(), lamp = new Skin(), stall = new Mesh3(), sign = new Mesh3(), segs = [], people = [], N = lite ? 96 : 240;
  // Rx: inner face of the outer wall (wall.js); Rw: line of the rim columns, which the fittings keep to; Rc: from here outwards the room is taller; Rb: end of the tunnel
  const X0 = TUN.half + 0.12, HI = 12.55, Rw = (t) => B.rim(t)[0] + 0.45, Rx = O.inner, Rc = (t) => (O.open(t) ? Math.min(Rx(t) - 6.5, Rw(t) + 1) : Rx(t)), Rb = (t) => (Math.sin(t) > 0.9 ? Math.min(Rx(t), (yEnd - cy) / Math.sin(t)) : Rx(t));
  const low = vom.filter((v) => v.l === 0), radii = (t) => [inner(B, t) + 4, r(t, 14.5) - 3, Rw(t) - 3], tall = (t) => Rx(t) - 2.6;
  const L = (t, q) => { let s = 0; for (const a of [...radii(t), tall(t)]) s = Math.max(s, Math.exp(-(((q - a) / 5) ** 2))); return 0.42 + 0.5 * s * (0.8 + 0.2 * Math.cos(t * 96)); };
  // points of the hall never enter the tunnel, which crosses it
  const pt = (t, q, h, side) => { const p = P(t, q, h), a = axis(-p[2]); if (-p[2] < yEnd + 0.01 && Math.sin(t) > 0.9 && Math.abs(p[0] - a) < X0) p[0] = a + side * X0; return p; };
  const mul = (c, k) => (typeof c === 'number' ? [c * k, c * k, c * k] : c.map((v) => v * k));
  const ring = (q0, h0, q1, h1, hint, col, { gaps = [], n = 1, lamps = true, fine = false } = {}) => { for (const [a, b] of runs(gaps)) { const s = !fine ? steps(a, b, N) : [...steps(a, b, N), ...O.brk.flatMap((t) => [t, t + TAU]).filter((t) => t > a && t < b)].sort((p, q) => p - q); for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < n; j++) {
    const t0 = s[i], t1 = s[i + 1], tm = (t0 + t1) / 2; if (t1 - t0 < 1e-5 || Math.abs(q1(tm) - q0(tm)) + Math.abs(h1(tm) - h0(tm)) < 0.02) continue; const sd = tm < Math.PI / 2 ? 1 : -1, f0 = j / n, f1 = (j + 1) / n, V = (t, f) => { const u0 = q0(t), v0 = h0(t); return pt(t, u0 + (q1(t) - u0) * f, v0 + (h1(t) - v0) * f, sd); };
    const a0 = V(t0, f0), a1 = V(t1, f0), b1 = V(t1, f1), b0 = V(t0, f1); if (Math.hypot(a0[0] - a1[0], a0[2] - a1[2]) + Math.hypot(b0[0] - b1[0], b0[2] - b1[2]) < 0.05) continue;
    const hn = hint === up || hint === down ? hint : [Math.cos(tm) * hint, 0, -Math.sin(tm) * hint], k = lamps ? [[t0, a0], [t1, a1], [t1, b1], [t0, b0]].map(([t, p]) => mul(col, L(t, Math.hypot(p[0] - cx, -p[2] - cy)) * (hint === down ? 0.8 : 1))) : col, R = q0(tm);
    m.quad(a0, a1, b1, b0, hn, k, hint === up || hint === down ? null : [t0 * R, a0[1], t1 * R, a1[1], t1 * R, b1[1], t0 * R, b0[1]].map((v) => v / 2.4)); } } };
  const K = (v) => () => v, HID = O.gaps.map(([c, w], i, G) => { const [d, v] = G[(i + 1) % G.length], a = c + w, b = d - v + (i + 1 < G.length ? 0 : TAU); return [(a + b) / 2, (b - a) / 2]; }), ri = (t) => inner(B, t), rs = (t) => r(t, CEIL + 0.6), dado = (q, hint, top, gaps, sill, over = []) => { ring(q, K(HALL), q, K(HALL + 1.25), hint, FOOT, { gaps }); ring(q, K(HALL + 1.25), q, K(HALL + 1.33), hint, LINE, { gaps }); ring(q, K(HALL + 1.33), q, K(sill), hint, WALL, { gaps }); ring(q, K(sill), q, top, hint, WALL, { n: 2, gaps: over }); };
  const Rf = (t) => Math.min(Rw(t), Rb(t)) - 0.4; ring(ri, K(HALL), Rf, K(HALL), up, 0.34, { n: lite ? 6 : 11 }); ring(Rf, K(HALL), Rb, K(HALL), up, 0.34, { n: 2, fine: true }); ring(Rb, K(HALL), (t) => Rx(t) + 0.95, K(HALL), up, 0.34, { gaps: HID, fine: true });
  ring((t) => Rw(t) - 3, K(HALL - 0.012), (t) => Rx(t) + 0.95, K(HALL - 0.012), up, 0.3); // a second sheet under the joints of the first
  for (const [a, b, w] of [[yEnd - 0.05, gate[1] - 0.98, X0 + 0.6], [gate[1] - 0.98, gate[1] + 0.03, 2.29]]) m.quad([axis(a) - w, HALL + 0.025, -a], [axis(a) + w, HALL + 0.025, -a], [axis(b) + w, HALL + 0.025, -b], [axis(b) - w, HALL + 0.025, -b], up, 0.28); // threshold of the north gate, before the tunnel
  ring(ri, K(4.7), rs, K(CEIL), down, 0.42, { n: 3 }); ring(rs, K(CEIL), Rc, K(CEIL), down, 0.42, { n: lite ? 5 : 10 });
  ring(Rc, K(CEIL), Rc, K(HI), 1, 0.13, { gaps: HID, fine: true }); ring(Rc, K(HI), Rb, K(HI), down, 0.15, { n: 2, gaps: HID, fine: true }); ring(Rb, K(HI), (t) => Rx(t) + 0.05, K(HI), down, 0.15, { gaps: HID, fine: true });
  const vg = low.map((v) => [v.t, v.w * 0.985 / ri(v.t)]);
  dado(ri, 1, K(4.75), vg, 4.48); dado(Rx, -1, K(CEIL), O.gaps, HALL + 3.1, O.gaps);
  // walls of the tunnel box as they stand in the hall
  for (const s of [-1, 1]) for (let y = cy + ri(Math.PI / 2) - 0.2; y < yEnd; y += 4) { const z = Math.min(y + 4, yEnd), x = (q) => axis(q) + s * X0, w = (h0, h1, c) => m.quad([x(y), h0, -y], [x(z), h0, -z], [x(z), h1, -z], [x(y), h1, -y], [s, 0, 0], mul(c, 0.75), [y, h0, z, h0, z, h1, y, h1].map((v) => v / 2.4)); w(HALL, HALL + 1.25, FOOT); w(HALL + 1.25, HALL + 1.33, LINE); w(HALL + 1.33, z > cy + Rc(Math.PI / 2) ? HI : Math.min(CEIL, 4.7 + (y - cy - ri(Math.PI / 2)) * 0.4 + 1.8), WALL); }
  // vomitories: a ramp from the concourse to the row they open on, inside the wedge under the stands
  const box = (t, q, w, d, h0, h1, c, M = m) => { const p = P(t, q, h0); M.box(p, d, h1 - h0, w, t, c); };
  for (const v of low) { const a = v.out, b = ri(v.t), Q = (s, q, h) => P(v.t + s * v.w / q, q, h); m.quad(Q(-1, a, v.F), Q(1, a, v.F), Q(1, b, HALL), Q(-1, b, HALL), up, 0.24); m.quad(Q(-1, a, v.F + v.H - 0.12), Q(1, a, v.F + v.H - 0.12), Q(1, b, 4.48), Q(-1, b, 4.48), down, 0.3);
    for (const s of [-1, 1]) { const sd = [Math.sin(v.t) * s, 0, Math.cos(v.t) * s]; for (const [h0, h1, c] of [[0, 1.25, FOOT], [1.25, 1.33, LINE], [1.33, 2.5, WALL]]) m.quad(Q(s, a, v.F + h0), Q(s, b, HALL + h0), Q(s, b, h1 === 2.5 ? 4.48 : HALL + h1), Q(s, a, v.F + (h1 === 2.5 ? 2.38 : h1)), sd, mul(c, 0.8), [a, h0, b, h0, b, h1, a, h1].map((q) => q / 2.4)); } }
  // columns, rakers, lamps
  const cols = [], M = 48; for (let i = 0; i < M; i++) { const t = (i + 0.5) / M * TAU, q1 = ri(t) + 6, q2 = r(t, 14.5) + 0.6, q3 = Rw(t) - 5.6; if (Math.abs(Math.cos(t) * 100) < 6 && t < Math.PI) continue;
    const hs = Math.min(CEIL, 4.7 + (CEIL - 4.7) * (q1 - ri(t)) / (rs(t) - ri(t))); for (const [q, h] of [[q1, hs - 0.5], [q2, CEIL], [q3, CEIL]]) { if (q === q3) continue; box(t, q, 0.7, 0.7, HALL, h, mul(CONC, 1.3 * L(t, q)), stall); box(t, q, 0.73, 0.73, HALL, HALL + 1.25, [0.05, 0.06, 0.085], stall); cols.push([cx + Math.cos(t) * q, cy + Math.sin(t) * q, t]); if (q !== q1) { const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [cx + Math.cos(t) * (q + a * 0.35) - Math.sin(t) * b * 0.35, cy + Math.sin(t) * (q + a * 0.35) + Math.cos(t) * b * 0.35]); c.forEach((p, j) => segs.push([p, c[(j + 1) % 4]])); } }
    stall.beam(P(t, ri(t), 4.45), P(t, rs(t), CEIL - 0.25), 0.5, mul(CONC, 0.62), 0.8); stall.beam(P(t, rs(t), CEIL - 0.3), P(t, Rw(t), CEIL - 0.3), 0.5, mul(CONC, 0.62), 0.7); }
  for (let i = 0; i < 96; i++) { const t = (i + 0.5) / 96 * TAU; if (Math.abs(Math.cos(t) * 100) < 5 && t < Math.PI) continue; radii(t).forEach((q, j) => { const h = j ? CEIL - 0.9 : Math.min(CEIL, 4.7 + (CEIL - 4.7) * 4 / (rs(t) - ri(t))) - 0.45; box(t, q, 2.2, 0.3, h + 0.05, h + 0.14, 0.3); if (lite) { const p = P(t, q, h), X = (a, b) => [p[0] + Math.cos(t) * a * 1.05 - Math.sin(t) * b * 0.06, h, p[2] - Math.sin(t) * a * 1.05 - Math.cos(t) * b * 0.06]; lamp.quad(X(-1, -1), X(1, -1), X(1, 1), X(-1, 1), down, 1); } else box(t, q, 2.1, 0.12, h, h + 0.05, 1, lamp); }); }
  const D = TAU / M, lampH = (t, q) => (q === radii(t)[0] ? Math.min(CEIL, 4.7 + (CEIL - 4.7) * 4 / (rs(t) - ri(t))) - 0.45 : CEIL - 0.9), near3 = fitHall({ B, O, lite, ri, rs, Rw, Rc, Rx, HALL, CEIL, HI, L, m, stall, sign, segs, people, low, r, radii, lampH });
  const label = (t, q, dir, row, w, h, y) => { const c = P(t, q, y), T = [-Math.sin(t) * dir, 0, -Math.cos(t) * dir], V = (a, b) => [c[0] + T[0] * a * w / 2, y + b * h / 2, c[2] + T[2] * a * w / 2], v1 = 1 - row / ROWS, v0 = v1 - 1 / ROWS; { const B = (a, b, d) => { const p = V(a * 1.04, b * 1.25); return [p[0] - Math.cos(t) * dir * d, p[1], p[2] + Math.sin(t) * dir * d]; }; stall.quad(B(-1, -1, 0.012), B(1, -1, 0.012), B(1, 1, 0.012), B(-1, 1, 0.012), [Math.cos(t) * dir, 0, -Math.sin(t) * dir], NAVY); } sign.quad(V(-1, -1), V(1, -1), V(1, 1), V(-1, 1), [Math.cos(t) * dir, 0, -Math.sin(t) * dir], 1, [0, v0, 1, v0, 1, v1, 0, v1]); }; // text runs to the right of whoever faces it
  for (const d of doors) { const [x, y] = [d.a[0] + d.F.u[0] * d.w - d.F.n[0] * 1.06, d.a[1] + d.F.u[1] * d.w - d.F.n[1] * 1.06]; label(Math.atan2(y - cy, x - cx), Math.hypot(x - cx, y - cy), -1, 3, 3, 0.375, d.F.k === 'rockne' ? HALL + 4.7 : HALL + 8.3); }
  // tall outer part: lamps along the wall and the columns that carry the rim
  for (let i = 0; i < 120; i++) { const t = (i + 0.5) / 120 * TAU; if (!O.open(t) || !O.open(t + 0.03) || !O.open(t - 0.03) || Math.abs(Math.cos(t) * 120) < 5 && t < Math.PI) continue; { const a = P(t, Rc(t), HI - 0.3), b = P(t, Rx(t) - 0.02, HI - 0.3); stall.beam(a, b, 0.36, mul(CONC, 0.5), 0.6); // beams, a duct and a sprinkler main, bell lamps between the beams
      const t1 = t + TAU / 120, D = (u, d, h) => P(u, Rx(u) - d, h); tube(m, D(t, 4.7, HI - 1.05), D(t1, 4.7, HI - 1.05), 0.34, 0.34, lite ? 6 : 10, 0.34); tube(m, D(t, 3.1, HI - 0.75), D(t1, 3.1, HI - 0.75), 0.06, 0.06, lite ? 3 : 6, 0.3);
      if (i % 2) { const q = P(t + TAU / 240, tall(t) - 0.8, 0), Y = (h) => [q[0], h, q[2]]; tube(m, Y(HI - 1.45), Y(HI), 0.015, 0.015, 4, 0.1); tube(m, Y(HI - 1.85), Y(HI - 1.45), 0.26, 0.06, lite ? 6 : 12, 0.2); tube(lamp, Y(HI - 1.93), Y(HI - 1.86), 0.19, 0.19, lite ? 6 : 12); } } }

  // ---- walkable surfaces above the terrain. Two sheets: what one finds in the stands, and what one finds under them. A sheet that rises 1.2 m over the
  // floor is a wall for whoever stands on that floor and nothing at all for people in the rows above it, which plan-view walls cannot do.
  const pol = (x, y) => [Math.atan2(y - cy, x - cx), Math.hypot(x - cx, y - cy)], near = (t, q) => { let b = null, d = 9; for (const v of vom) { const e = Math.abs(off(t, v.t)) + (q > v.in - 3 && q < v.out + 8 ? 0 : 0.5); if (e < d) { d = e; b = v; } } return b; };
  const rows = B.rows.filter((R) => !R.tier), H0 = rows[0].h, rowAt = (t, q) => { let a = 0, b = rows.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (r(t, rows[c].h) <= q) a = c; else b = c - 1; } return rows[a]; };
  const stands = (x, y) => {
    const [t, q] = pol(x, y); if (q < B.wall(t) + 0.3 || q > r(t, 21.6)) return null; if (y > cy && Math.abs(x - TUN.x) < TUN.half && y < yMouth) return null;
    if (q < r(t, H0)) return H0; const w0 = r(t, 12.6), w1 = r(t, 14.5) - 0.05; if (q >= w0 && q < w1 - 0.35) return WALK;
    if (y > cy && Math.abs(x - TUN.x) < TUN.half + 0.3 && y < yMouth + 0.5) return HOOD + 1.7;
    const v = near(t, q), s = Math.abs(off(t, v.t)) * q, R = q < w0 ? rowAt(t, q) : null, h = R ? R.h : WALK;
    if (q > v.in && q < v.out && s < v.w - 0.3) return v.F; if (!R) return WALK + 1.1; if (q > v.in && q < v.out && s < v.w * 1.12 + 0.3) return h + 0.9;
    if (v.l === 0 && q <= v.in && s < v.w - 0.1 && R.h1 > v.F - 0.12) return h; // the row before the mouth has no bench
    for (const a of B.lowA) if (Math.abs(off(t, a)) * q < 0.58 && B.reaches(a, h)) { const h1 = R.last ? WALK : R.h1, e = R.last ? w0 : r(t, R.h1), a0 = r(t, h); return h1 - h > 0.8 ? h + (h1 - h) * Math.min(1, (q - a0) / (e - a0 - 0.05)) : q > e - 0.36 ? (h + h1) / 2 : h; }
    return h + 0.9;
  };
  const under = (x, y) => {
    const [t, q] = pol(x, y); if (q < r(t, 3.35)) return null; const v = near(t, q), s = Math.abs(off(t, v.t)) * q;
    if (v.l && q > v.out - 0.02 && q < v.out + 2.4 && s < v.w + 0.4) return s < v.w - 0.3 && q < v.out + 1.5 ? v.F : v.F + 1.2;
    if (y > cy + 50 && y < yEnd) { const d = Math.abs(x - axis(y)); if (d < TUN.half - 0.35) return null; if (d < TUN.half) return ramp(y) + 1.2; if (d < TUN.half + 0.6) return HALL + 1.2; }
    if (q > Rx(t) - 0.02) { for (const d of doors) { const a = (x - d.F.a[0]) * d.F.u[0] + (y - d.F.a[1]) * d.F.u[1], o = (x - d.F.a[0]) * d.F.n[0] + (y - d.F.a[1]) * d.F.n[1]; if (Math.abs(a - d.s) < d.w && o < 0.02 && o > -1.3) return HALL; } return q < Rx(t) + 0.05 ? HALL : null; }
    const a = ri(t); if (q < a + 0.35) { if (v.l === 0 && s < v.w - 0.3) return q < v.out ? null : v.F + (HALL - v.F) * Math.min(1, (q - v.out) / (a - v.out)); return HALL + 1.2; }
    if (q < a + 7) { const i = Math.round(wrap(t) / D - 0.5), c = (i + 0.5) * D; if (Math.abs(off(t, c)) * q < 0.65 && Math.abs(q - a - 6) < 0.65) return HALL + 1.2; }
    return HALL;
  };
  const inHall = (x, y) => { const [t, q] = pol(x, y); return q > ri(t) - 0.1 && q < Rx(t) && !(y > cy && y < yEnd && Math.abs(x - axis(y)) < X0); };
  // words without a ground of their own, so that they stand on the boards they are fixed to; below them eight posters. The phone gets the sheet at half size
  const signs = () => { const k = lite ? 0.5 : 1, c = document.createElement('canvas'); c.width = 1024 * k; c.height = 128 * ROWS * k; const g = c.getContext('2d'); g.scale(k, k); g.fillStyle = '#e9e6da'; g.font = 'bold 84px "Liberation Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; WORDS.forEach((s, i) => g.fillText(s, 512, i * 128 + 66, 1000));
    const INK = [['#ece6d6', '#14233f'], ['#1f4f86', '#f0ede2'], ['#e8e4d8', '#22262c'], ['#c49a3a', '#101a30'], ['#13233f', '#e2b95a'], ['#ebe7dc', '#8e2a22'], ['#dcd8cc', '#1b2c4c'], ['#16294a', '#ece8dc']];
    POSTERS.forEach((l, i) => { const x = (i % 4) * 256, y = 1024 + (i >> 2) * 256, [p, n] = INK[i], z = Math.min(58, 200 / l.length); g.fillStyle = p; g.fillRect(x, y + 14, 256, 242); g.fillStyle = n; g.fillRect(x + 14, y + 26, 228, 5); g.fillRect(x + 14, y + 237, 228, 5); g.font = `bold ${z * 0.86}px "Liberation Sans", Arial, sans-serif`; l.forEach((s, j) => g.fillText(s, x + 128, y + 136 + (j - (l.length - 1) / 2) * z, 216)); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  // one way in for the self-test and the README: north gate, hall, vomitory, down to the front walk, along it, up the next aisle
  const xy = (t, q) => [cx + Math.cos(t) * q, cy + Math.sin(t) * q], v0 = low.filter((v) => Math.sin(v.t) > 0.5 && Math.cos(v.t) > 0).sort((a, b) => b.t - a.t)[0], tp = Math.atan2(116, 9), aisle = B.lowA.filter((a) => B.reaches(a, 12)).slice().sort((a, b) => Math.abs(off(a, v0.t)) - Math.abs(off(b, v0.t)))[0];
  const arc = (a, b, q) => { const n = Math.ceil(Math.abs(off(b, a)) / 0.05), o = []; for (let i = 1; i <= n; i++) { const t = a + off(b, a) * i / n; o.push(xy(t, q(t))); } return o; }, fw = (t) => Math.max(B.wall(t) + 0.75, r(t, H0) - 1.2);
  const deg = (t) => t / TAU * 360, tg = Math.round(v0.t / (3 * D)) * 3 * D, route = { aisle: deg(aisle), walkR: Array.from({ length: 61 }, (_, i) => r(aisle + i * TAU / 60, 13.4)), aisles: B.lowA.filter((a) => B.reaches(a, 12)).map((a) => [deg(a), fw(a), r(a, 13.4)]), gates: doors.map((d) => [d.F.gate || 'N', d.a[0] + d.F.u[0] * d.w, d.a[1] + d.F.u[1] * d.w, ...d.F.n]), voms: low.map((v) => [Math.round(v.t / TAU * 3600) / 10, v.in]), path: [[gate[0], gate[1] - 2.8], [gate[0] + 6, gate[1] - 2.8], xy(tp, Rw(tp) - 3), ...arc(tp, tg, (t) => Rw(t) - 3), xy(tg, ri(tg) + 10), ...arc(tg, v0.t, (t) => ri(t) + 10), xy(v0.t, ri(v0.t) + 2), xy(v0.t, v0.in)], up: [xy(v0.t, fw(v0.t)), ...arc(v0.t, aisle, fw), xy(aisle, r(aisle, 8)), xy(aisle, r(aisle, 13.4))] };
  // the same from the middle opening of any other gate: straight in, round to the nearest portal, down it, and up the next full aisle to row 12
  route.ways = { N: [...route.path, ...route.up] }; for (const g of new Set(doors.map((d) => d.F.gate).filter(Boolean))) {
    const l = doors.filter((d) => d.F.gate === g), d = l[l.length >> 1], m = [d.a[0] + d.F.u[0] * d.w, d.a[1] + d.F.u[1] * d.w], at = (o) => [m[0] + d.F.n[0] * o, m[1] + d.F.n[1] * o], t0 = Math.atan2(at(-5)[1] - cy, at(-5)[0] - cx), v = low.slice().sort((a, b) => Math.abs(off(a.t, t0)) - Math.abs(off(b.t, t0)))[0], e = B.lowA.filter((a) => B.reaches(a, 12)).sort((a, b) => Math.abs(off(a, v.t)) - Math.abs(off(b, v.t)))[0], q0 = Math.hypot(at(-5)[0] - cx, at(-5)[1] - cy);
    const tb = Math.round(v.t / (3 * D)) * 3 * D; route.ways[g] = [at(6), at(0), at(-5), ...arc(t0, tb, () => q0), xy(tb, ri(tb) + 10), ...arc(tb, v.t, (t) => ri(t) + 10), xy(v.t, ri(v.t) + 2), xy(v.t, v.in), xy(v.t, fw(v.t)), ...arc(v.t, e, fw), xy(e, r(e, B.rows[12].h) + 0.2)]; }
  // nobody stands in the way of whoever walks one of these
  const clear = Object.values(route.ways).flatMap((w) => w.slice(1).map((b, i) => [w[i], b])); for (let i = people.length; i--;) { const x = people[i][0], y = -people[i][2]; if (clear.some(([a, b]) => { const ex = b[0] - a[0], ey = b[1] - a[1], k = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - a[0] - ex * k, y - a[1] - ey * k) < 0.9; })) people.splice(i, 1); }
  return { near: near3, route, m, lamp, stall, sign, signs, segs, people, stands, under, inHall };
}
