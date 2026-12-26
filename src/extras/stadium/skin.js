// Finishes of the stadium's outer wall, on top of the campus walls (src/extras/walls.js): precast panels with deep joints, run-off under every ledge, brick whose
// courses and dark headers stay readable from across the square.
import { patch } from '../../materials.js';
import { wallSkin, WALLS } from '../walls.js';

const swap = (sh, list) => { let f = sh.fragmentShader; for (const [a, b] of list) { if (!f.includes(a)) console.warn('stadium skin: not found: ' + a.slice(0, 60)); f = f.replace(a, b); } sh.fragmentShader = f; };
const WEATHER = 'diffuseColor.rgb = nbWeather(diffuseColor.rgb, vNbP, wn, gy);';
// tops: heights (world) of copings and ledges that shed water down the face below them
const RUN = (n) => `
      uniform float uStL[${n}], uStA;
      vec3 stRun(vec3 c, vec3 P, vec3 N, float px) {
        if (N.y > 0.55) return c * (0.66 + 0.30 * mN(P.xz * 1.7)) * (0.86 + 0.28 * mF(P.xz * 9.0, px * 9.0)); if (N.y < -0.5) return c;
        float x = dot(P.xz, vec2(-N.z, N.x)), a = 0.0, w = 0.0;
        for (int i = 0; i < ${n}; i++) { float d = uStL[i] - P.y, L = float(i) * 7.3; if (d < -0.02 || d > 7.0) continue; d = max(d, 0.0);
          float q = mN(vec2(x * 1.3, L)), len = 0.12 + 2.6 * q * q * q + 0.9 * mN(vec2(x * 5.1, L + 3.0)) * q, s = mF(vec2(x * 8.0, d * 0.30 + L), px * 8.0) * 0.55 + mF(vec2(x * 27.0, d * 0.55 + L), px * 27.0) * 0.45;
          a = max(a, exp(-d / len) * smoothstep(0.34, 0.68, s)); a = max(a, 0.55 * exp(-d * 5.0) * (0.45 + 0.55 * s)); w = max(w, exp(-d / 1.7) * smoothstep(0.70, 0.82, mF(vec2(x * 13.0 + 40.0, d * 0.2 + L), px * 13.0)) * (1.0 - exp(-d * 5.0))); }
        c *= 0.90 + 0.20 * mN(vec2(x * 0.33, P.y * 0.6)); c = mix(c, c * 1.18 + 0.02, w * 0.5 * uStA);
        return c * mix(vec3(1.0), vec3(0.40, 0.385, 0.36), a * uStA);
      }
`;
// light thrown up from the ground: keep its strength under soffits, take out most of its colour (it comes off pale paving here)
const BELOW = ['#include <aomap_fragment>', `#include <aomap_fragment>
      { float dn = smoothstep(-0.25, -0.85, normalize(vNbW).y * (gl_FrontFacing ? 1.0 : -1.0)); vec3 e = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.02)); e = vec3(dot(e, vec3(0.30, 0.59, 0.11))) * vec3(1.05, 1.0, 0.92); reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, e * diffuseColor.rgb * 0.75, dn * 0.85); }`];
// one casting is one stone, however its arris turns; green stays off the north side
const ONE = ['vec2 nbI = floor(wn.xz * 40.0 + 500.0)', 'vec2 nbI = vec2(3.0)'], GREY = ['vec3(0.86, 0.91, 0.80)', 'vec3(0.93, 0.915, 0.88)'];
const runs = (sh, tops, amount) => { sh.uniforms.uStL = { value: tops }; sh.uniforms.uStA = { value: amount }; };

export function precast(mat, { tops, amount = 0.8, panel = [2.6, 1.22], joint = 0.0075, mortar = [0.2, 0.01], key, ...o }) {
  return patch(wallSkin(mat, { kind: 'lime', block: [panel[0], 0, panel[1]], key: 'st' + key, ...o }), 'stPre' + key + tops.length, (sh) => {
    runs(sh, tops, amount);
    swap(sh, [
      [' + 0.5 * mod(row, 2.0) + mH(vec2(r, 3.1)) * 0.2', ''],                                                     // panels stand over one another, not in bond
      [': 0.0028, aa', `: ${joint.toFixed(4)}, aa`], ['smoothstep(j * 1.5, j * 6.0, px)', 'smoothstep(j * 2.0, j * 22.0, px)'],
      ['smoothstep(j, j + 0.004, e2)) * s * 0.32 * (1.0 - smoothstep(0.002, 0.006, px))', 'smoothstep(j, j + 0.016, e2)) * s * 0.62 * (1.0 - smoothstep(0.006, 0.020, px))'],
      ['c *= (0.89 + 0.22 * h)', 'c *= (0.93 + 0.13 * h)'], ['(h2 - 0.4) * 1.2)', '(h2 - 0.4) * 0.35)'],
      // cast stone has no bedding: the grain is laid a second time across the first, so it runs no way at all; soft blotches in place of layers
      ['n = textureGrad(uWlN, vec3(q, LY_lime), dx, dy); wlR = d.a;', `n = textureGrad(uWlN, vec3(q, LY_lime), dx, dy); { vec3 q4 = vec3(m.yx * 1.63 + h * 5.0, LY_lime), q5 = vec3(m * mat2(0.7071, -0.7071, 0.7071, 0.7071) * 3.9 + h2, LY_lime); vec2 x4 = dx.yx * 1.63, y4 = dy.yx * 1.63, x5 = dx * mat2(0.7071, -0.7071, 0.7071, 0.7071) * 3.9, y5 = dy * mat2(0.7071, -0.7071, 0.7071, 0.7071) * 3.9;
            d = d * 0.28 + textureGrad(uWlC, q4, x4, y4) * 0.36 + textureGrad(uWlC, q5, x5, y5) * 0.36; vec4 n4 = textureGrad(uWlN, q4, x4, y4), n5 = textureGrad(uWlN, q5, x5, y5); n.xy = vec2(0.5) + (n.xy - 0.5) * 0.35 + (n4.yx - 0.5) * 0.5 + (n5.xy - 0.5) * 0.7; n.a = min(n.a, min(n4.a, n5.a)); } wlR = d.a;`],
      ['c *= 0.95 + 0.10 * mN(m * vec2(1.3, 4.0) + h * 50.0);', 'c *= 0.86 + 0.28 * (0.5 * mN(m * 1.7 + h * 50.0) + 0.3 * mN(m * 5.3 + h2 * 50.0) + 0.2 * mF(m * 19.0, px * 19.0));'], ['vec3 mo = (uWlS * 0.55 + 0.13)', `vec3 mo = (uWlS * ${mortar[0].toFixed(3)} + ${mortar[1].toFixed(3)})`], ['mo * 0.68)', 'mo * 0.10)'], ONE, GREY, BELOW,
      ['      // rain, soot, damp, moss.', RUN(tops.length) + `
      vec3 stPit(vec3 c, vec2 m, float px, inout vec3 nt) { // air holes left by the mould
        float k = 1.0; if (px > 0.012) return c; for (int i = 0; i < 3; i++) { float s = i == 0 ? 0.10 : i == 1 ? 0.055 : 0.021; k = (i == 0 ? 0.6 : 1.0) * (1.0 - smoothstep(s * 0.035, s * 0.09, px)); if (k <= 0.0) break; vec2 q = m / s + float(i) * 3.7, g = floor(q), f = fract(q) - 0.5; float h = mH(g + 0.7); if (h < 0.80) continue; f -= (vec2(mH(g + 9.1), mH(g + 4.3)) - 0.5) * 0.6; float r = (i == 0 ? 0.03 : 0.05) + (i == 0 ? 0.05 : 0.10) * fract(h * 61.0), d = length(f), a = 1.0 - smoothstep(r * 0.7, r, d); c *= 1.0 - 0.62 * a * k; nt.xy += normalize(f + 1e-4) * 0.35 * k * (1.0 - smoothstep(0.0, 0.05, abs(d - r))); }
        return c * (0.95 + 0.10 * mix(0.5, mH(floor(m * 420.0)), k)); }
      // rain, soot, damp, moss.`],
      [WEATHER, WEATHER + ' if (abs(wn.y) < 0.5) diffuseColor.rgb = stPit(diffuseColor.rgb, nbM, max(length(wlDx), length(wlDy)), nbN); diffuseColor.rgb = stRun(diffuseColor.rgb, vNbP, wn, max(length(wlDx), length(wlDy)));'],
    ]);
  });
}

export function brick(mat, { tops, amount = 0.55, key, ...o }) {
  return patch(wallSkin(mat, { kind: 'brick', key: 'st' + key, ...o }), 'stBrick' + key + tops.length, (sh) => {
    runs(sh, tops, amount);
    swap(sh, [
      ['      vec3 nbAlbedo(vec2 m, vec2 id0, out vec3 nt) {', `      // the blend as a pixel sees it: six looks at the real bricks in it, so that dark and pale ones still show where the joints are gone
      vec3 stTint(vec2 m, vec2 id0, vec2 dx, vec2 dy) { vec3 s = vec3(0.0); for (int i = 0; i < 6; i++) { vec2 o = fract(vec2(0.5) + float(i) * vec2(0.7549, 0.5698)) - 0.5, q = m + dx * o.x + dy * o.y; float row = floor(q.y / 0.0677333), cx = floor(q.x / 0.2133333 + 0.5 * mod(row, 2.0)); vec2 id = mod(vec2(cx, row) + id0, 1009.0);
          float h = mH(id + 3.1), z = (mN(q * 0.31 + id0) - 0.5) * 0.35; h = clamp(h + z * h * (1.0 - h) * 2.0, 0.0, 1.0); s += h < uWlP[0].w ? uWlP[0].rgb : h < uWlP[1].w ? uWlP[1].rgb : h < uWlP[2].w ? uWlP[2].rgb : h < uWlP[3].w ? uWlP[3].rgb : uWlP[4].rgb; } return s / 6.0; }
      vec3 nbAlbedo(vec2 m, vec2 id0, out vec3 nt) {`],
      ['vec3 tint = uWlMean;', 'vec3 tint = px > 0.12 ? mix(stTint(m, id0, dx, dy), uWlMean, smoothstep(2.5, 6.0, px)) : uWlMean;'], ['(uWlV.x * 2.0 + 0.16)', '0.10'],
      ['near * own);', 'near * mix(own, 1.0, 0.35));'], ['mo * 0.68)', 'mo * 0.10)'], GREY, BELOW,
      ['      // rain, soot, damp, moss.', RUN(tops.length) + '      // rain, soot, damp, moss.'], [WEATHER, WEATHER + ' diffuseColor.rgb = stRun(diffuseColor.rgb, vNbP, wn, max(length(wlDx), length(wlDy)));'],
    ]);
  });
}

// The campus does not load the concrete tile, and a missing tile reads as the first one in the list, which is brick: joints all over the square and the rim.
// Then the fine limestone grain does the work, laid twice across itself. With 'conc' among the tiles of loadWalls() this steps aside.
export const plain = (mat) => (WALLS.at.conc != null ? mat : patch(mat, 'stNoConc', (sh) => { sh.fragmentShader = sh.fragmentShader.replace(/#define LY_conc [\d.]+/, '#define LY_conc LY_lime'); swap(sh, [['vec2 q2 = m * 1.31 + 0.4;', 'vec2 q2 = m.yx * 1.31 + 0.4;'], ['vec3(q2, LY_lime), dx * 1.31, dy * 1.31).rgb', 'vec3(q2, LY_lime), dx.yx * 1.31, dy.yx * 1.31).rgb'], ['vec3(q2, LY_lime), dx * 1.31, dy * 1.31).xy - 0.5', 'vec3(q2, LY_lime), dx.yx * 1.31, dy.yx * 1.31).yx - 0.5']]); }));

export function concrete(mat, { tops, amount = 0.7, key, ...o }) { // cast in place: the stand, its ribs and the rim
  return patch(plain(wallSkin(mat, { kind: 'conc', weather: true, key: 'st' + key, ...o })), 'stConc' + key + tops.length, (sh) => { runs(sh, tops, amount); swap(sh, [['mo * 0.68)', 'mo * 0.10)'], ONE, GREY, BELOW, ['      // rain, soot, damp, moss.', RUN(tops.length) + '      // rain, soot, damp, moss.'], [WEATHER, WEATHER + ' diffuseColor.rgb = stRun(diffuseColor.rgb, vNbP, wn, max(length(wlDx), length(wlDy)));']]); });
}
