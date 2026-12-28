// Deterministic wardrobe. Every outfit is one row of a small data texture, so a person carries nothing but a row number.
// Texels (colours stored as square roots): 0 top + dye strength | 1 second colour + top fabric | 2 trousers + fabric (0 = as photographed)
// 3 hat + hat second colour index | 4 base layer + cut flags | 5 shoes + number | 6 scarf + pattern | 7 bag + accessory flags
import * as THREE from 'three';

export const FAB = { sweat: 0, fleece: 1, knit: 2, denim: 3, twill: 4, nylon: 5, leather: 6, wool: 7, cord: 8 };
export const PAT = { plain: 0, plaid: 1, number: 2, word: 3, chest: 4, hoops: 5, sleeves: 6, quilt: 7, vest: 8, half: 9 };
export const CUT = { open: 1, undersleeve: 2, bulk: 4 }; // bulk is the remaining 5 bits
export const ACC = { scarf: 1, backpack: 2, clear: 4, hood: 8, pom: 16 };
export const HOODED = /Male_Adult_(04|17|20)$|Female_Adult_(04|12)$/; // scanned in a hood of their own: never a second one on top
export const ROWS = 2048, COLS = 8;

const NAVY = ['#16223a', '#1a2740', '#1d2c4a', '#131d31'], GOLD = ['#a8853a', '#b9954a', '#96732c', '#c3a35c'], GREEN = ['#1f6b3c', '#2b7a48', '#1b5a34', '#2f6a4a'], WHITE = ['#d8d5cb', '#cbc8bf', '#e0ddd4'];
const GREY = ['#7c7e80', '#94958f', '#5e6164', '#3c3e42'], BLACK = ['#1c1d20', '#242528'], EARTH = ['#6a5238', '#8d7350', '#54503c', '#7a4a30', '#5b3a2c', '#4d5a44', '#a58c68'], BLUE = ['#46586e', '#5f7488', '#34455c'], RUST = ['#7d4226', '#6a2c26', '#8c6a2c', '#5a2733'];
const DENIM = [['#2a3850', 5], ['#3a4b66', 5], ['#566a84', 3], ['#1c2333', 4], ['#7d90a6', 1], ['#222327', 3]], CHINO = [['#8d7853', 4], ['#6f6048', 2], ['#4f4f3e', 3], ['#1d2536', 3], ['#a39478', 2], ['#3f4043', 3], ['#232427', 3]];
const SHOES = ['#d8d6d0', '#d8d6d0', '#b9b9b6', '#2a2a2c', '#232326', '#5a3e28', '#7d5936', '#3c4454', '#8a8c8e'];
const BAGS = ['#1a2740', '#22242a', '#22242a', '#3a4b3c', '#6a5a44', '#555a60', '#5a2a2a', '#a8853a'];

// what each scanned garment can plausibly be
const KIND = { Male_Adult_01: 'tee', Male_Adult_02: 'knit', Male_Adult_03: 'coat', Male_Adult_04: 'jacket', Male_Adult_06: 'sweat', Male_Adult_08: 'shirt', Male_Adult_10: 'track', Male_Adult_12: 'jean', Male_Adult_13: 'knit', Male_Adult_14: 'shirt', Male_Adult_17: 'track', Male_Adult_18: 'shirt', Male_Adult_20: 'sweat', Wood_Male_01: 'shirt', Delivery_Male_01: 'shirt', Male_Child_01: 'sweat',
  Female_Adult_01: 'shirt', Female_Adult_04: 'jacket', Female_Adult_05: 'coat', Female_Adult_07: 'jacket', Female_Adult_08: 'tee', Female_Adult_09: 'coat', Female_Adult_12: 'track', Female_Adult_13: 'tee', Female_Adult_14: 'knit', Female_Adult_17: 'tee', Female_Child_01: 'sweat' };
const MIX = { // recipe weights per garment
  tee: { hoodie: 5, crew: 6, jersey: 7, rugby: 2, knit: 2, vest: 2 }, sweat: { hoodie: 8, crew: 7, jersey: 6, half: 3, rugby: 2, knit: 2, vest: 2 }, knit: { knit: 7, crew: 3, half: 3, vest: 2 }, shirt: { flannel: 9, cord: 2, denim: 1, fleece: 2, vest: 3, shirt: 3 },
  jacket: { puffer: 7, leather: 3, rain: 4, fleece: 2 }, track: { hoodie: 4, letter: 5, fleece: 4, rain: 4 }, coat: { wool: 6, cord: 1, tweed: 3 }, jean: { jean: 5, leather: 2, sherpa: 2, letter: 1 } };

// calm: what people really wear outside on such a morning: navy, grey, denim and dark cloth, some washed green and gold; about one in seven in the loud colours of the shop
const SOFT = new Map([[GREEN, ['#21523a', '#1c4630', '#2a4c3a']], [GOLD, ['#8c7446', '#7c683e', '#94804f']], [WHITE, ['#c4c1b8', '#b9b6ad', '#cbc8bf']], [RUST, ['#5a2733', '#5b3a2c', '#6a2c26']]]), DARK = ['#26272b', '#2c2d30', '#3c3e42', '#4a4c50'];
const OPEN = { flannel: 0.6, fleece: 0.6, puffer: 0.55, letter: 0.6, rain: 0.45, leather: 0.6, jean: 0.6, sherpa: 0.6, wool: 0.45, tweed: 0.45, cord: 0.4 }; // how often it is worn open
export function makeWardrobe(seed = 47, { calm = false } = {}) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, any = (l) => l[(rnd() * l.length) | 0], wpick = (l) => { let v = rnd() * l.reduce((t, q) => t + q[1], 0); for (const q of l) if ((v -= q[1]) <= 0) return q[0]; return l[0][0]; };
  const data = new Uint8Array(ROWS * COLS * 4), col = new THREE.Color(), hsl = {}, seen = new Set(); let n = 0;
  let wash = 1; // how much of the colour is left
  const put = (row, t, hex, a, vary = 0.05) => { col.set(hex).getHSL(hsl); hsl.s *= wash; col.setHSL((hsl.h + (rnd() - 0.5) * vary * 0.12 + 1) % 1, Math.min(1, hsl.s * (1 + (rnd() - 0.5) * vary * 4)), Math.min(0.92, hsl.l * (1 + (rnd() - 0.5) * vary * 3))); const lo = 0.21 * col.r + 0.72 * col.g + 0.07 * col.b; if (lo < 0.032 && t < 5) { const up = 0.032 - lo * 0.6; col.setRGB(col.r * 0.6 + up, col.g * 0.6 + up, col.b * 0.6 + up); } /* black cloth keeps its folds in the shade */ data.set([Math.sqrt(col.r) * 255, Math.sqrt(col.g) * 255, Math.sqrt(col.b) * 255, a], (row * COLS + t) * 4); };
  const fan = () => wpick([[NAVY, 9], [GOLD, 4], [GREEN, 6], [WHITE, 6], [GREY, 3]]), daily = () => wpick([[GREY, 5], [BLACK, 2], [EARTH, 5], [BLUE, 5], [RUST, 3], [NAVY, 2], [WHITE, 4], [GREEN, 1]]), against = (p) => (p === NAVY ? wpick([[GOLD, 5], [WHITE, 3], [GREEN, 1]]) : p === GOLD ? NAVY : p === GREEN ? wpick([[WHITE, 4], [GOLD, 2], [NAVY, 2]]) : p === WHITE ? wpick([[NAVY, 5], [GREEN, 2]]) : wpick([[NAVY, 3], [WHITE, 2]]));
  // recipe -> [palette, second, fabric, pattern, bulk 0..31, accessories, cut]
  const R = {
    hoodie: () => { const p = rnd() < 0.8 ? fan() : daily(); return [p, against(p), FAB.sweat, rnd() < 0.3 ? PAT.word : rnd() < 0.3 ? PAT.number : PAT.plain, 9, ACC.hood, 0]; },
    crew: () => { const p = rnd() < 0.75 ? fan() : daily(); return [p, against(p), FAB.sweat, wpick([[PAT.word, 4], [PAT.plain, 4], [PAT.chest, 2]]), 7, 0, 0]; },
    jersey: () => { const p = wpick([[NAVY, 6], [GREEN, 3], [WHITE, 2], [GOLD, 1]]); return [p, against(p), FAB.nylon, PAT.number, 5, 0, 0]; },
    rugby: () => { const p = fan(); return [p, against(p), FAB.sweat, PAT.hoops, 5, 0, 0]; },
    half: () => { const p = rnd() < 0.7 ? fan() : daily(); return [p, against(p), rnd() < 0.5 ? FAB.fleece : FAB.sweat, PAT.half, 8, 0, 0]; },
    knit: () => { const p = rnd() < 0.4 ? fan() : daily(); return [p, rnd() < 0.5 ? WHITE : against(p), FAB.knit, wpick([[PAT.plain, 6], [PAT.chest, 2], [PAT.hoops, 1]]), 9, 0, 0]; },
    vest: () => { const p = rnd() < 0.6 ? fan() : daily(); return [p, wpick([[GREY, 3], [WHITE, 2], [BLUE, 2], [EARTH, 1]]), FAB.nylon, PAT.vest, 21, 0, 0]; },
    flannel: () => { const p = wpick([[NAVY, 5], [GREEN, 5], [GOLD, 3], [RUST, 3], [GREY, 2]]); return [p, wpick([[BLACK, 3], [WHITE, 3], [GOLD, 2], [NAVY, 3]]), FAB.wool, PAT.plaid, 5, 0, rnd() < 0.45 ? CUT.open : 0]; },
    shirt: () => [wpick([[BLUE, 4], [WHITE, 3], [EARTH, 2]]), WHITE, FAB.twill, PAT.plain, 2, 0, 0],
    cord: () => [wpick([[EARTH, 5], [RUST, 2], [GREEN, 1]]), WHITE, FAB.cord, PAT.plain, 5, 0, 0],
    denim: () => [BLUE, WHITE, FAB.denim, PAT.plain, 3, 0, 0], jean: () => [wpick([[BLUE, 5], [NAVY, 2], [BLACK, 1]]), GOLD, FAB.denim, PAT.plain, 4, 0, 0],
    sherpa: () => [wpick([[BLUE, 3], [EARTH, 2]]), WHITE, FAB.denim, PAT.sleeves, 8, 0, 0],
    fleece: () => { const p = rnd() < 0.6 ? fan() : daily(); return [p, against(p), FAB.fleece, PAT.plain, 11, 0, rnd() < 0.5 ? CUT.open : 0]; },
    puffer: () => { const p = rnd() < 0.5 ? fan() : daily(); return [p, against(p), FAB.nylon, PAT.quilt, 27, rnd() < 0.4 ? ACC.hood : 0, rnd() < 0.35 ? CUT.open : 0]; },
    rain: () => { const p = rnd() < 0.6 ? fan() : daily(); return [p, against(p), FAB.nylon, rnd() < 0.35 ? PAT.chest : PAT.plain, 10, rnd() < 0.7 ? ACC.hood : 0, 0]; },
    letter: () => { const p = wpick([[NAVY, 6], [GREEN, 3]]); return [p, wpick([[GOLD, 4], [WHITE, 3]]), FAB.wool, PAT.sleeves, 11, 0, rnd() < 0.4 ? CUT.open : 0]; },
    leather: () => [wpick([[BLACK, 4], [EARTH, 3]]), BLACK, FAB.leather, PAT.plain, 4, 0, 0],
    wool: () => [wpick([[NAVY, 4], [GREY, 4], [EARTH, 4], [BLACK, 2], [RUST, 1]]), WHITE, FAB.wool, PAT.plain, 9, 0, 0], tweed: () => [wpick([[EARTH, 4], [GREY, 3]]), wpick([[BLACK, 2], [WHITE, 1]]), FAB.wool, PAT.plaid, 5, 0, 0],
  };
  const LESS = calm && new Map([[GREEN, [[GREEN, 12], [NAVY, 3], [DARK, 1], [BLUE, 3]]], [GOLD, [[GOLD, 7], [NAVY, 4], [DARK, 2], [EARTH, 4]]], [WHITE, [[WHITE, 11], [GREY, 4], [BLUE, 3], [DARK, 1]]], [RUST, [[RUST, 3], [EARTH, 4]]]]);
  const tame = (p) => { const l = LESS.get(p), q = l ? wpick(l) : p; return SOFT.get(q) || q; }, soft = (p) => SOFT.get(p) || p;
  const tex = new THREE.DataTexture(data, COLS, ROWS, THREE.RGBAFormat, THREE.UnsignedByteType); tex.needsUpdate = true;
  function outfit(avatar, { act = '', child = false, hat = 0 } = {}) { // -> row, plus the hat it chose
    const row = n++ % (ROWS - 1), kind = KIND[avatar] || 'sweat', female = /^Female/.test(avatar); let r, key, k = 0;
    const loud = !calm || rnd() < 0.24; wash = loud ? 1 : 0.84; do { const m = Object.entries(MIX[kind]), what = wpick(m); r = R[what](); if (!loud) { r[0] = tame(r[0]); r[1] = soft(r[1]); } if (calm && OPEN[what]) r[6] = rnd() < OPEN[what] ? CUT.open : 0; r.c = [any(r[0]), any(r[1])]; key = avatar + r.c + r[2] + r[3]; } while (seen.has(key) && k++ < 6); seen.add(key);
    const [, , fab, pat, bulk, acc0, cut] = r, cold = rnd(), jeans = rnd() < 0.66, seated = act === 'sit'; let acc = acc0;
    if (calm ? cold < 0.2 : cold < 0.15 && !female && !child) acc |= ACC.scarf; /* women and children wear it as a loop without ends (gear.js) */ if (cold < 0.15 && pat !== PAT.quilt) acc &= ~ACC.hood;
    if (!seated && act !== 'cheer') { const b = rnd(); if (b < (child ? 0.12 : calm ? 0.15 : 0.075)) acc |= ACC.backpack; else if (calm && !child && b < 0.26) acc |= ACC.clear; } if (acc & ACC.backpack) acc &= ~ACC.hood; if (HOODED.test(avatar)) acc &= ~ACC.hood; if (rnd() < 0.55) acc |= ACC.pom;
    put(row, 0, r.c[0], 255); put(row, 1, r.c[1], fab * 16, 0.03); put(row, 2, wpick(jeans ? DENIM : CHINO), rnd() < 0.2 ? 0 : (jeans ? FAB.denim : rnd() < 0.12 ? FAB.cord : FAB.twill) * 16);
    if (calm) wash = 0.8;
    { const D = (t) => { const i = (row * COLS + t) * 4; return 0.21 * (data[i] / 255) ** 2 + 0.72 * (data[i + 1] / 255) ** 2 + 0.07 * (data[i + 2] / 255) ** 2; }; if (D(0) < 0.05 && D(2) < 0.05) put(row, 2, jeans ? '#5f7488' : '#8d7853', data[(row * COLS + 2) * 4 + 3] || (jeans ? FAB.denim : FAB.twill) * 16); } // black on black reads as a hole
    const h = calm && rnd() > 0.08 ? tame(fan()) : fan(); put(row, 3, any(h), rnd() * 255); const base = wpick([[WHITE, 5], [GREY, 4], [NAVY, 3], [BLACK, 2], [GOLD, 1]]); put(row, 4, any(base), cut | (rnd() < (base === WHITE || base === GOLD ? 0.05 : 0.42) ? CUT.undersleeve : 0) | bulk << 3); /* most short sleeves are worn as such; a second layer is grey, navy or black */ put(row, 5, any(SHOES), (rnd() * 99 | 0) + 1);
    if (calm) wash = 0.85; const q = calm && rnd() > 0.25 ? soft(fan()) : fan(); put(row, 6, any(q), pat * 16 + 8, 0.03); const b7 = any(BAGS); if (calm) wash = 0.6; put(row, 7, calm && b7 === '#a8853a' ? '#6a5a44' : b7, acc); return row;
  }
  return { tex, data, outfit };
}
// uniforms of staff keep what they were photographed in
export function plainRow(W, row) { for (let t = 0; t < COLS; t++) W.data.set([90, 90, 90, 0], (row * COLS + t) * 4); W.data[(row * COLS + 5) * 4 + 3] = 0; return row; }
