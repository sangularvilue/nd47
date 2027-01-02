import { identities } from './identities.mjs';
// Plain JSON is the source of truth. Distances in recipes use labelled UI units.
// Asset-space geometry and performance targets are metres, Y up, +Z forward.
export const tiers = {
  film: { face: 0, outfit: 0, hz: 24, hairs: 8000, segments: 9, atlas: 1536 },
  studio: { face: 1, outfit: 0, hz: 60, hairs: 3400, segments: 6, atlas: 1536 },
  game: { face: 2, outfit: 1, hz: 30, hairs: 530, segments: 4, atlas: 512 },
  mobile: { face: 3, outfit: 2, hz: 12, hairs: 0, segments: 0, atlas: 0 },
};
// name, length (cm), density, part, fade, curl, volume, flow, optional wisps, separation and face-framing locks
const cuts = [
  ['Close fade', 1, 84, 0, 90, 5, 14, 0],
  ['Crew', 2, 95, -10, 60, 8, 30, 0],
  ['Caesar', 3, 88, 0, 50, 10, 27, -75],
  ['French crop', 4, 96, 5, 75, 23, 38, -90],
  ['Side part', 5, 94, -46, 56, 9, 43, 52],
  ['Loose side part', 5, 94, -46, 56, 9, 43, 52, 100],
  ['Piecey side part', 5, 94, -46, 68, 13, 22, 38, 92, 85],
  ['Ivy league', 4, 86, 42, 65, 3, 34, 56],
  ['Brush up', 5, 96, -12, 45, 10, 68, 78],
  ['Pompadour', 7, 100, -35, 66, 14, 86, 93],
  ['Slick back', 8, 96, 0, 34, 3, 30, 96],
  ['Textured quiff', 6, 98, 27, 68, 33, 80, 77],
  ['High taper', 3, 93, 15, 95, 35, 65, 10],
  ['Soft crop', 4, 86, -14, 25, 35, 54, -39],
  ['Short coils', 3, 99, 0, 54, 92, 72, 20],
  ['Coil fade', 5, 98, -8, 90, 100, 95, 0],
  ['Round coils', 8, 100, 0, 10, 98, 100, 12],
  ['Tight curls', 6, 96, 10, 35, 86, 74, 10],
  ['Loose curls', 9, 93, -20, 15, 60, 70, 26],
  ['Wavy fringe', 7, 90, 30, 18, 40, 58, -72],
  ['Curtains', 10, 96, 0, 10, 24, 52, -10],
  ['Feathered', 13, 87, 22, 16, 27, 45, 36],
  ['Ear length', 15, 92, -40, 0, 7, 34, 9],
  ['Curly bob', 18, 99, 18, 0, 68, 64, 9],
  ['Chin bob', 20, 98, 0, 0, 5, 36, 15],
  ['Side bob', 22, 94, 54, 0, 17, 41, 17],
  ['Long bob', 27, 94, -12, 0, 9, 36, 12],
  ['Beach waves', 31, 87, -32, 0, 42, 53, 6],
  ['Long curls', 36, 98, 22, 0, 70, 66, 10],
  ['Straight long', 41, 99, 0, 0, 2, 30, 18],
  ['Long sweep', 44, 93, -43, 0, 17, 42, 58],
  ['Loose waves', 48, 90, 12, 0, 34, 46, 23],
  ['Layered waves', 31, 87, -32, 0, 42, 57, 6, 10, 0, 100],
];
export const styles = Object.fromEntries(
  cuts.map(([cut, length, density, part, fade, curl, volume, flow, wisps = 0, separation = 0, frontLayers = 0]) => [
    cut,
    { cut, length, density, part, fade, curl, volume, flow, wisps, separation, frontLayers, crownBreak: 0 },
  ]),
);
const scale = [-100, 100, 0],
  amount = [0, 100, 0];
// Art-directed landmarks for the clothed varsity rig. Height/weight bounds
// describe what the preset editor accepts, not medical or population data.
export const stages = {
  Adult: { youth: 0, height: [150, 205, 177], weight: [45, 125, 75] },
  'Age 5': { youth: 1, height: [99, 125, 110], weight: [14, 31, 19] },
  'Age 9': { youth: 0.59, height: [117, 151, 134], weight: [20, 52, 31] },
  'Age 13': { youth: 0.23, height: [136, 180, 157], weight: [30, 85, 47] },
};
export function stageOf(r) {
  return stages[r.growth ?? 'Adult'];
}
export function skullGrowth(r) {
  return 0.406 * stageOf(r).youth;
}
export function headScale(r) {
  return (1 + r.head * 0.0011) * (1 + skullGrowth(r));
}
export function changeStage(r, growth) {
  if (!Object.hasOwn(stages, growth)) throw Error('Invalid growth');
  const from = stageOf(r),
    to = stages[growth];
  const next = { ...r, growth };
  // Keep relative slider position on either side of the typical build.
  for (const k of ['height', 'weight']) {
    const side = r[k] < from[k][2] ? 0 : 1;
    const fraction = (r[k] - from[k][2]) / (from[k][side] - from[k][2]);
    next[k] = Math.round(to[k][2] + fraction * (to[k][side] - to[k][2]));
  }
  if (to.youth) Object.assign(next, { beard: 0, gray: 0, age: 0, maturity: 0, weathering: 0, bust: 0, bustShape: 0 });
  return validate(next);
}
export const fields = {
  Build: {
    growth: Object.keys(stages),
    height: stages.Adult.height,
    weight: stages.Adult.weight,
    fat: [6, 45, 18],
    muscle: [18, 55, 36],
    shoulders: scale,
    hips: scale,
    bust: scale,
  },
  Proportions: {
    bustShape: scale,
    hipShape: scale,
    torso: scale,
    neckLength: [-18, 15, 0],
    neckWidth: scale,
    arms: scale,
    legs: scale,
    hands: scale,
    feet: scale,
  },
  Face: {
    identity: Object.keys(identities),
    strength: [0, 115, 80],
    head: scale,
    width: scale,
    jaw: scale,
    cheekVolume: scale,
    chinDepth: scale,
    noseWidth: scale,
    nose: scale,
    eyeSpacing: scale,
    lipWidth: scale,
    lipFullness: amount,
    asymmetry: scale,
    cheekDetail: amount,
    speechTension: amount,
    lidWeight: scale,
    lashFan: amount,
    eyeSmile: amount,
    restraint: amount,
    smileBias: scale,
    cornerSupport: amount,
    dentalShade: amount,
    crownRound: amount,
    iris: '#506751',
  },
  Skin: {
    tone: '#c9957b',
    undertone: scale,
    age: amount,
    weathering: amount,
    maturity: [0, 1, 0],
    lipDetail: [0, 100, 60],
    freckles: amount,
    scar: amount,
    tattoo: amount,
    makeup: amount,
  },
  Hair: {
    cut: Object.keys(styles),
    color: '#37261e',
    length: [1, 50, 5],
    density: [15, 100, 90],
    part: scale,
    hairline: [-12, 15, 0],
    recession: amount,
    fade: amount,
    curl: amount,
    volume: amount,
    gray: amount,
    flow: scale,
    wisps: amount,
    frontLayers: amount,
    crownBreak: amount,
    separation: amount,
    brows: [0, 100, 65],
    beard: amount,
  },
  Clothing: {
    fit: ['Regular', 'Tailored', 'Loose'],
    jacket: '#243e52',
    sleeves: '#c2af8c',
    tee: '#eee9de',
    jeans: '#334453',
    print: ['Plain', 'Bands', 'Pinstripe'],
  },
};
export const labels = {
  growth: 'Growth stage',
  height: 'Height · cm',
  weight: 'Weight · kg (visual)',
  fat: 'Body fat · % (visual)',
  muscle: 'Muscle · % (visual)',
  length: 'Length · cm',
  hairline: 'Hairline · mm',
  recession: 'Temple recession',
  bust: 'Bust size',
  hips: 'Hip width',
  shoulders: 'Shoulder width',
  neckLength: 'Neck length offset · mm',
  neckWidth: 'Neck width',
  strength: 'Identity blend',
  age: 'Age detail',
  weathering: 'Skin weathering',
  lipDetail: 'Lip texture',
  maturity: 'Facial ageing · strength',
  tone: 'Skin tone',
  flow: 'Sweep',
  wisps: 'Loose wisps',
  frontLayers: 'Face-framing locks',
  crownBreak: 'Crown variation',
  separation: 'Lock separation',
  gray: 'Graying',
  brows: 'Brow density',
  beard: 'Stubble',
  cheekVolume: 'Cheek fullness',
  chinDepth: 'Chin projection',
  noseWidth: 'Nostril width',
  nose: 'Nose projection',
  asymmetry: 'Left cheek lift',
  cheekDetail: 'Cheek response',
  speechTension: 'Speech around mouth',
  lipFullness: 'Lip fullness',
  lidWeight: 'Upper lid weight',
  lashFan: 'Lash fan (Film)',
  eyeSmile: 'Smile around eyes',
  restraint: 'Actor smile restraint',
  smileBias: 'Smile bias',
  cornerSupport: 'Lip corner support · Film',
  dentalShade: 'Enamel shade',
  crownRound: 'Round incisor corners',
};
export const schema = Object.assign({}, ...Object.values(fields));
const defaults = Object.fromEntries(
  Object.entries(schema).map(([k, v]) => [
    k,
    typeof v === 'string' ? v : typeof v[0] === 'number' ? v[2] : v[0],
  ]),
);
export function validate(r) {
  if (
    !r ||
    r.version !== 1 ||
    r.rig !== 'human.v1' ||
    r.wardrobe !== 'varsity.v1' ||
    typeof r.name !== 'string' ||
    !r.name.trim() ||
    r.name.length > 64
  )
    throw Error('Expected a named v1 human with the varsity outfit');
  for (const k of Object.keys(r))
    if (!Object.hasOwn(schema, k) && !['version', 'name', 'rig', 'wardrobe'].includes(k))
      throw Error('Unknown field ' + k);
  // Saved v1 actors predating these optional offsets retain their original settings.
  r = { recession: 0, lidWeight: 0, lashFan: 0, cheekVolume: 0, chinDepth: 0, noseWidth: 0, growth: 'Adult', neckLength: 0, neckWidth: 0, wisps: 0, frontLayers: 0, crownBreak: 0, separation: 0, cheekDetail: 0, speechTension: 0, lipFullness: 0, eyeSmile: 0, restraint: 0, smileBias: 0, cornerSupport: 0, dentalShade: 0, crownRound: 0, maturity: 0, weathering: 0, lipDetail: 60, ...r };
  if (typeof r.growth !== 'string' || !Object.hasOwn(stages, r.growth)) throw Error('Invalid growth');
  for (const [k, spec] of Object.entries(schema)) {
    const s = k === 'height' || k === 'weight' ? stageOf(r)[k] : spec;
    const v = r[k];
    if (
      !(typeof s === 'string'
        ? typeof v === 'string' && /^#[a-f\d]{6}$/i.test(v)
        : typeof s[0] === 'string'
          ? s.includes(v)
          : Number.isFinite(v) && v >= s[0] && v <= s[1])
    )
      throw Error('Invalid ' + k);
  }
  return { ...r };
}
export function preset(name, cut, edits = {}) {
  const stage = stageOf(edits);
  if (!stage?.height) throw Error('Invalid growth');
  return validate({
    name,
    version: 1,
    rig: 'human.v1',
    wardrobe: 'varsity.v1',
    ...defaults,
    height: stage.height[2],
    weight: stage.weight[2],
    ...styles[cut],
    ...edits,
  });
}
export const cast = [
  preset('Reed', 'Side part', {
    age: 32,
    beard: 24,
    freckles: 12,
    asymmetry: 16,
    neckLength: -13,
    neckWidth: 14,
  }),
  preset('Ellis', 'Short coils', {
    identity: 'Ellis',
    neckLength: -8,
    neckWidth: 18,
    height: 157,
    weight: 87,
    shoulders: -49,
    hips: 76,
    hipShape: 68,
    bust: 65,
    bustShape: 32,
    legs: -42,
    arms: -33,
    muscle: 25,
    fat: 34,
    tone: '#82503e',
    color: '#211c1c',
    jaw: -58,
    iris: '#503021',
    brows: 76,
  }),
  preset('Lane', 'Wavy fringe', {
    identity: 'Lane',
    neckLength: -6,
    height: 193,
    weight: 78,
    shoulders: 28,
    legs: 32,
    freckles: 58,
    tone: '#e1b59f',
    color: '#81432b',
    iris: '#607b8b',
    width: -40,
    gray: 12,
  }),
];
// Hold identity, clothes and hairstyle fixed to isolate the proportions.
export const growthCast = Object.keys(stages)
  .slice(1)
  .map((growth) => changeStage({ ...cast[0], name: 'Reed · ' + growth }, growth));
export function readPack(buffer) {
  const size = new DataView(buffer).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  if (h.version !== 1) throw Error('Unsupported asset');
  const types = { float32: Float32Array, uint16: Uint16Array, uint8: Uint8Array, int16: Int16Array };
  for (const [key, [type, offset, n]] of Object.entries(h.arrays))
    h[key] = new types[type](buffer, 4 + size + offset, n);
  return h;
}
