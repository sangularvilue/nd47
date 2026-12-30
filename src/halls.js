// What each building is made of: brick, roof, stone, gutters and window type, one line a building, by OpenStreetMap id. Only data; everybody may read it.
// Judged by eye from daylight pictures on tour.nd.edu/locations and residentiallife.nd.edu (none is shipped or copied), sunlit wall against sunlit stone in the same picture.
//   brick  mean colour of the wall, linear albedo. buildings.js and godquad.js tint the shared brick to it; the blend, joints and weather stay those of the shared brick
//   roof   [green, purple, lightness] of the slate, 0 to 1, 0 to 1, about 1; without it the aerial photograph decides (extras/roofs.js)
//   stone  linear albedo of sills, copings and frames; gutter 'copper' or dark metal
//   win    pair: two narrow many-paned sashes side by side, plain stone sill and lintel; sash: one of them; arch: sash under a brick or stone arch; mull: group of lights in a flush stone frame;
//          band: wide metal window in a stone frame, 1950s; case: plain punched casement; tall: two storeys of glass; none
//   frame  paint of the window frames, linear, by eye; without it the kit's own (windows.js). Near kits only
//   sure   0: no daylight picture seen, colour taken from halls of the same years
const T = {
  // yellow buff, up to the 1920s
  152173982: ['Lyons', [0.409, 0.307, 0.176], { frame: [0.250, 0.195, 0.115], roof: [0.16, 0.10, 1.25], gutter: 'copper', win: 'pair' }],
  152173956: ['Howard', [0.430, 0.312, 0.182], { frame: [0.070, 0.055, 0.045], roof: [0.12, 0.30, 1.05], gutter: 'copper', win: 'pair' }],
  152173977: ['Morrissey', [0.408, 0.291, 0.198], { frame: [0.050, 0.055, 0.045], roof: [0.08, 0.16, 1.1], gutter: 'copper', win: 'pair' }],
  152174002: ['Badin', [0.455, 0.350, 0.185], { frame: [0.045, 0.042, 0.040], win: 'sash', stone: [0.42, 0.37, 0.29] }],
  16460773: ['Walsh', [0.580, 0.460, 0.285], { frame: [0.20, 0.172, 0.135], roof: [0, 0.45, 1.5], win: 'pair' }],
  16518932: ['Sorin', [0.640, 0.520, 0.330], { win: 'sash' }],
  16135449: ['LaFortune', [0.660, 0.530, 0.335], { win: 'arch' }],
  16214784: ["St Edward's", [0.575, 0.445, 0.255], { win: 'arch' }],
  16137625: ['Washington Hall', [0.580, 0.450, 0.235], { win: 'arch' }],
  16131680: ['Main Building', [0.574, 0.490, 0.336], { win: 'arch' }],
  16131678: ['Basilica', [0.580, 0.440, 0.245], { win: 'arch' }],
  206874639: ['Carroll', [0.480, 0.395, 0.225], { win: 'sash' }],
  594304561: ['Old College', [0.365, 0.272, 0.144], { win: 'sash' }],
  16138828: ['Corby', [0.409, 0.307, 0.161], { win: 'arch', sure: 0 }], 16160222: ['Presbytery', [0.560, 0.445, 0.265], { win: 'arch' }], 206874642: ['Columba', [0.409, 0.307, 0.161], { win: 'sash', sure: 0 }],
  16135456: ['Crowley', [0.600, 0.490, 0.305], { win: 'arch', sure: 0 }], 594678480: ['Visitation', [0.500, 0.395, 0.235], { win: 'sash' }], 16159493: ['Remick Family', [0.560, 0.440, 0.260], { win: 'sash' }], 594678479: ['Sandner', [0.398, 0.282, 0.157], { win: 'case' }],
  // mixed brown buff with flashed bricks, 1930s and the gothic halls in their manner
  16476186: ['Dillon', [0.425, 0.312, 0.208], { roof: [0.10, 0.06, 1.55], win: 'mull' }], 76245857: ['Alumni', [0.425, 0.308, 0.198], { roof: [0.16, 0.04, 1.6], win: 'mull' }], 76245805: ['Law School', [0.375, 0.283, 0.186], { roof: [0.50, 0.17, 1.6], win: 'mull' }],
  76245813: ['Cushing', [0.336, 0.250, 0.154], { win: 'mull' }], 76245835: ['South Dining', [0.440, 0.240, 0.128], { win: 'arch' }], 76245829: ['Rockne', [0.380, 0.300, 0.174], { win: 'mull' }],
  152169657: ['Hurley', [0.336, 0.250, 0.154], { win: 'mull' }], 152169664: ['Hayes-Healy', [0.470, 0.330, 0.195], { win: 'mull' }], 76245833: ['Fitzpatrick', [0.350, 0.275, 0.170], { win: 'case' }],
  198932583: ['Stepan Chemistry', [0.370, 0.285, 0.185], { win: 'case' }], 152170423: ['Nieuwland', [0.355, 0.262, 0.172], { win: 'case' }], 198932575: ['Malloy', [0.385, 0.282, 0.172], { win: 'case' }], 152173969: ['Decio', [0.365, 0.282, 0.182], { win: 'case' }], 152170424: ['Riley', [0.385, 0.315, 0.215], { win: 'case' }],
  152170415: ['Cavanaugh', [0.343, 0.254, 0.168], { win: 'pair' }], 16214779: ['Zahm', [0.318, 0.262, 0.198], { frame: [0.085, 0.082, 0.062], win: 'pair' }], 152170417: ['Breen-Phillips', [0.387, 0.282, 0.181], { frame: [0.200, 0.165, 0.115], win: 'pair' }], 152173979: ['Farley', [0.325, 0.258, 0.172], { frame: [0.110, 0.100, 0.075], win: 'pair' }],
  198932577: ["O'Shaughnessy", [0.343, 0.261, 0.168], { win: 'mull' }], 198930069: ['Bond', [0.500, 0.465, 0.390], { win: 'arch', stone: [0.60, 0.57, 0.50] }], 595099291: ['Knights of Columbus', [0.343, 0.257, 0.161], { win: 'sash', sure: 0 }],
  // 1950s to 1990s: light buff, thin grey joints
  152170433: ['Keenan', [0.358, 0.282, 0.191], { frame: [0.500, 0.490, 0.450], win: 'band' }], 152170427: ['Stanford', [0.365, 0.272, 0.174], { frame: [0.500, 0.490, 0.450], win: 'band' }], 152170412: ['North Dining', [0.350, 0.262, 0.180], { win: 'case', sure: 0 }],
  3184210: ['Lewis', [0.400, 0.228, 0.110], { frame: [0.060, 0.055, 0.050], win: 'case', stone: [0.36, 0.36, 0.33] }], 3184211: ['Moreau', [0.365, 0.272, 0.154], { win: 'band' }],
  152170414: ['Grace', [0.312, 0.238, 0.160], { win: 'case' }], 152170418: ['Flanner', [0.312, 0.238, 0.160], { win: 'case' }], 235217117: ['Fire Station', [0.400, 0.300, 0.185], { win: 'case' }], 76235099: ['Rolfs Aquatic', [0.343, 0.265, 0.171], { win: 'case' }], 16461610: ['Ricci', [0.225, 0.205, 0.185], { win: 'none' }], 16109829: ['Radiation', [0.329, 0.265, 0.181], { win: 'case', sure: 0 }],
  152170426: ['Pasquerilla East', [0.344, 0.267, 0.193], { win: 'case' }], 16568209: ['Pasquerilla West', [0.345, 0.265, 0.188], { win: 'case' }], 16075454: ['Knott', [0.372, 0.300, 0.188], { frame: [0.110, 0.080, 0.050], win: 'case' }], 16435558: ['Siegfried', [0.367, 0.271, 0.194], { frame: [0.090, 0.065, 0.050], win: 'case' }],
  43656200: ['DeBartolo Hall', [0.392, 0.298, 0.226], { roof: [0.22, 0.03, 1.15], win: 'case' }], 76245802: ['Keough', [0.372, 0.273, 0.182], { frame: [0.270, 0.265, 0.250], win: 'case' }], 76245842: ["O'Neill Family", [0.362, 0.268, 0.192], { frame: [0.270, 0.260, 0.240], win: 'case' }],
  76245786: ['McGlinn', [0.354, 0.283, 0.204], { frame: [0.100, 0.095, 0.090], roof: [0.04, 0.24, 1.05], win: 'case' }], 76245815: ['Welsh Family', [0.350, 0.293, 0.218], { frame: [0.100, 0.090, 0.080], roof: [0.04, 0.12, 1.1], win: 'case' }],
  43666502: ['Mendoza', [0.409, 0.304, 0.178], { frame: [0.380, 0.340, 0.260], win: 'case' }], 152173981: ['Coleman-Morse', [0.335, 0.262, 0.182], { win: 'mull' }], 76158404: ['Eck Visitors', [0.380, 0.315, 0.204], { win: 'mull' }], 71071152: ['Bookstore', [0.365, 0.293, 0.198], { win: 'mull' }],
  152173957: ['Ryan', [0.385, 0.276, 0.186], { win: 'mull' }], 16217291: ['Duncan Hall', [0.405, 0.258, 0.150], { roof: [0.05, 0.05, 1.15], gutter: 'copper', win: 'case' }], 16149571: ['Morris Inn', [0.380, 0.279, 0.144], { win: 'pair' }],
  // since 2000: buff to pinkish brown, pale stone
  16379762: ['Jordan Science', [0.420, 0.280, 0.152], { roof: [0.18, 0.04, 0.9], win: 'mull' }], 76235096: ['Stinson-Remick', [0.387, 0.262, 0.168], { win: 'mull' }], 16148836: ['Geddes', [0.350, 0.243, 0.171], { roof: [0.10, 0.03, 1.2], win: 'mull' }],
  397174211: ['Jenkins-Nanovic', [0.358, 0.250, 0.168], { win: 'mull' }], 448525478: ['McCourtney West', [0.358, 0.243, 0.164], { roof: [0.03, 0.28, 0.9], win: 'mull' }], 1210825305: ['McCourtney East', [0.358, 0.243, 0.164], { win: 'mull' }],
  76235097: ['Performing Arts', [0.277, 0.232, 0.164], { roof: [0.24, 0.02, 1.1], win: 'mull' }], 198929102: ['Compton', [0.365, 0.256, 0.168], { win: 'tall' }], 16066088: ['Harris Track', [0.332, 0.211, 0.141], { win: 'case' }],
  16058808: ['Irish Athletic', [0.336, 0.261, 0.171], { win: 'tall' }], 198929103: ['Guglielmino', [0.405, 0.279, 0.148], { roof: [0.05, 0, 0.8], win: 'mull' }], 16075175: ['Corbett', [0.358, 0.254, 0.171], { win: 'mull' }], 16108956: ['Duncan Student Center', [0.365, 0.254, 0.157], { win: 'mull' }], 16108939: ["O'Neill", [0.350, 0.254, 0.171], { win: 'mull' }],
  726163744: ['Baumer', [0.372, 0.270, 0.184], { frame: [0.070, 0.068, 0.052], roof: [0.05, 0.05, 1.2], win: 'pair' }], 594247407: ['Dunne', [0.395, 0.272, 0.182], { frame: [0.070, 0.068, 0.052], roof: [0.04, 0.06, 1.2], win: 'pair' }], 594247410: ['Flaherty', [0.375, 0.264, 0.178], { frame: [0.070, 0.068, 0.052], roof: [0.05, 0.05, 1.2], win: 'pair' }],
  1458122198: ['Shields Family', [0.400, 0.282, 0.186], { frame: [0.070, 0.068, 0.052], win: 'pair', sure: 0 }], 986070416: ['Johnson Family', [0.366, 0.264, 0.192], { frame: [0.070, 0.068, 0.052], roof: [0.05, 0.05, 1.2], win: 'pair' }], 1152230781: ['Graham Family', [0.395, 0.280, 0.180], { win: 'pair' }], 76245789: ['Grojean', [0.400, 0.282, 0.172], { win: 'pair' }], 76245853: ['Coyle', [0.400, 0.282, 0.172], { win: 'pair' }],
  665964202: ['Walsh Family', [0.423, 0.325, 0.178], { roof: [0.55, 0, 0.95], win: 'arch' }], 351695732: ['Stayer', [0.365, 0.272, 0.171], { win: 'mull', sure: 0 }], 76235091: ['McKenna', [0.358, 0.257, 0.171], { win: 'mull', sure: 0 }], 1144488451: ['Raclin Murphy', [0.358, 0.268, 0.178], { win: 'case', sure: 0 }],
};
export const HALLS = Object.fromEntries(Object.entries(T).map(([id, [name, brick, o]]) => [id, { name, brick, roof: null, stone: null, gutter: 'dark', win: null, sure: 1, ...o }]));
// brick with a wide spread from one to the next, dark ones in runs, as their pages show it (tour.nd.edu, residentiallife.nd.edu). Howard, Lyons, Morrissey, Zahm and the halls of the fifties are even and stay with 'south'
export const MOTTLED = [16476186, 76245857, 76245805, 3184210, 16075454, 16435558, 152170426, 16568209, 76245802, 76245786, 76245815, 726163744, 594247407, 594247410, 986070416, 1458122198, 1152230781, 76245789, 76245853, 76245842, 16108939];
// campus buildings that are not listed: between the light buff of the 1950s and the blends of the 2000s
export const OTHER = [0.343, 0.265, 0.171];
// mean of the shared mixes (MIXES in extras/walls.js), as drawn before any tint
const MEAN = { south: [0.396, 0.324, 0.244], buff: [0.568, 0.462, 0.292] };
/** What to multiply the shared brick with, so that its mean becomes this building's */
export const brickTint = (id, mix = 'south') => (HALLS[id]?.brick || OTHER).map((c, i) => c / MEAN[mix][i]);
