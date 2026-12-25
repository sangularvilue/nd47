// The people of God Quad, by hand: who they are, what they wear and what they are doing there. They belong to the things in dressing/places.js.
// Plan metres, x east, y north. at: [x, y], look: the point they face, clip: idle | look | talk | talk2 | listen | laugh | drink | sip | phone
// wear: colours of the outfit by material row (rgb, fabric); height: scale on 1.80 m / 1.68 m. Rows: 1 shirt or cap wool, 2 jacket or sweater,
// 3 jeans, 4 stripe or vest, 5 hat, 6 cup or phone, 7 sleeves
const c = (hex, id) => { const n = parseInt(hex.slice(1), 16), l = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), q = [l(n >> 16), l((n >> 8) & 255), l(n & 255)], g = q[0] * 0.3 + q[1] * 0.6 + q[2] * 0.1; return [...q.map((v) => (v * 0.80 + g * 0.20) * 0.78), id]; } // washed cloth: greyer and darker than the sample card;
const NAVY = '#1b2945', INK = '#23262b', GREEN = '#1f4a34', CREAM = '#cfc4a8', GREY = '#8d9094', RUST = '#8a4526', WINE = '#6a2430', GOLD = '#a97c2c', OLIVE = '#4d5136', SAND = '#a8946e', SKY = '#6f8ba3', WHITE = '#cfcbc2';
const DENIM = { blue: '#3f5166', dark: '#262f3e', black: '#24252a', grey: '#5b6068', light: '#5f7488', khaki: '#8a7a5a', brown: '#54432f' };
// a jacket: body, sleeves, stripe of the knit bands (none: plain), shirt, trousers
const J = (body, sleeves, stripe, shirt, legs, hat = NAVY, knit = 7) => ({ 1: c(shirt, 8), 2: c(body, knit), 3: c(DENIM[legs], 3), 4: c(stripe || body, 1), 5: c(hat, 4), 6: c(WHITE, 4), 7: c(sleeves, sleeves === body ? 7 : 5) });
// a vest over a sweater
const S = (vest, sweater, legs, hat = GOLD) => ({ 2: c(sweater, 2), 3: c(DENIM[legs], 3), 4: c(vest, 5), 5: c(hat, 2), 6: c(INK, 4) });

export const GROUPS = [
  { id: 'talking by the walk', people: [
    { head: 'Male_Adult_08', hat: 'cap', at: [18.55, -77.0], look: [19.5, -77.15], clip: 'drink', holds: 'cup', wear: J(NAVY, CREAM, GOLD, GREY, 'blue') },
    { head: 'Female_Adult_01', hat: 'beanie', at: [19.5, -77.15], look: [18.6, -77.0], clip: 'talk', wear: S(GREEN, CREAM, 'dark') }] },
  { id: 'a photo of the chalk', people: [
    { head: 'Female_Adult_12', at: [16.45, -53.3], look: [18.3, -51.6], clip: 'phone', holds: 'phone', wear: S(WINE, GREY, 'blue'), height: 0.98 },
    { head: 'Male_Adult_10', at: [15.55, -52.75], look: [17.6, -51.9], clip: 'listen', wear: J(INK, INK, null, WHITE, 'dark'), height: 0.97 }] },
  { id: 'before the concert', people: [
    { head: 'Male_Adult_04', at: [23.55, -54.75], look: [24.6, -55.5], clip: 'talk2', wear: J(GREEN, CREAM, GOLD, INK, 'black'), height: 1.02 },
    { head: 'Female_Adult_08', at: [24.65, -55.45], look: [23.6, -54.8], clip: 'laugh', wear: S(NAVY, WHITE, 'light') }] },
  { id: 'round the tartan blanket', people: [
    { head: 'Male_Adult_13', at: [9.75, -83.35], look: [10.75, -84.2], clip: 'talk', wear: J(OLIVE, OLIVE, null, CREAM, 'khaki'), height: 0.98 },
    { head: 'Female_Adult_14', at: [10.95, -83.6], look: [10.2, -84.0], clip: 'idle3', wear: S(RUST, CREAM, 'blue'), height: 1.01 },
    { head: 'Male_Adult_02', hat: 'cap', at: [10.35, -84.75], look: [10.3, -83.6], clip: 'drink', holds: 'cup', wear: J(GREY, NAVY, null, WHITE, 'dark', GREEN), height: 1.01 }] },
  { id: 'waiting for the light on the Dome', people: [
    { head: 'Male_Adult_03', hat: 'cap', at: [8.75, -92.75], look: [12, -60], clip: 'idle', wear: J(SAND, SAND, null, OLIVE, 'brown', OLIVE), height: 0.98 },
    { head: 'Female_Adult_05', at: [7.55, -92.9], look: [12, -60], clip: 'look', wear: S(INK, SKY, 'dark'), height: 0.99 }] },
  { id: 'the family blanket', people: [
    { head: 'Male_Adult_20', at: [-25.2, -149.0], look: [-24.7, -147.9], clip: 'sip', holds: 'cup', wear: J(NAVY, NAVY, null, SAND, 'grey'), height: 1.0 },
    { head: 'Female_Adult_04', at: [-24.95, -147.55], look: [-25.0, -148.8], clip: 'talk2', wear: S(SKY, WHITE, 'dark'), height: 0.98 },
    { head: 'Male_Adult_14', hat: 'cap', at: [-26.15, -147.95], look: [-25.0, -148.3], clip: 'laugh', wear: J(WINE, GREY, CREAM, INK, 'blue', WINE), height: 1.02 }] },
  { id: 'judging the painted sheet', people: [
    { head: 'Male_Adult_01', at: [-31.75, -143.35], look: [-30.9, -141.4], clip: 'idle3', wear: J(GOLD, NAVY, NAVY, WHITE, 'dark'), height: 1.01 },
    { head: 'Female_Adult_17', at: [-30.6, -143.6], look: [-31.0, -141.4], clip: 'talk', wear: S(GREEN, NAVY, 'light'), height: 0.99 }] },
  { id: 'programmes', people: [
    { head: 'Delivery_Male_01', at: [11.45, -160.42], look: [11.9, -163], clip: 'talk', wear: J(GREEN, GREEN, null, GOLD, 'black'), height: 0.99 },
    { head: 'Female_Adult_09', hat: 'beanie', at: [11.85, -162.55], look: [11.45, -160.4], clip: 'listen', wear: S(CREAM, GREEN, 'dark', NAVY), height: 1.0 }] },
  { id: 'after Mass', people: [
    { head: 'Male_Adult_12', hat: 'beanie', at: [-40.75, -91.55], look: [-39.9, -92.4], clip: 'talk2', wear: J(INK, GREY, GREY, WINE, 'grey', WINE), height: 1.02 },
    { head: 'Female_Adult_07', at: [-39.65, -91.7], look: [-40.3, -92.3], clip: 'laugh', wear: S(GOLD, INK, 'blue'), height: 1.0 },
    { head: 'Wood_Male_01', at: [-40.3, -92.95], look: [-40.2, -91.8], clip: 'listen', wear: J(RUST, RUST, null, CREAM, 'brown'), height: 1.0 }] },
  { id: 'reading the Mass board', people: [{ head: 'Female_Adult_13', at: [-38.75, -88.45], look: [-39.4, -87.2], clip: 'idle', wear: S(WINE, CREAM, 'black'), height: 0.97 }] },
  { id: 'under the maples', people: [
    { head: 'Male_Adult_06', at: [14.55, -170.2], look: [15.4, -171.1], clip: 'phone', holds: 'phone', wear: J(NAVY, GREY, GOLD, GREEN, 'light'), height: 1.02 },
    { head: 'Male_Adult_17', at: [15.6, -170.95], look: [14.7, -170.3], clip: 'talk', wear: J(OLIVE, SAND, SAND, INK, 'dark'), height: 0.99 }] },
];
export const SPOTS = GROUPS.map((g) => [g.people.reduce((s, p) => s + p.at[0], 0) / g.people.length, g.people.reduce((s, p) => s + p.at[1], 0) / g.people.length]);
