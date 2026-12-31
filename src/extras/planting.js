// Planting at close-up quality: clipped yew and box, burning bush, hydrangea, feather reed grass, hostas, pachysandra, mums and
// pansies in edged mulch beds along the campus facades, and Boston ivy on a few old walls.
//   planting/plan.js    the rule: which stretches of wall get a bed, and what stands in it (from data/campus.json alone)
//   assets/planting/quad.json  the God Quad's own beds, plant by plant (tools/planting/quad.mjs)
//   planting/plants.js  the plants, three densities each, all cut from one atlas (tools/planting/atlas.py)
//   planting/far.js     what the shrubs turn into in the distance: one card with a picture of the plant from that side
// Drawn as one instanced mesh per plant and density, refilled from a grid as the camera moves; densities cross-fade by dissolve.
// Lighting and wind follow the trees (src/eztrees.js): soft normals out of the crown, light through the leaf, one wind field.
import { small } from '../small.js';
import * as THREE from 'three';
import { patch, installMaterial, G } from '../materials.js';
import { openRect, CELL } from '../windows.js';
import { TER } from '../terrain.js';
import { mulberry, hash1, inPoly } from '../geo.js';
import { MAKERS } from './planting/plants.js';
import { planBeds, plantRun, facades } from './planting/plan.js';
import { yards } from './planting/yards.js';
import { moundBeds, bedsOf, settled, statueBed, RING } from './planting/quadbeds.js';
import { lyonsBeds } from '../signature/south.js';
import { mainPlants } from '../signature/mainplants.js';
import { bedShift, FRONT_BEDS } from './walks/front.js';
import { axisMove } from '../axis.js';
import { yewTips } from '../needles.js';
import { needleLight } from '../eztrees.js';
import { bakeFar, farMaterial, DITHER } from './planting/far.js';

const DIR = new URL('../../assets/planting/', import.meta.url).href, CUT = 0.42;
const image = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(url)); i.src = url; });
const half = (im, k) => { const c = document.createElement('canvas'); c.width = c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, -k * im.height, 0); return c; };

// colour | coverage -> RGBA; each mip keeps the share of texels that pass the cut-out, so far plants neither thin out nor shimmer
const drop = (c) => { c.width = c.height = 0; }; // a canvas keeps its pixels until it is collected
async function loadAtlas(url, small) { // small: starts one step down
  const px = (k, im, W) => { const c = half(im, k), d = c.getContext('2d').getImageData(0, 0, W, W).data; drop(c); return d; };
  const im = await image(url), W = im.height, a = px(0, im, W), b = px(1, im, W);
  const cur = new Uint8Array(W * W * 4); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const o = ((W - 1 - y) * W + x) * 4, i = (y * W + x) * 4; cur[o] = a[i]; cur[o + 1] = a[i + 1]; cur[o + 2] = a[i + 2]; cur[o + 3] = b[i]; }
  const cell = (d, w, k, fn) => { const n = w / 4, x0 = (k % 4) * n, y0 = (k >> 2) * n; for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) fn((y * w + x) * 4 + 3); };
  const cover = Array.from({ length: 16 }, (_, k) => { let n = 0; cell(cur, W, k, (i) => { if (cur[i] > CUT * 255) n++; }); return n / (W * W / 16); }), mips = [{ data: cur, width: W, height: W }];
  let raw = cur, w = W;
  while (w > 1) {
    const h = w >> 1, d = new Uint8Array(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const p = (y * 2 * w + x * 2) * 4, q = p + 4, e = p + w * 4, f = e + 4, o = (y * h + x) * 4; for (let k = 0; k < 4; k++) d[o + k] = (raw[p + k] + raw[q + k] + raw[e + k] + raw[f + k] + 2) >> 2; }
    raw = d; w = h; const out = d.slice();
    if (w >= 16) for (let k = 0; k < 16; k++) { const hist = new Uint32Array(256); let n = 0; cell(d, w, k, (i) => { hist[d[i]]++; n++; }); let t = 255, acc = 0; while (t > 1 && acc + hist[t] < cover[k] * n) acc += hist[t--]; const f = Math.min(6, CUT * 255 / Math.max(4, t)); cell(d, w, k, (i) => { out[i] = Math.min(255, d[i] * f); }); }
    else for (let i = 3; i < out.length; i += 4) out[i] = Math.min(255, d[i] * 1.7);
    mips.push({ data: out, width: w, height: w });
  }
  if (small) mips.shift(); const t = new THREE.DataTexture(mips[0].data, mips[0].width, mips[0].width); t.mipmaps = mips; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------------- plant shader ----------------
const U = { eye: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3(0, 1, 0) } };
const VERT = `attribute vec4 aC, aV; uniform vec3 uEye, uSun; uniform vec4 uRange; uniform vec2 uWind; uniform float uTime;
  vec3 swayP(vec3 p, vec3 c, vec3 ip, float flex, float rnd) {          // the trees' wind field, scaled to a shrub
    float h = clamp(c.y, 0.0, 2.2), ph = uTime * 0.9 + ip.x * 0.045 + ip.z * 0.06, gust = 0.55 + 0.45 * sin(uTime * 0.23 + ip.x * 0.013 - ip.z * 0.017);
    float k = (0.004 + 0.022 * max(0.0, flex - 0.5)) * (p.y > 0.0 ? 1.0 : 0.0), lift = flex > 1.4 ? p.y * p.y : h;
    vec2 d = uWind * (0.5 + 0.7 * sin(ph) + 0.25 * sin(ph * 2.3 + 1.7) + 0.3 * sin(uTime * 2.1 + ip.x * 3.0 + rnd * 5.0)) * lift * k * gust;
    float fl = uTime * (2.6 + rnd * 2.2) + rnd * 40.0; vec3 arm = p - c;
    return vec3(d.x, 0.0, d.y * 1.4) + vec3(0.5, 0.35, -0.5) * sin(fl) * dot(arm, arm) * 0.55 * flex; }`;
const BEGIN = `vec3 iP = instanceMatrix[3].xyz, transformed = position; transformed += swayP(position, aC.xyz, iP, aC.w, aV.y);`;
const LIGHT = THREE.ShaderChunk.lights_physical_pars_fragment + `
  vec3 gLeafN, gTrans; float gGloss;
  void RE_Direct_Leaf( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
    float nl = dot( geometryNormal, directLight.direction ), cl = dot( gLeafN, directLight.direction ), into = pow( saturate( - dot( geometryViewDir, directLight.direction ) ), 5.0 );
    vec3 li = directLight.color;
    float front = 0.55 * saturate( nl * 0.65 + 0.35 ) + 0.6 * saturate( cl ), back = 0.3 * saturate( 0.6 - nl * 0.4 ) + 0.75 * saturate( - cl );
    reflectedLight.directSpecular += li * saturate( cl ) * min( BRDF_GGX( directLight.direction, geometryViewDir, normalize( geometryNormal * 0.5 + gLeafN ), material ), vec3( 0.03 ) ) * vPl.x * gGloss;
    reflectedLight.directDiffuse += li * RECIPROCAL_PI * mix( 0.45, 1.0, vPl.x ) * ( material.diffuseColor * front + gTrans * back * ( 1.0 + 1.6 * into ) );
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Leaf
`;
export function plantMaterial(tex, range, lift = 0) { // lift: more of the shade's light for clipped evergreens, most at the foot: in photographs a shaded hedge is as green below as above
  const uLift = { value: lift }, uRange = { value: range }, uni = (sh) => { sh.uniforms.uEye = U.eye; sh.uniforms.uSun = U.sun; sh.uniforms.uRange = uRange; sh.uniforms.uLift = uLift; sh.uniforms.uTime = G.time; sh.uniforms.uWind = G.wind; };
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: CUT, side: THREE.DoubleSide, roughness: 0.52, envMapIntensity: 0.8 });
  patch(m, 'planting', (sh) => {
    uni(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 color; ${VERT} varying vec3 vTint; varying vec4 vPl; varying vec2 vFade;`)
      .replace('#include <begin_vertex>', BEGIN).replace('#include <color_vertex>', '')
      .replace('#include <shadowmap_vertex>', `
        { float dE = distance(uEye, iP); vTint = color * mix(vec3(1.0), instanceColor, aV.w) * vec3(1.0, 0.95 + 0.1 * fract(aV.y * 7.7), 1.0); vPl = vec4(aV.x, aV.z, aV.y, aC.y);
          vFade = vec2(uRange.x > 0.0 ? smoothstep(uRange.x - uRange.z, uRange.x, dE) : 1.0, 1.0 - smoothstep(uRange.y - uRange.w, uRange.y, dE));
          #if defined(USE_SHADOWMAP)
            worldPosition.xyz += uSun * 0.06;
          #endif
        }
        #include <shadowmap_vertex>`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uLift; varying vec3 vTint; varying vec4 vPl; varying vec2 vFade; ${DITHER}`)
      .replace('#include <map_fragment>', `
        { float dz = ign(gl_FragCoord.xy); if (vFade.x < 0.999 && 1.0 - dz > vFade.x) discard; if (vFade.y < 0.999 && dz >= vFade.y) discard; }
        vec4 lt = texture2D(map, vMapUv, -0.9 * (1.0 - smoothstep(6.0, 22.0, vViewPosition.z))); /* a spray is a few dozen pixels across: keep its leaves apart up close */ diffuseColor.a *= lt.a; diffuseColor.rgb *= vTint * lt.rgb; gGloss = smoothstep(0.02, 0.3, lt.g) * (0.35 + 0.65 * vPl.z);
        vec3 faceN = cross(dFdx(vViewPosition), dFdy(vViewPosition)), eyeV = normalize(vViewPosition); { float l = length(faceN); faceN = l > 1e-12 ? faceN / l : eyeV; } if (dot(faceN, eyeV) < 0.0) faceN = -faceN;`)
      .replace('#include <color_fragment>', '')
      .replace('#include <lights_physical_pars_fragment>', LIGHT)
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = 1.0; vec3 vn = normalize(vNormal); gLeafN = normalize(mix(faceN, vn + eyeV * 0.25, 0.25 + 0.55 * smoothstep(5.0, 40.0, vViewPosition.z)));
        vec3 normal = normalize(vn + gLeafN * 0.85), nonPerturbedNormal = normal; gTrans = pow(diffuseColor.rgb, vec3(0.86)) * vec3(0.98, 0.92, 0.5) * vPl.y;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * material.diffuseColor * 0.2 * vPl.x;      // sunlight handed on from leaf to leaf
          reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * gTrans * vPl.x * vPl.x * ( 0.05 + 0.3 * pow(abs( saturate( - dot( geometryViewDir, directionalLights[ 0 ].direction ) )), 4.0 ) );
        #endif`)
      .replace('#include <aomap_fragment>', '{ vec3 al = min( diffuseColor.rgb * 1.6, vec3( 0.9 ) ); float ao = 0.32 + 0.68 * vPl.x; vec3 mb = max( vec3( ao ), ( ( ao * ( 2.0404 * al - 0.3324 ) - 4.7951 * al + 0.6417 ) * ao + 2.7552 * al + 0.6903 ) * ao ); reflectedLight.indirectDiffuse *= min( mb, vec3( 1.0 ) ) * ( 2.1 + 0.3 * vPl.y ) * ( 1.0 + uLift * ( 1.2 - smoothstep( 0.1, 1.0, vPl.w ) ) ); } reflectedLight.indirectSpecular *= vPl.x * 0.6;');
  });
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.onBeforeCompile = (sh) => { uni(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <begin_vertex>', BEGIN); }; d.customProgramCacheKey = () => 'plantingDepth';
  return { m, d };
}

// ---------------- mulch ----------------
function mulchMaterial(im, aniso, small) {
  const tex = (k, srgb) => { let c = half(im, k); if (small) { const h = document.createElement('canvas'); h.width = h.height = 256; h.getContext('2d').drawImage(c, 0, 0, 256, 256); drop(c); c = h; } const t = new THREE.CanvasTexture(c); t.userData.size = c.width; t.onUpdate = () => drop(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const m = new THREE.MeshStandardMaterial({ map: tex(0, true), normalMap: tex(1, false), normalScale: new THREE.Vector2(1.7, 1.7), roughness: 1, vertexColors: true });
  return patch(m, 'mulch', (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `vec4 mA = texture2D(map, vMapUv), mB = texture2D(map, mat2(0.8, 0.6, -0.6, 0.8) * vMapUv * 0.63 + 0.37); float mK = smoothstep(0.35, 0.65, texture2D(map, vMapUv * 0.09).g * 3.0 + texture2D(map, vMapUv * 0.31).r * 1.5); vec3 mC = mix(mA.rgb, mB.rgb, mK * 0.6); float mL = dot(mC, vec3(0.35, 0.5, 0.15));
      float w1 = texture2D(map, vMapUv * 0.043 + 0.21).g * 9.0, w2 = texture2D(map, vMapUv * 0.17 + 0.63).g * 9.0, piece = texture2D(map, vMapUv * 1.0 + 0.0).b * 12.0; // slow fields out of the same tile
      vec3 bark = mC * vec3(0.98, 1.28, 1.42), grey = mL * vec3(2.05, 1.8, 1.5), damp = mC * vec3(0.52, 0.62, 0.66), tan = mL * vec3(2.9, 2.15, 1.35);
      mC = mix(bark, grey, smoothstep(0.30, 0.62, w1 * 0.6 + w2 * 0.4) * 0.5); mC = mix(mC, damp, smoothstep(0.42, 0.2, w2 * 0.65 + w1 * 0.35) * 0.7); mC = mix(mC, tan, smoothstep(0.42, 0.7, piece) * 0.45);
      diffuseColor.rgb *= mC;`)
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale; mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = 0.62 + 0.38 * texture2D(normalMap, vNormalMapUv).b;');
  });
}
// a planted bed anywhere (signature/paving.js, signature/arrival.js): bark heaped a little, rounded off to both sides. It is laid across the outline, whatever its shape, square to the longest side; one with something in its middle stays flat
function strip(o) {
  if (o.hl?.length) return null; const m = o.length, len = (i) => Math.hypot(o[(i + 1) % m][0] - o[i][0], o[(i + 1) % m][1] - o[i][1]); let k = 0; for (let i = 1; i < m; i++) if (len(i) > len(k)) k = i;
  const p = o[k], q = o[(k + 1) % m], L = len(k), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [u[1], -u[0]], R = o.map(([x, y]) => [(x - p[0]) * u[0] + (y - p[1]) * u[1], (x - p[0]) * n[0] + (y - p[1]) * n[1]]), s0 = Math.min(...R.map((r) => r[0])), s1 = Math.max(...R.map((r) => r[0]));
  const cut = (s) => { const t = Math.min(s1 - 0.01, Math.max(s0 + 0.01, s0 + s)), c = []; R.forEach((a, i) => { const b = R[(i + 1) % m]; if (a[0] > t !== b[0] > t) c.push(a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0])); }); c.sort((a, b) => a - b); let w = [0, 0]; for (let i = 0; i + 1 < c.length; i += 2) if (c[i + 1] - c[i] > w[1] - w[0]) w = [c[i], c[i + 1]]; return w; };
  return { wide: true, len: s1 - s0, a: [p[0] + u[0] * s0, p[1] + u[1] * s0], u, n, D: (s) => { const w = cut(s); return Math.max(0.05, w[1] - w[0]); }, O: (s) => cut(s)[0] };
}
// a low mound of mulch per run, its front sloping into the lawn; darker where plants stand and in the cut
function bedMeshes(beds, mat, scene, lite) {
  const tiles = new Map(), ROWS = lite ? [[0, 0.08], [0.55, 0.115], [1, 0.05]] : [[0, 0.08], [0.22, 0.1], [0.5, 0.115], [0.74, 0.105], [0.9, 0.078], [1, 0.048]], WIDE = [0, 0.05, 0.12, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.68, 0.76, 0.84, 0.92, 0.97, 1].map((k) => [k, k < 0.04 ? 0.08 : k > 0.99 ? 0.05 : k > 0.95 ? 0.13 : 0.2]), narrow = ROWS, out = [];
  for (const r of beds) { const ROWS = r.wide ? WIDE : narrow;
    const T = lite ? 90 : 45, k = Math.floor(r.a[0] / T) + ',' + Math.floor(r.a[1] / T); let t = tiles.get(k); if (!t) tiles.set(k, t = { o: [], p: [], c: [], i: [], far: [] });
    const n = Math.max(4, Math.ceil(r.len / (lite ? 1 : 0.4))), R = ROWS.length + 2, v0 = t.p.length / 3;
    for (let a = 0; a <= n; a++) { const s = r.len * (0.7 * (0.5 - 0.5 * Math.cos(Math.PI * a / n)) + 0.3 * a / n), D = r.D(s), O = r.O ? r.O(s) : 0, end = Math.min(1, Math.min(s, r.len - s) / 0.3);
      for (let b = 0; b < R; b++) {
        const skirt = b - ROWS.length, d = skirt < 0 ? 0.02 + (D - 0.02) * ROWS[b][0] : D + 0.012 + skirt * 0.03, x = r.a[0] + r.u[0] * s + r.n[0] * (O + d), y = r.a[1] + r.u[1] * s + r.n[1] * (O + d), wob = hash1((x * 40) | 0) * 0.012;
        t.o.push(skirt < 0 ? 0 : 0.05 + skirt * 0.13); t.p.push(x, TER.h(x, y) + (skirt < 0 ? 0.048 + (ROWS[b][1] - 0.048) * end + wob * (ROWS[b][0] < 1 ? 1 : 0) : skirt === 0 ? 0.03 : -0.12), -y);
        let ao = skirt >= 0 ? 0.4 : ROWS[b][0] >= 1 ? 0.74 : 0.62 + 0.38 * Math.min(1, d / 0.6); if (skirt < 0) for (const q of r.near || []) { const e = Math.hypot(q[0] - x, q[1] - y) / q[2]; if (e < 1.35) ao *= 0.42 + 0.58 * Math.max(0, (e - 0.35)); } t.c.push(ao * 1.2, ao * 1.2, ao * 1.2);
      } }
    for (let a = 0; a < n; a++) for (let b = 0; b + 1 < R; b++) { const i = v0 + a * R + b, j = i + R; t.i.push(i, i + 1, j, i + 1, j + 1, j); }
    if (!lite) { const S = r.wide ? [0, 3, 11, 13, 14, 15, 16] : [0, 2, 5, 6, 7]; for (let a = 0; a < n; a += 4) for (let b = 0; b + 1 < S.length; b++) { const i = v0 + a * R + S[b], u = v0 + a * R + S[b + 1], e = (Math.min(n, a + 4) - a) * R; t.far.push(i, u, i + e, u, u + e, i + e); } } // the same corners, a seventh of the triangles: from 55 m on (ranges.js)
  }
  for (const t of tiles.values()) {
    const g = new THREE.BufferGeometry(), N = t.p.length / 3, uv = new Float32Array(N * 2); for (let i = 0; i < N; i++) { uv[i * 2] = (t.p[i * 3] + t.o[i]) / 1.5; uv[i * 2 + 1] = (t.o[i] - t.p[i * 3 + 2]) / 1.5; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(t.c, 3)); g.setIndex(t.i); g.computeVertexNormals(); g.computeBoundingSphere();
    if (g.attributes.normal.getY(0) < 0) { const q = t.i; for (let i = 0; i < q.length; i += 3) { const s = q[i + 1]; q[i + 1] = q[i + 2]; q[i + 2] = s; } for (let i = 0, f = t.far; i < f.length; i += 3) { const s = f[i + 1]; f[i + 1] = f[i + 2]; f[i + 2] = s; } g.setIndex(q); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, mat); m.name = 'planting-mulch'; m.userData.thin = 0.15; if (t.far.length) m.userData.coarse = { index: t.far, from: 55 }; m.receiveShadow = true; scene.add(m); out.push(m);
  } return out;
}

// ---------------- Boston ivy ----------------
// Notre Dame Magazine (18 Oct 2019, "De-vine intervention") puts ivy on Fitzpatrick Hall facing Eck Hall of Law and on the Snite, and on "numerous"
// older buildings before the grounds crew began taking it down. So: patches on that one side of Fitzpatrick, the west, and by the doors of O'Shaughnessy, where its page shows them (planting/sites.js); no other hall has any: Alumni and Dillon stand bare on their pages (tour.nd.edu).
const IVY = { 'Fitzpatrick Hall of Engineering': 0.5 };
const fbm = (x, y) => { const f = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, h = (p, q) => hash1((i + p) * 7919 + (j + q) * 104729), s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (h(0, 0) * (1 - s) + h(1, 0) * s) * (1 - t) + (h(0, 1) * (1 - s) + h(1, 1) * s) * t; }; return f(x, y) * 0.6 + f(x * 2.1 + 9, y * 2.1) * 0.4; };
// Grown, not painted: runners climb from a few roots, wander, fork and turn away from openings, and carry a mat of leaves that thins towards their tips.
// put(type, s, y, scale, random, off, turn)
export function ivyOnWall(f, base, holes, seed, put, share = 1) {
  const rng = mulberry(seed), rs = mulberry(seed + 977), top = Math.min(f.h - 0.5, 9.5), taken = new Map(), key = (s, y) => Math.floor(s / 0.3) + ',' + Math.floor(y / 0.3);
  const gap = (s, y) => { let d = Math.min(s, f.L - s, top - y); for (const [a, b, c, e] of holes) { const x = Math.max(a - s, s - c), z = Math.max(b - y, y - e); d = Math.min(d, x > 0 && z > 0 ? Math.hypot(x, z) : Math.max(x, z)); } return d; }, off = (y) => 0.012 + (Math.abs(y - 0.99) < 0.45 ? 0.08 : 0) + rng() * 0.012;
  const grow = (s, y, ang, left, full, depth) => {
    let last = null; while (left > 0) {
      ang += (rng() - 0.5) * 0.75 - ang * 0.1; let best = null; for (const t of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const q = [s + Math.sin(ang + t) * 0.24, y + Math.cos(ang + t) * 0.24], g = gap(...q); if (g > 0.09 && q[1] > 0.2) { best = [q, ang + t, g]; break; } } // the straightest way that is clear of the windows
      if (!best) break; const [q, a, g] = best; put('stem', s, y, 1, rs(), 0.002, -a); [s, y] = q; ang = a; left -= 0.24; last = [s, y, ang];
      const k = key(s, y), c = taken.get(k) || 0, thick = Math.min(1, left / full * 2.2); if (!c) { const bare = y < 1.4 && rs() < 0.6 - 0.42 * y; /* old wood is bare low down */ const m = Math.min(0.42 + 0.72 * thick * (0.7 + 0.3 * rng()), (g + 0.1) / 0.4); if (m <= 0.34) put('runner', s - Math.sin(ang) * 0.15, y - Math.cos(ang) * 0.15, 0.55 + rng() * 0.2, rng(), off(y), -ang); else { taken.set(k, c + 1); const q = [s + (rng() - 0.5) * 0.12, y + (rng() - 0.5) * 0.12, m, rng(), off(y), (rng() - 0.5) * 1.1]; if (!bare) put('creeper', ...q); } }
      if (g > 0.3 && thick < 0.8 && rs() < 0.2) put('runner', s, y - 0.06, 0.45 + rs() * 0.4, rs(), off(y) + 0.02, Math.PI + (rs() - 0.5) * 1.2);
      if (g > 0.3 && rng() < 0.09) put('runner', s, y - 0.1, 0.5 + rng() * 0.45, rng(), off(y) + 0.02, Math.PI + (rng() - 0.5) * 0.7);              // tips hanging out of the mat
      if (depth < 3 && rng() < 0.34) grow(s, y, ang + (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.9), left * (0.35 + rng() * 0.4), full * 0.6, depth + 1);
    }
    if (last && gap(last[0] + Math.sin(ang) * 0.5, last[1] + Math.cos(ang) * 0.5) > 0.1) put('runner', last[0], last[1], 0.7 + rng() * 0.4, rng(), off(last[1]), -ang);
  };
  for (let s = 1 + rng() * 2; s < f.L - 0.8; s += 2.6 + rng() * 4.5) { if (rng() > share || gap(s, 0.5) < 0.12) continue; const h = top * (0.35 + rng() ** 1.4 * 0.7); put('stock', s, 0, 0.8 + rng() * 0.4, rng(), 0.01, 0); for (let i = 0, n = 2 + (rng() * 3 | 0); i < n; i++) grow(s + (rng() - 0.5) * 0.2, 0.28 + rng() * 0.25, (i - (n - 1) / 2) * 0.62, h * (0.55 + rng() * 0.55), h, 0); }
}

// ---------------- runtime ----------------
const FAR = { yew: [18, 50, 80, 240], bigyew: [18, 50, 85, 330], yewcone: [18, 50, 85, 330], yewbroad: [18, 50, 85, 330], hedge: [18, 50, 80, 240], tip: [18, 50, 80, 240], low: [14, 40, 66, 170], lowTip: [14, 40, 66, 170], cone: [18, 50, 85, 280], round: [18, 50, 80, 230], dome: [18, 50, 80, 230], viburnum: [18, 50, 80, 240], ball: [14, 40, 60, 170], euonymus: [18, 50, 80, 260], hydrangea: [18, 50, 170], grass: [16, 44, 190], lavender: [9, 30, 90], mum: [7, 24, 120], pansy: [9, 24, 60], aster: [7, 24, 110], sedum: [9, 26, 110], kale: [9, 24, 90], coral: [9, 24, 75], tuft: [10, 24], litter: [6, 28], hosta: [12, 34, 95], lily: [9, 28, 85], rose: [10, 30, 110], cover: [9, 26, 80], chips: [9, 0, 0], creeper: [14, 45, 330], runner: [16, 45, 130], stem: [12, 40, 0], stock: [18, 60, 0] };
// the clipped evergreens have one density more, for whoever stands before them: every shoot by itself. Not on phones
const GAIN = { bigyew: 1.06, yewcone: 1.06, yewbroad: 1.06, dome: 1.2, ball: 1.2, low: 1.2, round: 1.06, yew: 1.08, hedge: 1.08, tip: 1.08 }; // far pictures against the plants they stand for, measured
const REACH = { yew: 5.5, bigyew: 5.5, yewcone: 5.5, yewbroad: 5.5, hedge: 6.5, tip: 6.5, round: 6, low: 7, lowTip: 7, ball: 7, dome: 6.5, viburnum: 4.5 };
const onSeg = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t); };
const VARY = { ball: 2, dome: 2, low: 2, hedge: 2, round: 2, yew: 2, mum: 3, pansy: 3, aster: 3, sedum: 2, kale: 2, coral: 2, rose: 2, lily: 2 }, LOOSE = new Set(['pansy', 'mum', 'kale', 'aster', 'coral', 'cover']), kin = (n) => n.split('~')[0]; // how many different plants there are of a kind: 'mum', 'mum~1', 'mum~2'
const LOW = new Set(['aster', 'sedum', 'kale', 'coral', 'cover']), UNEVEN = new Set(['ball', 'round', 'dome', 'viburnum', 'euonymus', 'hydrangea']);
const CAP = { ultra: 1, high: 0.8, low: 0.6 }, TINTS = { yew: ['#ffffff', '#e8f0d8', '#dfe8e0'], bigyew: ['#ffffff', '#e8f0d8', '#dfe8e0'], yewcone: ['#ffffff', '#e8f0d8', '#dfe8e0'], yewbroad: ['#ffffff', '#e8f0d8', '#dfe8e0'], ball: ['#ffffff', '#f2f0d0', '#e4ead8'], round: ['#ffffff', '#e8f0d8', '#dfe8e0'], dome: ['#ffffff', '#f2f0d0', '#e4ead8'], viburnum: ['#ffffff', '#f6e2d2', '#e6ecd6'], euonymus: ['#c8c0c0', '#b4a4a4', '#d0b8a8'], creeper: ['#d8f4f0', '#c4dcd8', '#a8e4c0', '#ccd4b8'] };
// 1-3, 8 and 15: mums, gold, white, bronze, maroon and red; 4, 6: asters, violet and rose; 7: stonecrop gone rust; 16: barberry leaves; 11: a white cabbage heart; 9, 10, 12: coral bells, wine, caramel and lime (leaf colours, times the leaf)
const HOLLY = new THREE.Color('#d6f0b8'), RGB = (...v) => new THREE.Color().setRGB(...v), MUMC = [null, '#f0b41c', '#f7f3e4', '#8a4a22', '#7461b4', HOLLY, '#b8487c', '#74443c', '#6e1424', RGB(2.3, 0.62, 1.5), RGB(6.2, 2.6, 2.6), RGB(1, 1, 0.8), RGB(4.6, 4.4, 1.9), RGB(0.68, 0.95, 0.85), RGB(1.05, 0.98, 0.95), '#86222a', RGB(1.3, 0.3, 0.62)].map((h) => (typeof h === 'string' ? new THREE.Color(h) : h));

// where everything grows, worked out once: the street furniture (built before the planting) keeps out of it
export function bedPlan(ctx) {
  return (ctx.bedPlan ||= (async () => {
    const { data, stage } = ctx, inQuad = !stage || new URLSearchParams(location.search).has('quad'), [quad, halls, sheets] = await Promise.all(['quad.json', 'halls.json', 'beds.json'].map((f) => (inQuad ? fetch(DIR + f).then((r) => r.json()) : [])));
    const maps = ctx.world?.maps; if (!stage || quad.length) for (let i = quad.length; i--;) { const p = quad[i], [d, e] = axisMove(p[1], p[2]); p[1] += d; p[2] -= e; p.moved = !!d; if (data.buildings.some((b) => b.mid && Math.abs(b.c[0] - p[1]) < 60 && (b.way || []).some((o) => inPoly([p[1], p[2]], o)))) quad.splice(i, 1); } if (quad.length) statueBed(quad); // none on the porches of src/signature/midquad.js
    for (let i = quad.length; i--;) if (quad[i][0] === 'pansy' && Math.hypot(quad[i][1] + 25, quad[i][2] + 42.3) < 3.7) quad.splice(i, 1); // the baked row ran across the door of the Basilica's east porch
    return { quad, halls, sheets, plan: ((p) => { p.plants.push(...(data.plants || [])); return quad.length ? mainPlants(quad, p) : p; })(yards(lyonsBeds(planBeds(data, { halls, quad, paved: maps && ((x, y) => maps.at(x, y)[0]) }), data), data)) }; // data.plants: single plants set by hand (src/signature/outdoors.js)
  })());
}
export async function build(ctx) {
  const { scene, T, data, quality, renderer, camera, stage } = ctx, lite = !!ctx.lite, dir = DIR + (small(lite) ? '512/' : '');
  const [atlas, mul, { quad, sheets, plan }] = await Promise.all([loadAtlas(dir + 'plants.webp', lite), image(dir + 'mulch.webp'), bedPlan(ctx)]), maps = ctx.world?.maps; U.sun.value.copy(ctx.sunDir);
  const site = stage && !quad.length ? sample(plan) : null, items = {}, qk = CAP[quality] * (lite ? 0.6 : 1), rng = mulberry(77), cc = new THREE.Color();
  if (stage) ctx.beds = { rings: [...plan.beds.map((b) => b.o), ...(data.mulch || [])] }; else ctx.beds = { sheets, shift: bedShift, rings: [...plan.beds.map((b) => b.o), ...FRONT_BEDS, ...(data.mulch || [])], spots: quad.map(([, x, y, , k]) => [x, y, 0.5 * k]) }; // for the crowd, which keeps out of them (crowd/planted.js)
  // the beds this module replaces (src/ambient.js buildUndergrowth) are taken out if they are there
  if (!stage) { const old = []; scene.traverse((o) => { const m = o.material; if (!m || Array.isArray(m) || o.userData.lakeshore) return; const key = m.userData.key || ''; if ((o.isInstancedMesh && (/\|leafS/.test(key) || /shrub/.test(key))) || (o.isMesh && !o.isInstancedMesh && m.color && m.color.getHex() === 0x6b5140)) old.push(o); }); for (const o of old) { o.removeFromParent(); } data.beds = plan.beds.map((b) => b.o); }

  // grass at the lip of a bed: leans over it, n = way out to the lawn
  const tuft = (x, y, n, list = items.tuft || (items.tuft = [])) => { const k = 0.8 + rng() * 0.75, g = 0.85 + 0.3 * rng(), a = Math.atan2(-n[0], n[1]) + (rng() - 0.5) * 0.7, c = Math.cos(a), s = Math.sin(a); list.push({ x, h: TER.h(x, y) + 0.004, y, m9: [c, 0, -s, 0, 1, 0, s, 0, c], sc: [1.1, k, 1], col: [g, g, g] }); };
  const add = (type, x, h, y, m9, sc, col) => { (items[type] || (items[type] = [])).push({ x, h, y, m9, sc, col }); };
  const yaw = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; };         // columns of a turn about y
  const NEAR = { yew: 0.7, bigyew: 1.1, yewcone: 1.0, yewbroad: 1.3, round: 0.6, dome: 0.6, viburnum: 0.6, lavender: 0.25, hedge: 0.75, low: 0.5, tip: 0.42, lowTip: 0.3, cone: 0.5, ball: 0.42, euonymus: 0.75, hydrangea: 0.6, grass: 0.35, mum: 0.28, hosta: 0.28, lily: 0.25, rose: 0.42, cover: 0.42, pansy: 0.25, aster: 0.28, sedum: 0.25, kale: 0.2, coral: 0.22 }, byBed = new Map();
  { const grid = new Map(); for (const b of plan.beds) { b.near = []; for (let s = 0; s <= b.len; s += 2) { const x = b.a[0] + b.u[0] * s + b.n[0], y = b.a[1] + b.u[1] * s + b.n[1], k = Math.floor(x / 3) + ',' + Math.floor(y / 3); (grid.get(k) || grid.set(k, new Set()).get(k)).add(b); } }
    for (const p of plan.plants) { const [t, x, y, turn, k, long, tint, r] = p;
      const pal = TINTS[t]; if (tint > 0) cc.copy(MUMC[tint]); else if (pal) cc.set(pal[(r * pal.length) | 0]); else cc.set('#ffffff'); const v = 0.9 + 0.2 * ((r * 53) % 1); cc.multiplyScalar(v);
      add(t, x, TER.h(x, y) + 0.07, y, yaw(turn), [k * long, p.tall ? k * p.tall : k * (UNEVEN.has(t) ? 0.8 + 0.34 * ((r * 97) % 1) : 0.94 + 0.1 * ((r * 97) % 1)), k * (p.deep || 1)], [cc.r, cc.g, cc.b]);
      if (p.lean) { const m = items[t].at(-1).m9; m[3] = p.lean[0]; m[5] = p.lean[1]; } // a shrub that hangs to one side
      const seen = new Set(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of grid.get(Math.floor(x / 3 + i) + ',' + Math.floor(y / 3 + j)) || []) if (!seen.has(b)) { seen.add(b); b.near.push([x, y, NEAR[t] * k]); }
    }
    // the God Quad: its beds are part of the baked ground
    // the walks moved the beds beside the middle walk a little, and laid concrete where some shrubs stood
    { const at = maps, keep = quad.filter((p) => { const d = p.moved; if (p[1] > 13 && p[1] < 29 && p[2] > -57.5 && p[2] < -53.9) return false; return !at || at.at(p[1], p[2])[0] > (LOW.has(p[0]) ? 0.12 : d ? -0.12 : p[0] === 'ball' ? -9 : -0.3); }); quad.length = 0; quad.push(...keep); }
    for (let [t, x, y, turn, k, tall, tint] of quad) { if (t === 'coral' && tint === 12) { t = 'mum'; tint = 1; }      // the yellow leaves looked like raked maple: gold chrysanthemums there
      const r = hash1((x * 100 | 0) * 31 + (y * 100 | 0)), pal = TINTS[t]; if (LOOSE.has(t)) { if ((r * 71) % 1 < 0.06) continue; x += ((r * 19) % 1 - 0.5) * 0.11; y += ((r * 37) % 1 - 0.5) * 0.11; turn += ((r * 43) % 1 - 0.5) * 0.6; k *= 0.84 + 0.3 * ((r * 61) % 1); } /* set by hand, and some have died */ if (tint) cc.copy(MUMC[tint]); else cc.set(pal ? pal[(r * pal.length) | 0] : '#ffffff'); cc.multiplyScalar(0.9 + 0.2 * ((r * 53) % 1)); const q = lite ? Math.hypot(x - RING[0], y - RING[1]) / RING[2] : 1; /* phones keep the model's own soil, 0.4 m up inside the wall */ add(t, x, TER.h(x, y) + 0.02 + (q < 1 ? 0.45 - 0.06 * q * q : 0), y, yaw(turn), [k, tall, k], [cc.r, cc.g, cc.b]); }
    // the library's six raised beds (src/libext.js): a low hedge round each, standing in the soil
    if (!stage) { let lib = null; scene.traverse((o) => { if (o.userData.lowHedges) lib = o; }); if (lib) { lib.updateMatrixWorld(true); const p = new THREE.Vector3(), q = new THREE.Vector3();
      for (const [x0, x1, z0, z1] of lib.userData.lowHedges) { const wide = x1 - x0 > z1 - z0, L = wide ? x1 - x0 : z1 - z0, m = Math.max(1, Math.round(L / 1.42)); for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; p.set(wide ? x0 + L * t : (x0 + x1) / 2, 0.45, wide ? (z0 + z1) / 2 : z0 + L * t).applyMatrix4(lib.matrixWorld); q.set(wide ? 1 : 0, 0, wide ? 0 : 1).transformDirection(lib.matrixWorld);
        const v = 0.93 + 0.14 * rng(); add('low', p.x, p.y, -p.z, yaw(Math.atan2(-q.z, q.x) + (i % 2) * Math.PI), [L / m / 1.42, 0.98 + 0.04 * rng(), 1], [v, v, v]); } } } }
    if (!lite && quality !== 'low') for (const b of plan.beds) for (let s = 0.75; s < b.len - 0.6; s += 1) for (let d = 0.56; d < Math.min(b.D(s - 0.5), b.D(s + 0.5)) - 0.45; d += 0.9) { const x = b.a[0] + b.u[0] * s + b.n[0] * d, y = b.a[1] + b.u[1] * s + b.n[1] * d; add('chips', x, TER.h(x, y) + 0.098, y, yaw(Math.atan2(b.u[1], b.u[0]) + ((rng() * 4) | 0) * Math.PI / 2), [1, 1, 1], [1, 1, 1]); if (rng() < 0.55) add('litter', x, TER.h(x, y) + 0.09, y, yaw(rng() * 6.28), [1, 1, 1], [1, 1, 1]); }
    if (!lite && quality !== 'low') for (const b of plan.beds) if (!b.paved) for (let s = 0.2; s < b.len - 0.1; s += 0.24 + 0.14 * rng()) { const d = b.D(s) + 0.02 + 0.07 * rng(), x = b.a[0] + b.u[0] * s + b.n[0] * d, y = b.a[1] + b.u[1] * s + b.n[1] * d; tuft(x, y, b.n); } }

  // climbers
  let ivy = 0; { const cells = ctx.world?.windows || [], put = (f, base, seed) => (type, S, Y, k, r, off, a) => { const x = f.a[0] + f.u[0] * S + f.n[0] * off, y = f.a[1] + f.u[1] * S + f.n[1] * off, c = Math.cos(a), s = Math.sin(a), u = [f.u[0], 0, -f.u[1]], n = [f.n[0], 0, -f.n[1]]; const ripe = fbm(S * 0.45 + seed, Y * 0.45 + 3) + Y * 0.02; cc.set(TINTS.creeper[(r * 311 | 0) % 4]).multiplyScalar((0.72 + 0.45 * fbm(S * 0.8 + seed, Y * 0.8)) * (0.85 + 0.3 * ((r * 17) % 1))); cc.r *= 0.66 + 0.6 * ripe; cc.g *= 1.25 - 0.5 * ripe; // turning in patches, the top first
      
      add(type, x, base + Y, y, [u[0] * c, s, u[2] * c, -u[0] * s, c, -u[2] * s, n[0], n[1], n[2]], [k, k, k], [cc.r, cc.g, cc.b]); ivy++; };
    const openings = (f, base, near) => { const holes = []; // the windows in a wall, along it and up
      for (const c of near) { const off = (c.x - f.a[0]) * f.n[0] + (-c.z - f.a[1]) * f.n[1], s0 = (c.x - f.a[0]) * f.u[0] + (-c.z - f.a[1]) * f.u[1], w = c.sx * CELL[c.k][0], h = c.sy * CELL[c.k][1]; if (Math.abs(off) > 0.4 || s0 < -w || s0 > f.L || Math.abs(c.dx * f.u[0] - c.dz * f.u[1]) < 0.95) continue; const [ox0, oy0, ox1, oy1, oa] = openRect(c.k); holes.push([s0 + ox0 * w, c.y - base + oy0 * h, s0 + ox1 * w, c.y - base + (oy1 + oa) * h]); }
      return holes; };
    if (!stage) for (const b of data.buildings) { const share = IVY[b.n]; if (!share || b.part) continue; const base = b.g - 223, near = cells.filter((c) => Math.hypot(c.cx - b.c[0], -c.cz - b.c[1]) < 90);
      facades(b).forEach((f, i) => {
        if (f.n[0] > -0.7 || f.L < 5 || hash1((b.id | 0) + i * 31) > share) return; const holes = openings(f, base, near);
        if (!holes.length) return;                                                                          // windows unknown: leave the wall alone
        for (const d of data.doors || []) { const o = Math.abs((d[0] - f.a[0]) * f.n[0] + (d[1] - f.a[1]) * f.n[1]), s = (d[0] - f.a[0]) * f.u[0] + (d[1] - f.a[1]) * f.u[1]; if (o < 2 && s > -3 && s < f.L + 3) holes.push([s - 2, -1, s + 2, 4]); }
        ivyOnWall(f, base, holes, (b.id | 0) + i, put(f, base, i));
      }); }
    for (const f of data.ivy || []) { const L = Math.hypot(f.c[0] - f.a[0], f.c[1] - f.a[1]), u = [(f.c[0] - f.a[0]) / L, (f.c[1] - f.a[1]) / L], w = { ...f, L, u, n: [u[1], -u[0]] }, holes = openings(w, f.base, cells.filter((c) => Math.hypot(c.cx - f.a[0], -c.cz - f.a[1]) < 12)); for (let i = 0; i < f.turns; i++) ivyOnWall(w, f.base, holes, f.seed + i, put(w, f.base, f.seed)); } // set by hand: planting/sites.js
    if (site) ivyOnWall(site.f, site.base, [[2.6, 1.2, 4.6, 3.2], [7.2, 1.2, 9.2, 3.2]], 21, put(site.f, site.base, 0)); }

  // ---------------- draw lists ----------------
  const CELLS = 24, near2 = lite ? 0.55 : quality === 'ultra' ? 1 : quality === 'high' ? 0.85 : 0.6, types = [], group = new THREE.Group(); group.name = 'planting'; scene.add(group);
  // room: made empty, for what is only known later (the quad's beds). Its materials have to be there before the campus sets up its light and patches on every
  // material (finalize in materials.js); one made afterwards would be drawn bare, without its colours. Returns the function that fills it.
  const addType = (name, list, room = 0) => {
    const of = kin(name), far = FAR[of].map((v) => v * near2), sort = (list) => {
      const grid = new Map(), n = list.length, M = new Float32Array(n * 16), C = new Float32Array(n * 3);
      list.forEach((q, i) => { const [a, b, c] = q.sc, m = q.m9; M.set([m[0] * a, m[1] * a, m[2] * a, 0, m[3] * b, m[4] * b, m[5] * b, 0, m[6] * c, m[7] * c, m[8] * c, 0, q.x, q.h, -q.y, 1], i * 16); C.set(q.col, i * 3); const k = Math.floor(q.x / CELLS) * 4096 + Math.floor(-q.y / CELLS); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); });
      const cells = [...grid.entries()].map(([k, l]) => { let x = 0, z = 0; for (const i of l) { x += M[i * 16 + 12]; z += M[i * 16 + 14]; } x /= l.length; z /= l.length; let r = 0; for (const i of l) r = Math.max(r, Math.hypot(M[i * 16 + 12] - x, M[i * 16 + 14] - z)); return { x, z, r: r + 1.5, l: Int32Array.from(l) }; });
      return { M, C, cells, n };
    };
    const fade = (d) => Math.min(d * 0.14, 14), shapes = {}, shape = (l) => (shapes[l] ||= MAKERS[of](l, +name.split('~')[1] || 0)), picture = far.length > 3 ? bakeFar(renderer, atlas, shape(1), CUT, lite) : null, own = sort(list);
    // never more of them within b metres of an eye than this: no room is kept for others
    const most = (b) => { let m = 0; for (const c of own.cells) { let n = 0; for (const e of own.cells) if (Math.hypot(c.x - e.x, c.z - e.z) - c.r - e.r < b + 1.6) n += e.l.length; m = Math.max(m, n); } return Math.max(1, m); };
    const reach = lite || quality !== 'ultra' ? 0 : REACH[of] || 0, lods = (reach ? [reach, ...far] : far).map((b, i) => {
      const l = reach ? i - 1 : i, a = l > (lite ? 1 : 0) ? far[l - 1] : l === 0 ? reach : 0; if (b <= a || (lite && !l)) return null; /* phones begin with the middle density */ const g = l > 2 ? picture.card : shape(l); if (!g) return null;
      const range = new THREE.Vector4(a, b, a ? fade(a) : 1, fade(b)), mat = l > 2 ? { m: farMaterial(picture, range, U.sun, GAIN[of] || 1) } : plantMaterial(atlas, range, REACH[of] && of !== 'viburnum' ? 0.8 : 0), cap = Math.min(room || most(b), l < 0 ? 40 : [600, 1800, 3000, 7000][l]), im = new THREE.InstancedMesh(g, mat.m, cap);
      im.name = `planting-${name}-${l < 0 ? 'reach' : l}`; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); if (mat.d) im.customDepthMaterial = mat.d; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = name !== 'chips' && name !== 'tuft' && name !== 'litter' && name !== 'runner' && name !== 'stem' && !(name === 'creeper' && l) && l < 3 && (l < (lite ? 2 : 1) || (l === 1 && of !== 'pansy' && name !== 'cover') || (l === 2 && !lite && quality === 'ultra' && (far.length > 3 || name === 'grass'))); im.count = 0; group.add(im); if (stage) installMaterial(mat.m, null);
      return { im, a: Math.max(0, a - (a ? fade(a) : 0) - 1.6), b: b + 1.6, cap, n: 0, tris: g.userData.tris };
    });
    const t = { name, ...own, lods, far: Math.max(...far) }; types.push(t); return (l) => Object.assign(t, sort(l));
  };
  // the ground darkens under a shrub, more than the shadow map can tell
  { const FOOT = { yew: [0.8, 0.7], hedge: [0.86, 0.56], tip: [0.5, 0.5], low: [0.86, 0.4], lowTip: [0.36, 0.36], round: [0.7, 0.7], dome: [0.68, 0.68], ball: [0.44, 0.44], viburnum: [0.7, 0.7], cone: [0.58, 0.58] }, L = Object.keys(FOOT).flatMap((k) => (items[k] || []).map((q) => [q, FOOT[k]]));
    if (L.length && quality !== 'low') { const N = 32, d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const r = Math.hypot((i % N + 0.5) / N * 2 - 1, (Math.floor(i / N) + 0.5) / N * 2 - 1), a = Math.max(0, Math.min(1, (1 - r) / 0.5)); d[i * 4 + 3] = 150 * a * a * (3 - 2 * a); }
      const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const g = new THREE.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2), im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: t, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), L.length), m = new THREE.Matrix4();
      L.forEach(([q, [a, c]], i) => { const e = q.m9; a *= q.sc[0]; c *= q.sc[2]; im.setMatrixAt(i, m.set(e[0] * a, 0, e[6] * c, q.x, 0, 1, 0, q.h + 0.06, e[2] * a, 0, e[8] * c, -q.y, 0, 0, 0, 1)); }); im.name = 'planting-foot'; im.userData.tiled = true; /* two triangles each: one draw is cheaper than twenty tiles of them */ im.computeBoundingSphere(); group.add(im); } }
  // no two alike side by side: each kind has two or three different plants (phones: one)
  if (!lite) for (const t in VARY) { const L = items[t], n = VARY[t]; if (!L || quality === 'low') continue; items[t] = []; for (const q of L) { const v = (hash1(((q.x * 50) | 0) * 7 + ((q.y * 50) | 0) * 13) * n) | 0; (items[v ? t + '~' + v : t] ||= []).push(q); } if (!items[t].length) delete items[t]; }
  for (const [name, list] of Object.entries(items)) addType(name, list);
  const late = lite || quality === 'low' ? null : { tuft: addType('tuft', [], 4000), litter: addType('litter', [], 1500) };
  const mulch = mulchMaterial(mul, Math.min(8, renderer.capabilities.getMaxAnisotropy()), lite), bedsM = [...bedMeshes(plan.beds, mulch, scene, lite), ...bedMeshes((data.mulch || []).filter((o) => !o.gravel).map(strip).filter(Boolean), mulch, scene, lite)]; if (stage) installMaterial(mulch, null);
  if (!stage) for (const o of plan.solid) ctx.colliders.push({ o });
  if (maps?.bed) for (const b of plan.beds) if (b.o) maps.bed(b.o);                    // no lawn growing through the bark
  // the wide ones stop people, except where they crowd a line of the survey that the crowd walks along
  const WIDE = { round: 0.55, dome: 0.52, viburnum: 0.5, cone: 0.42 }; if (!stage) for (const [t, x, y, , k] of quad) if (WIDE[t]) { const r = WIDE[t] * k; if (data.roads.some((w) => w.p.some((q, i) => i && Math.hypot(q[0] - x, q[1] - y) < 150 && onSeg(x, y, w.p[i - 1], q) < w.w / 2 + r + 0.1))) continue; ctx.colliders.push({ o: Array.from({ length: 6 }, (_, i) => [x + r * Math.cos(i * 1.0472), y + r * Math.sin(i * 1.0472)]) }); }

  const tips = lite || quality !== 'ultra' ? null : yewTips(Object.fromEntries(Object.keys(items).filter((k) => ['yew', 'bigyew', 'yewcone', 'yewbroad', 'round', 'hedge', 'tip'].includes(kin(k))).map((k) => [k, MAKERS[kin(k)](0, +k.split('~')[1] || 0)])), scene, needleLight()); if (stage && tips) scene.traverse((o) => { if (o.name === 'needles yew') installMaterial(o.material, null); });
  const last = new THREE.Vector3(1e9, 0, 0), look = new THREE.Vector3(), lastLook = new THREE.Vector3();
  function fill(cam) {
    const f = Math.hypot(look.x, look.z) || 1, lx = look.x / f, lz = look.z / f, all = Math.abs(look.y) > 0.7, tan = Math.tan(Math.min(1.35, Math.atan(Math.tan(camera.fov * 0.00873) * Math.hypot(camera.aspect, 1)) + 0.2));
    for (const t of types) {
      for (const L of t.lods) if (L) L.n = 0;
      for (const c of t.cells) {
        const cx = c.x - cam.x, cz = c.z - cam.z, cd = Math.hypot(cx, cz); if (cd - c.r > t.far + 2) continue;
        if (!all && cd > c.r + 20) { const a = cx * lx + cz * lz, s = Math.abs(cx * lz - cz * lx); if (a < -c.r || s > Math.max(0, a) * tan + c.r * 2 + 8) continue; }      // behind the camera (its shadows can still reach in from 20 m)
        for (const i of c.l) { const o = i * 16, dx = t.M[o + 12] - cam.x, dy = t.M[o + 13] - cam.y, dz = t.M[o + 14] - cam.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          for (const L of t.lods) if (L && d >= L.a && d < L.b && L.n < L.cap) { const A = L.im.instanceMatrix.array, B = L.im.instanceColor.array, k = L.n++; for (let e = 0; e < 16; e++) A[k * 16 + e] = t.M[o + e]; B[k * 3] = t.C[i * 3]; B[k * 3 + 1] = t.C[i * 3 + 1]; B[k * 3 + 2] = t.C[i * 3 + 2]; } }
      }
      for (const L of t.lods) if (L) { const im = L.im; im.count = L.n; im.visible = L.n > 0; if (!L.n) continue; for (const [a, w] of [[im.instanceMatrix, 16], [im.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, L.n * w); a.needsUpdate = true; } }
    }
  }
  const stats = { beds: plan.beds.length, metres: Math.round(plan.beds.reduce((s, b) => s + b.len, 0)), plants: plan.plants.length, ivy, types: Object.fromEntries(types.map((t) => [t.name, t.n])), drawn: () => types.flatMap((t) => t.lods.map((L, l) => L && L.n ? [t.name + l, L.n, Math.round(L.n * L.tris)] : null).filter(Boolean)) };
  ctx.planting = stats;
  const RAD = { dome: 0.62, round: 0.65, viburnum: 0.7, ball: 0.42, mum: 0.3, lavender: 0.3, hosta: 0.4 }, stands = quad.filter((p) => RAD[p[0]]).map((p) => [p[1], p[2], RAD[p[0]] * p[4]]); let wait = 0, job = null, then = 0;
  // the mound takes a few ms a frame; where frames are long anyway (behind a loading screen, a still on a slow machine) it takes a share of the frame instead
  const beds = () => {
    const now = performance.now(), gap = then ? now - then : 0, until = now + Math.max(4, Math.min(gap * 0.5, 4000)); then = now;
    if (!job) { const g = lite ? null : bedsOf(scene.getObjectByName('godquad')); if (!g || !settled(g) || (++wait < 4 && gap < 250)) return; g.userData.mounded = true; wait = 0; job = moundBeds(g, mulch, stands, maps); }
    while (job && performance.now() < until) { const r = job.next(); if (!r.done) continue; job = null; const v = r.value; if (!v) break; stats.quadbeds = { tris: v.tris, ms: v.ms };
      if (late && !stats.lip) { const T = [], L = []; for (const [x, y, nx, ny] of v.lip) tuft(x, y, [nx, ny], T); for (const [x, y, h] of v.litter) { const q = rng() * 6.28, c = Math.cos(q), s = Math.sin(q); L.push({ x, h, y, m9: [c, 0, -s, 0, 1, 0, s, 0, c], sc: [1, 1, 1], col: [1, 1, 1] }); } stats.lip = T.length; late.tuft(T); late.litter(L); last.set(1e9, 0, 0); } }
  };
  return { stats, update(dt, cam) { beds();
    U.eye.value.copy(cam); camera.getWorldDirection(look); const high = cam.y - TER.h(cam.x, -cam.z) > 260; group.visible = !high; if (high) return;
    if (last.distanceToSquared(cam) > 1.2 || lastLook.distanceToSquared(look) > 0.012) { last.copy(cam); lastLook.copy(look); fill(cam); tips?.(cam, types); }
  } };

  // the stage: an 8 m bed and its wall, on open lawn
  function sample(plan) {
    plan.beds.length = plan.plants.length = plan.solid.length = 0; const A = [-60, -318], th = -0.2, u = [Math.cos(th), Math.sin(th)], n = [u[1], -u[0]], W = 11.5, H = 7, base = TER.h(...A), P = (s, d) => [A[0] + u[0] * s + n[0] * d, A[1] + u[1] * s + n[1] * d];
    const wall = new THREE.Mesh(new THREE.BoxGeometry(W * (data ? 1 : 1), H + 2, 0.5), new THREE.MeshStandardMaterial(T.scan?.set ? T.scan.set('yellow_brick', 1, { color: 0xd8cdb4 }) : { color: 0x9a8a68 })); for (const k of ['map', 'normalMap', 'roughnessMap']) if (wall.material[k]) wall.material[k].repeat.set(W / 1.6, (H + 2) / 1.6); const c = P(W / 2, -0.25); wall.position.set(c[0], base + H / 2 - 1, -c[1]); wall.rotation.y = th; wall.castShadow = wall.receiveShadow = true; scene.add(wall);
    for (const s of [3.6, 8.2]) { const w = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.1), new THREE.MeshStandardMaterial({ color: 0x11151a, roughness: 0.08 })), q = P(s, -0.02); w.position.set(q[0], base + 2.2, -q[1]); w.rotation.y = th; scene.add(w); }
    const schemes = new URLSearchParams(location.search).get('scheme')?.split(',') || ['mixed'], r = mulberry(5);
    schemes.forEach((sch, k) => { const a = P(1.6, k * 6), len = 8, D = (s) => { const e = Math.min(1, Math.min(s, len - s) / 1.1); return (2.1 + 0.13 * Math.sin(s * 0.62 + 2)) * (0.3 + 0.7 * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2))); }, run = { a, u, n, len, D }; plan.beds.push(run);
      const row = { shrubs: ['round', 'dome', 'viburnum', 'yew', 'ball'], rows: ['low', 'cone', 'euonymus', 'hydrangea', 'lavender'] }[sch], stand = { hedges: [['hedge', 0, 1.42, 4], ['tip', 5.1, 1, 1]], box: [['ball', 0, 0.98, 4], ['low', 4.1, 1.42, 2]], flowers: [['mum', 0, 0.56, 3, 1], ['mum', 1.75, 0.56, 2, 3], ['aster', 2.95, 0.55, 3, 4], ['sedum', 4.6, 0.5, 3, 7], ['rose', 6.1, 0.75, 2]], small: [['pansy', 0, 0.62, 4], ['kale', 2.6, 0.42, 4, 11], ['coral', 4.35, 0.4, 4, 9], ['lily', 6, 0.6, 2]] }[sch]; // one of each, side by side; a few of each
      if (stand) { for (const [t, s0, step, m, tint = -1] of stand) for (let i = 0; i < m; i++) { const s = 0.6 + s0 + i * step; plan.plants.push([t, ...[0, 1].map((q) => a[q] + u[q] * s + n[q] * 1.0), th + (/hedge|low/.test(t) ? (i % 2) * Math.PI : t === 'pansy' ? 0 : i * 2.1 + s0), 0.9 + 0.2 * hash1(i + s0 * 7), 1, tint, hash1(i * 3 + s0)]); } return; }
      if (row) { row.forEach((t, i) => plan.plants.push([t, ...[0, 1].map((q) => a[q] + u[q] * (0.9 + i * 1.6) + n[q] * 1.0), th + 0.4 * i, 1, 1, -1, 0.1])); return; }
      plantRun(run, sch, r, (t, s, d, kk, o = {}) => plan.plants.push([t, a[0] + u[0] * s + n[0] * d, a[1] + u[1] * s + n[1] * d, th + (o.turn ?? (t === 'hedge' || t === 'pansy' || t === 'cover' ? 0 : r() * 6.283)), kk, o.long || 1, o.tint ?? -1, r()]), [false, true]); });
    return { f: { a: A, u, n, L: W, h: H }, base };
  }
}
