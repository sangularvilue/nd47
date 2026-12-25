// Plain JSON is the source of truth. Distances in recipes use labelled UI units.
// Asset-space geometry and performance targets are metres, Y up, +Z forward.
export const tiers = {
  film: { face: 0, outfit: 0, hz: 24, hairs: 8000, segments: 9, atlas: 1536 },
  studio: { face: 1, outfit: 0, hz: 60, hairs: 3400, segments: 6, atlas: 1536 },
  game: { face: 2, outfit: 1, hz: 30, hairs: 530, segments: 4, atlas: 512 },
  mobile: { face: 3, outfit: 2, hz: 12, hairs: 0, segments: 0, atlas: 0 },
};
// name, length (cm), density, part, fade, curl, volume, flow
const cuts = [
  ['Close fade', 1, 84, 0, 90, 5, 14, 0],
  ['Crew', 2, 95, -10, 60, 8, 30, 0],
  ['Caesar', 3, 88, 0, 50, 10, 27, -75],
  ['French crop', 4, 96, 5, 75, 23, 38, -90],
  ['Side part', 5, 94, -46, 56, 9, 43, 52],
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
];
export const styles = Object.fromEntries(
  cuts.map(([cut, length, density, part, fade, curl, volume, flow]) => [
    cut,
    { cut, length, density, part, fade, curl, volume, flow },
  ]),
);
const scale = [-100, 100, 0],
  amount = [0, 100, 0];
export const fields = {
  Build: {
    height: [150, 205, 177],
    weight: [45, 125, 75],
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
    identity: ['Reed', 'Ellis', 'Lane'],
    strength: [0, 115, 80],
    head: scale,
    width: scale,
    jaw: scale,
    nose: scale,
    eyeSpacing: scale,
    lipWidth: scale,
    asymmetry: scale,
    iris: '#506751',
  },
  Skin: {
    tone: '#c9957b',
    undertone: scale,
    age: amount,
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
    fade: amount,
    curl: amount,
    volume: amount,
    gray: amount,
    flow: scale,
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
  height: 'Height · cm',
  weight: 'Weight · kg (visual)',
  fat: 'Body fat · % (visual)',
  muscle: 'Muscle · % (visual)',
  length: 'Length · cm',
  hairline: 'Hairline · mm',
  bust: 'Bust size',
  hips: 'Hip width',
  shoulders: 'Shoulder width',
  neckLength: 'Neck length offset · mm',
  neckWidth: 'Neck width',
  strength: 'Identity blend',
  age: 'Age detail',
  tone: 'Skin tone',
  flow: 'Sweep',
  gray: 'Graying',
  brows: 'Brow density',
  beard: 'Stubble',
  asymmetry: 'Left cheek lift',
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
  r = { neckLength: 0, neckWidth: 0, ...r };
  for (const [k, s] of Object.entries(schema)) {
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
  return validate({
    name,
    version: 1,
    rig: 'human.v1',
    wardrobe: 'varsity.v1',
    ...defaults,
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
export function readPack(buffer) {
  const size = new DataView(buffer).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  if (h.version !== 1) throw Error('Unsupported asset');
  const types = { float32: Float32Array, uint16: Uint16Array, uint8: Uint8Array, int16: Int16Array };
  for (const [key, [type, offset, n]] of Object.entries(h.arrays))
    h[key] = new types[type](buffer, 4 + size + offset, n);
  return h;
}
