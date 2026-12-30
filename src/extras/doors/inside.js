// What a visitor sees in the vestibule of a hall without rooms: its finish, and the view through the inner door. All of it assumed, by the kind and the age of the hall; no picture shows these rooms.
const OLD = /^(Main Building|Walsh|Howard|Morrissey|Lyons|Badin|Alumni|Dillon|Cavanaugh|Zahm|Breen-Phillips|Farley|Lewis|Bond|Cushing|Hurley|Haggar|Sorin|Coyle|Riley|Rockne|South Dining|Nieuwland|Law School|Presbytery|Saint Liam|O'Shaughnessy)\b/;
const DORM = /^(Walsh|Howard|Morrissey|Lyons|Badin|Alumni|Dillon|Cavanaugh|Zahm|Breen-Phillips|Farley|Lewis|Baumer|Dunne|Flaherty|Johnson|Ryan|Duncan|Welsh Family|McGlinn|Keough|O'Neill|Keenan|Stanford|Siegfried|Knott|Pasquerilla (East|West)|Sorin|Carroll|Grojean|Undergraduate)\b/;
const DINING = /Dining|Legends|Morris Inn/, OFFICE = /Grace|Flanner|Decio|Malloy|Bond|Presbytery|Eck Visitors|Coleman|Sandner|Saint Liam|Information|Hayes-Healy|McKenna|Main|Innovation/;
// views: [layer of the photographed rooms (materials.js, ROOMS), brightness; below nought: the other way round]. Layer + 8 stands nearer and to the right of the room's middle, + 16 to the left
const LOBBY = [6, 0.85], YBBOL = [6, -0.7], HALL = [5, 1.25], DIM = [5, -0.62], STAIR = [4, 0.75], RIATS = [4, -0.6], LOUNGE = [7, 0.7], EGNUOL = [7, -0.6], BOARD = [2, 0.7], DRAOB = [2, -0.6], RIGHT = [14, 0.8], THGIR = [14, -0.62], LEFT = [22, 0.72], TFEL = [22, -0.9];
// behind glass and grey neither the old stair (it stands in the corridor too) nor the panelled room; the sofas only where students live or meet
const MODERN = [LOBBY, RIGHT, TFEL, YBBOL, LEFT, THGIR], VIEWS = { modern: MODERN, centre: [LOUNGE, ...MODERN, EGNUOL], dorm: [LOUNGE, STAIR, HALL, DIM, RIATS, EGNUOL], teach: [LOBBY, BOARD, HALL, YBBOL, STAIR, DRAOB], dining: [BOARD, HALL, LOUNGE, DRAOB, DIM], office: [HALL, LOBBY, BOARD, DIM, RIATS, YBBOL] };
export const kindOf = (n = '') => (DORM.test(n) && !/Family Hall of|Student Center|^O'Neill Hall/.test(n) ? 'dorm' : DINING.test(n) ? 'dining' : OFFICE.test(n) ? 'office' : 'teach');
export const finishOf = (n = '') => (OLD.test(n) && !/Family Hall of/.test(n) ? 'tile' : kindOf(n) === 'dorm' || /^Log Chapel/.test(n) ? 'wood' : 'light');
const viewsOf = (n) => VIEWS[finishOf(n) !== 'light' ? kindOf(n) : /Student Center/.test(n) ? 'centre' : 'modern'];
// one view a door: of those suited to the hall the least used so far, among equals by a fixed number from its place. None that a door within near metres has already, and beside one another no two of one room
export function insides(doors, near = 60) {
  const done = [], used = new Map();
  for (const s of doors) { const k = Math.abs(Math.imul(Math.round(s.x * 7), 73856093) ^ Math.imul(Math.round(s.y * 7), 19349663)) % 997, l = viewsOf(s.name); let best = 1e9;
    l.forEach((c, i) => { let cost = (used.get(c) || 0) + ((k + i) % l.length) / 10; for (const d of done) { const m = Math.hypot(d.x - s.x, d.y - s.y); if (m < near && d.view === c) cost += 1e4 * (2 - m / near); else if (m < 20 && d.view[0] === c[0]) cost += 1e3; } if (cost < best) { best = cost; s.view = c; } });
    used.set(s.view, (used.get(s.view) || 0) + 1); s.finish = finishOf(s.name); done.push(s); }
}
