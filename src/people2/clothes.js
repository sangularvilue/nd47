// Shading of the mixed wardrobe (people2/wardrobe.js). Every garment brings its own tile of fold normals and construction distances;
// colours, cloth and pattern come from the person's row of the palette. Slots: 1 trousers 2 top 3 outer 4 shoes 5 hat 6 scarf 7 skirt or bag;
// texel n = colour + cloth, texel n + 8 = second colour + pattern (+ a number / 128)
export const STYLES = ['jeans', 'slim', 'leggings', 'skirt', 'tee', 'flannel', 'sweater', 'qzip', 'hoodie', 'bomber', 'fleece', 'puffer', 'coat', 'overshirt', 'jersey', 'vest', 'scarf', 'pack', 'knit', 'cap', 'pom', 'clear'];
export const PATTERN = { plain: 0, plaid: 1, stripes: 2, heather: 3, herringbone: 4, number: 5, word: 6, sleeves: 7, yoke: 8, breton: 9, houndstooth: 10 };
const id = (n) => STYLES.indexOf(n) + '.0';
const is = (...n) => '(' + n.map((k) => `abs(st - ${id(k)}) < 0.5`).join(' || ') + ')';
export const WARD = {
  vert: '\n  attribute vec4 aL; varying vec4 vG;',
  main: 'vG = vec4(aL.x, aL.y / 255.0, aL.z / 255.0, aL.w);',
  frag: `
  uniform sampler2D tShoe; uniform highp sampler2DArray tDetA; uniform float uSide[24]; varying vec4 vG;
  vec4 wT(float i) { return texelFetch(tPal, ivec2(int(i + 0.5), int(vRow)), 0); }
  float wEdge(float d) { float w = max(fwidth(d), 1e-5); return clamp(d / w + 0.5, 0.0, 1.0); }
  float wBand(float s, float a, float b) { float w = max(fwidth(s), 1e-4); return clamp((s - a) / w + 0.5, 0.0, 1.0) * clamp((b - s) / w + 0.5, 0.0, 1.0); }
  float wPrint(vec2 uv) { return textureLod(tFab, vec3(uv, 10.0), 0.0).g; }
  float wDigits(vec2 q, float n) { float two = n > 9.5 ? 1.0 : 0.0, x = q.x / 0.66 + 0.5 * (1.0 + two); if (x < 0.0 || x > 1.0 + two || abs(q.y) > 0.5) return 0.0; float d = two > 0.5 && x < 1.0 ? floor(n / 10.0) : mod(n, 10.0), cx = mod(d, 5.0), cy = floor(d / 5.0); vec2 c = vec2(fract(x), 0.5 - q.y); return wPrint((vec2(cx * 102.0, cy * 160.0) + vec2(c.x * 100.0 + 1.0, c.y * 158.0 + 1.0)) / 512.0); }
  float wStripe(float x, float a, float b) { float w = fwidth(x) + 1e-4, s = fract(x), k = smoothstep(a - w, a + w, s) * (1.0 - smoothstep(b - w, b + w, s)); return mix(k, b - a, smoothstep(0.35, 0.8, w)); }
  vec3 wPlaid(vec2 m, vec3 a, vec3 b, float sc) { vec2 s = m / sc; float X = wStripe(s.x, 0.04, 0.46), Y = wStripe(s.y, 0.04, 0.46), dx = wStripe(s.x, 0.19, 0.27), dy = wStripe(s.y, 0.19, 0.27), tx = wStripe(s.x, 0.70, 0.735), ty = wStripe(s.y, 0.70, 0.735), tw = step(0.5, fract((m.x + m.y) * 420.0)), nr = 1.0 - smoothstep(0.2, 0.7, fwidth((m.x + m.y) * 420.0)); tw = mix(0.5, tw, nr);
    vec3 warp = mix(a, b, X), weft = mix(a, b, Y); warp = mix(warp, a * 0.25, dx * 0.8); weft = mix(weft, a * 0.25, dy * 0.8); vec3 hi = max(a, b) * 0.7 + 0.16; warp = mix(warp, hi, tx * 0.8); weft = mix(weft, hi, ty * 0.8); return mix(warp, weft, tw); }`,
  map: `} else if (vK.x > 4.5) { // ---- shoes: leather or canvas in grey, dyed by the person's row
      cc = texture2D(tShoe, vU).rgb; vec4 sh = wT(4.0); cc *= sh.rgb; pRough = sh.a; float hk = dot(cc, vec3(0.33)); pNt = vec3(-dFdx(hk), -dFdy(hk), 1.0) * vec3(0.0, 0.0, 1.0); pClothK = 0.001; cc *= mix(0.5, 1.0, smoothstep(0.0, 0.6, vAO));
    } else { // ---- the wardrobe
      float st = vK.y, slot = vG.x, tile = vG.w; vec4 A = wT(slot), B = wT(slot + 8.0); vec3 a = A.rgb, b = B.rgb; float fid = floor(A.a + 0.5), pat = floor(B.a + 0.01), num = floor((B.a - pat) * 128.0 + 0.5), nearK = 1.0 - smoothstep(5.0, 14.0, dist), inside = gl_FrontFacing ? 0.0 : 1.0;
      vec4 f = pFab(fid); cc = a; pClothK = 1.0; vec4 d0 = vec4(0.5, 0.5, 1.0, 0.857), d1 = d0, d2 = d0, d3 = d0; vec2 fold = vec2(0.0); float cav = 1.0;
      if (tile < 100.0) { vec2 hd = vU / uSide[int(tile + 0.5)] * 0.5, gx = dFdx(hd), gy = dFdy(hd); d0 = textureGrad(tDetA, vec3(hd, tile), gx, gy); d1 = textureGrad(tDetA, vec3(hd + vec2(0.5, 0.0), tile), gx, gy); d2 = textureGrad(tDetA, vec3(hd + vec2(0.0, 0.5), tile), gx, gy); d3 = textureGrad(tDetA, vec3(hd + 0.5, tile), gx, gy); fold = ((d0.xy * vPose.x + d1.xy * vPose.y + d2.xy * vPose.z + d3.xy * vPose.w) * 2.0 - 1.0) * 1.35; cav = (dot(vec4(d0.a, d1.a, d2.a, d3.a), vPose) - 0.5) * 1.4 + 0.5; }
      bool body = vG.z < 0.25; if (vG.z > 0.25) { fold = vec2(0.0); cav = 1.0; d0.b = d1.b = d2.b = 1.0; }
      float px = max(fwidth(vU.y), fwidth(vU.x)) * 1000.0, mm = d0.b * 25.0, zz = d1.b * 25.0, lm = d2.b * 25.0, tr = d3.b, y = vRest.y, x = vRest.x; bool front = vRest.z > 0.0; vec2 m = vU;
      bool knitBand = ${is('sweater', 'hoodie', 'tee')} && vK.w > 0.03 || ${is('fleece')} && vK.w > 0.5 || ${is('qzip')} && vK.w > 0.5;
      // ---- patterns
      if (pat < 0.5) { } else if (pat < 1.5) cc = wPlaid(m, a, b, 0.055 + num * 0.001);
      else if (pat < 2.5) cc = mix(a, b, wStripe(y / (0.03 + num * 0.001), 0.0, 0.5)); else if (pat < 3.5) cc *= 0.80 + 0.40 * pNoise(m * vec2(1300.0, 420.0));
      else if (pat < 4.5) { float w = 0.011, c = fract(m.x / w), k = abs(c - 0.5) * 2.0 * w; cc = mix(a, b, mix(wStripe((m.y + k) / 0.0042, 0.0, 0.5), 0.5, smoothstep(2.0, 5.0, px)) * 0.75); }
      else if (pat < 5.5) { float hh = front ? 0.175 : 0.245, s = wDigits(vec2(front ? x : -x, y - (front ? 1.235 : 1.225)) / hh, num) * step(abs(x), 0.17); vec3 edge = mix(b * 0.35 + vec3(0.30, 0.19, 0.04), vec3(0.6), step(0.5, fract(num * 0.37))); cc = mix(cc, edge, wEdge(s - 0.40)); cc = mix(cc, b, wEdge(s - 0.58)); }
      else if (pat < 6.5) { vec2 q = vec2(x / 0.27 + 0.5, (y - 1.25) / 0.0507); if (front && q.x > 0.0 && q.x < 1.0 && abs(q.y) < 0.5) { float s = wPrint(vec2(q.x * 0.996 + 0.002, (320.0 + 96.0 * mod(num, 2.0) + clamp(0.5 - q.y, 0.02, 0.98) * 96.0) / 512.0)); cc = mix(cc, b, wEdge(s - 0.52) * 0.92 * (0.86 + 0.14 * pNoise(m * 700.0))); } }
      else if (pat < 7.5) cc = mix(a, b, 1.0 - smoothstep(0.35, 0.65, tr)); else if (pat < 8.5) cc = mix(b, a, smoothstep(-0.002, 0.002, y - 1.29)); else if (pat < 9.5) cc = mix(a, b, wStripe(m.y / 0.024, 0.0, 0.22));
      else { vec2 q = fract(m / 0.022), g = step(0.5, q); float t = step(0.5, fract((m.x + m.y) / 0.011)), h = g.x * g.y + (1.0 - abs(g.x + g.y - 1.0) - 0.0) * 0.0; h = mix(t * abs(g.x - g.y), 1.0, g.x * g.y); cc = mix(a, b, mix(h, 0.45, smoothstep(3.0, 9.0, px))); }
      // ---- cloth: weave, fuzz, roughness
      if (${is('bomber')} && tr < 0.5 && vK.w < 0.5 && pat < 7.5 && pat > 6.5) { f = pFab(num); fid = num; }
      if (${is('hoodie')} && inside > 0.5) { fid = 1.0; f = pFab(1.0); }
      pUv = m / f.w; vec3 w = texture(tFab, vec3(pUv, fid)).rgb; pFuzz = f.z; pRough = f.y; if (fid > 4.5 && fid < 5.5) pRough = mix(0.50, 0.66, fract(vRow * 0.37)); if (${is('jersey')}) { pRough = 0.82; fold *= 0.7; } vec2 wv = (w.rg * 2.0 - 1.0) * f.x * nearK; cc *= 1.0 + (w.b * 2.0 - 1.0) * (0.5 + 0.5 * nearK);
      if (${is('leggings')} && num > 0.5) { cc = mix(cc, uHand * 0.8, 0.10 + 0.12 * pow(saturate(dot(normalize(vNormal), normalize(vViewPosition))), 3.0)); wv *= 0.3; } // tights: skin shimmers through where they face us
      if (vG.z > 0.25 && vG.z < 0.75) { cc = b * 1.0 + 0.02; pRough = 0.8; wv = vec2(sin((vU.y + vU.x * 0.6) * 1800.0) * 0.6 * nearK, 0.0); } // cords
      // ---- construction
      if (knitBand && body) { float per = fid > 1.5 && fid < 2.5 ? 5.2 : 3.4, r = m.x * 1000.0 / per * 6.2832, k = vK.w * (1.0 - smoothstep(0.25, 0.6, px / per)); wv.x += -sin(r) * 0.5 * k; cc *= 1.0 - 0.26 * k * (0.5 - 0.5 * cos(r)); cc *= 1.0 - 0.10 * vK.w; float ed = smoothstep(0.02, 0.10, vG.y) * smoothstep(0.02, 0.05, vK.w); }
      if (${is('jeans', 'slim')}) { bool den = fid > 2.5 && fid < 3.5; float wear = vK.z * (den ? 1.0 : 0.12); cc = mix(cc, cc * 1.75 + vec3(0.018, 0.02, 0.022), wear * 0.7) * (0.92 + 0.16 * pNoise(m * 9.0)); if (den) cc *= 0.9 + 0.2 * pNoise(m * vec2(420.0, 26.0));
        float aa = max(px * 0.7, 0.35), dash = smoothstep(0.25, 0.4, abs(fract((m.x + m.y) * 1000.0 / 3.6) - 0.5) + 0.12), s = max(1.0 - smoothstep(0.35, 0.35 + aa, abs(mm - 2.6)), den ? 1.0 - smoothstep(0.35, 0.35 + aa, abs(mm - 8.6)) : 0.0); s = max(s, max(1.0 - smoothstep(0.35, 0.35 + aa, abs(lm - 2.2)), den ? 0.8 * (1.0 - smoothstep(0.35, 0.35 + aa, abs(lm - 7.5))) : 0.0)); cc *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.8 + px, lm)); vec3 th = den ? mix(vec3(0.24, 0.125, 0.035), cc * 0.5, step(0.5, num)) : cc * 0.7; cc = mix(cc, th, s * dash * 0.75 / (1.0 + px * 0.6)); cc *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 1.0 + px, mm)); if (den) cc *= 1.0 + 0.22 * smoothstep(3.0, 5.0, mm) * (1.0 - smoothstep(6.0, 8.6, mm)) * pNoise(m * 160.0); }
      else if (body) {
        cc *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 1.6 + px, mm)); float aa = max(px * 0.7, 0.4), dash = smoothstep(0.2, 0.4, abs(fract((m.x + m.y) * 1000.0 / 3.2) - 0.5) + 0.1); float l2 = 1.0 - smoothstep(0.2, 1.1 + px, lm), t2 = (1.0 - smoothstep(0.3, 0.3 + aa, abs(lm - 4.0))) * dash; cc *= 1.0 - 0.5 * l2; if (!${is('puffer', 'vest')}) cc *= 1.0 - 0.22 * t2 / (1.0 + px * 0.5);
        cc *= 1.0 - 0.20 * (1.0 - smoothstep(0.3, 0.3 + aa, abs(mm - 8.0))) * dash * step(vK.w, 0.05) / (1.0 + px * 0.5); // hem and seam stitching
        if (${is('bomber')} && vK.w > 0.02 && tr < 0.85) { float bn = (0.75 - tr) / 0.6; cc = a * 0.85; f = pFab(2.0); pUv = m / f.w; w = texture(tFab, vec3(pUv, 2.0)).rgb; wv = (w.rg * 2.0 - 1.0) * f.x * nearK; pFuzz = 0.5; pRough = 0.93; float r = m.x * 1000.0 / 5.2 * 6.2832, k = 1.0 - smoothstep(0.25, 0.6, px / 5.2); wv.x += -sin(r) * 0.5 * k; cc *= 1.0 - 0.26 * k * (0.5 - 0.5 * cos(r)); if (num < 6.5 && pat > 6.5) cc = mix(cc, b, wBand(bn, 0.24, 0.42) + wBand(bn, 0.58, 0.76)); }
        if (${is('fleece')} && pat < 0.5) cc = mix(cc, b, (1.0 - smoothstep(0.35, 0.65, tr)) * step(lm, 24.0));
        float t = 0.0, tape = 0.0, btn = 0.0;
        if (${is('qzip', 'fleece', 'puffer', 'vest', 'bomber')} && d1.b < 0.62) { t = 1.0 - smoothstep(2.4, 3.0 + px, zz); tape = 1.0 - smoothstep(8.0, 8.6 + px, zz); float tooth = smoothstep(0.25, 0.45, abs(fract(m.y * 1000.0 / 2.4) - 0.5)); cc = mix(cc, cc * 0.55 + 0.004, tape); cc = mix(cc, vec3(0.30, 0.28, 0.24) * mix(0.35, 1.0, tooth), t * 0.9); pRough = mix(pRough, 0.35, t); pFuzz *= 1.0 - tape; cc *= 1.0 - 0.35 * (1.0 - smoothstep(0.3, 0.8 + px, abs(zz - 11.5))); }
        if (${is('flannel', 'overshirt')} && d1.b < 0.98) { float c = ${is('overshirt')} ? 11.0 : 0.0, rr = length(vec2(zz - c, (fract(y / 0.086) - 0.5) * 86.0)); btn = 1.0 - smoothstep(4.8, 5.2 + px, rr); cc *= 1.0 - 0.45 * (1.0 - smoothstep(0.3, 0.9 + px, abs(zz - (c > 0.0 ? 23.0 : 15.0)))) * (c > 0.0 ? 1.0 : 1.0); cc *= 1.0 - 0.4 * (1.0 - smoothstep(5.0, 7.0 + px, rr)); vec3 bc = mix(vec3(0.62, 0.58, 0.50), vec3(0.03), step(0.5, fract(num * 0.31))); float hole = 1.0 - smoothstep(0.7, 1.0 + px, abs(length(vec2(abs(zz - c) - 1.2, abs((fract(y / 0.086) - 0.5) * 86.0) - 1.2)))); cc = mix(cc, bc * (1.0 - 0.6 * hole) * (1.0 - 0.3 * smoothstep(3.4, 4.2, rr)), btn); pRough = mix(pRough, 0.32, btn); pFuzz *= 1.0 - btn; }
        if (${is('coat')} && y < 1.27) { float sx = x + 0.012, rr = length(vec2(sx * 1000.0, (fract((y - 0.03) / 0.125) - 0.5) * 125.0)); btn = front && y > 0.76 ? 1.0 - smoothstep(10.5, 11.0 + px, rr) : 0.0; if (front) { cc *= 1.0 - 0.55 * (1.0 - smoothstep(0.4, 1.6 + px, abs(x - 0.036) * 1000.0)); cc *= 1.0 - 0.45 * step(0.76, y) * (1.0 - smoothstep(11.0, 14.0 + px, rr)); } cc = mix(cc, vec3(0.045, 0.032, 0.022) * (1.0 - 0.5 * smoothstep(7.5, 9.0, rr)), btn); pRough = mix(pRough, 0.3, btn); pFuzz *= 1.0 - btn; }
        fold *= 1.0 - btn;
      }
      if (${is('scarf')}) { float s = fract(m.x / 0.17); if (pat < 0.5) cc = mix(a, b, wStripe(m.x / 0.17, 0.5, 1.0)); if (vK.z > 0.5) { float n = pH(vec2(floor(m.y * 230.0), 3.0)); if (fract(m.y * 230.0) > 0.66 || n < 0.08) discard; } }
      if (${is('knit')}) { float cuff = smoothstep(0.049, 0.052, m.y); if (pat > 6.5 && pat < 7.5) cc = mix(b, a, cuff) * (cc / max(a, 1e-3)); else if (pat > 1.5 && pat < 2.5) { cc = mix(a, b, wBand(m.y, 0.075, 0.115)) * (0.8 + 0.4 * w.b); } float r = m.x * 1000.0 / 5.2 * 6.2832, k = 1.0 - smoothstep(0.25, 0.6, px / 5.2); wv.x += -sin(r) * 0.5 * k; cc *= 1.0 - 0.26 * k * (0.5 - 0.5 * cos(r)); }
      if (${is('cap')}) { // six panels with a felled seam and two rows of stitching, eyelets, rows of stitching round the brim
        vec3 c = vRest - vec3(uCap.x, 0.0, uCap.z); float h = uCap.y - vRest.y, r = length(c.xz), pxm = max(fwidth(r), fwidth(h)) + 1e-5, brim = step(0.5, vK.w);
        float an = atan(c.x, c.z) / 1.0471976 + 0.0, sd = abs(fract(an + 0.5) - 0.5) * 1.0471976 * r, crown = 1.0 - brim;
        float ln = (1.0 - smoothstep(0.0004, 0.0008 + pxm, sd)) + 0.5 * (1.0 - smoothstep(0.0004, 0.0008 + pxm, abs(sd - 0.0045))) * smoothstep(0.3, 0.5, abs(fract(h * 330.0) - 0.5) + 0.15); cc *= 1.0 - 0.55 * min(ln, 1.0) * crown * smoothstep(0.012, 0.02, r) / (1.0 + pxm * 400.0);
        fold.x += (smoothstep(0.0, 0.006, sd) - 1.0) * 0.0; float ey = length(vec2(abs(fract(an) - 0.5) * 1.0471976 * r, h - 0.045)); cc *= 1.0 - 0.7 * crown * (1.0 - smoothstep(0.0018, 0.0026 + pxm, ey)); cc *= 1.0 + 0.25 * crown * smoothstep(0.0018, 0.0026, ey) * (1.0 - smoothstep(0.0036, 0.0044 + pxm, ey));
        float bd = length(vec2(c.x * 0.85, c.z - 0.02)), rw = abs(fract(bd / 0.0085) - 0.5) * 0.0085; cc *= 1.0 - 0.32 * brim * (1.0 - smoothstep(0.0003, 0.0009 + pxm, rw)) / (1.0 + pxm * 600.0); }
      if (${is('pack')}) { cc *= 0.8 + 0.4 * pNoise(m * 40.0); if (vK.z < 0.1) { cc *= 1.0 - 0.7 * smoothstep(0.004, 0.0015, abs(m.y - 0.30)); } else if (vK.z > 0.5) cc *= 0.7; vec3 k = texture(tFab, vec3(m * 1.6, 9.0)).rgb; fold = (k.rg - 0.5) * 0.9; cc *= 0.6 + 0.8 * k.b; }
      if (${is('clear')}) { vec3 k = texture(tFab, vec3(m * 1.9 + vRow * 0.17, 9.0)).rgb; if (vK.z > 0.8) { cc = b * 0.6; pRough = 0.7; } else if (vK.z > 0.45) { cc = vec3(0.012); pRough = 0.15; } else if (vK.z > 0.3) { cc = a; } else { vec2 q = m - vec2(0.02, 0.065), e = min(q, vec2(0.26, 0.17) - q); float d = min(e.x, e.y); if (d < 0.007) { cc = a * 0.8; pRough = 0.5; } else { fold = (k.rg - 0.5) * 1.8; pRough = 0.07; float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (ign > 0.14 + 0.45 * smoothstep(0.45, 0.8, k.b)) discard; cc = vec3(0.50, 0.52, 0.54); } } wv *= 0.0; pFuzz = 0.0; }
      if (${is('pom')}) { pFuzz = 1.4; cc = mix(a, b, step(0.5, pH(floor(m * 160.0)))) * (0.55 + 0.6 * pH(floor(m * 330.0))); }
      if (vG.z > 0.75) { cc *= 0.82; } if (inside > 0.5) { cc *= ${is('bomber', 'coat', 'puffer', 'vest')} ? 0.55 : 0.75; fold = vec2(0.0); }
      cav = mix(1.0, cav, 1.0 - inside); pAO *= clamp(cav * cav, 0.4, 1.0); cc *= mix(1.0, max(cav, 0.25), 0.55); pNt = vec3(fold + wv, 1.0);
`,
};
