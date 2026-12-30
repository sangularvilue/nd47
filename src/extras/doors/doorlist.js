import { baseOf } from '../../terrain.js';
// The portals of doors.js that open as somebody comes near, one line each: building, place (plan metres, within 1.5 m), then what is out of the ordinary.
//   level, out: height of the threshold and the way the door looks; the ground behind the wall is taken down under it before anything is laid (levelDoors below)
//   shut: why the door stays shut     side: how far the vestibule reaches beyond the opening (0.35), and deep: how far back it runs (2.8)     porch: piers of the hall's own stand close before it
export const DOORS = [
  [3184210, -22.8, 146.4], // Lewis Hall, modern
  [16058808, 802.2, -451.5, { level: 2.081, out: [0.002, -1.000] }], // Irish Athletic Center, modernGrand
  [16058808, 802.2, -493.8], // Irish Athletic Center, modernGrand
  [16075454, 422.4, 78.0], // Knott Hall, modernGrand
  [16075454, 472.5, 66.1], // Knott Hall, modernGrand
  [16075454, 482.3, -1.1], // Knott Hall, modern
  [16108939, 384.9, -636.8, { shut: 'a wall runs 1.1 m behind it' }], // O'Neill Hall, gothic
  [16109833, 375.3, -54.4, { shut: 'a stair of the Library lies behind it' }], // Hesburgh Library, modern
  [16109833, 376.8, -86.2], // Hesburgh Library, modern
  [16109833, 416.2, -20.8], // Hesburgh Library, modern
  [16109833, 421.6, -20.6], // Hesburgh Library, modern
  [16109833, 465.2, -34.1], // Hesburgh Library, modern
  [16109833, 467.3, -79.2], // Hesburgh Library, modern
  [16109833, 467.6, -85.6], // Hesburgh Library, modern
  [16131680, -13.8, 16.0, { side: 0.2, level: 0.82, out: [-0.041, 0.999] }], // Main Building, sash
  [16131680, 66.2, 6.8, { level: 1.09, out: [0.999, 0.041] }], // Main Building, sash
  [16135449, 128.3, -98.0, { shut: 'its corner is too close, and its wall is drawn elsewhere' }], // LaFortune Student Center, sash
  [16135456, 122.2, -185.1, { shut: 'its wall is drawn by godquad.js' }], // Crowley Hall of Music, sash
  [16148836, 309.2, -27.5, { level: 1.393, out: [-0.999, -0.049] }], // Geddes Hall, gothicGrand
  [16149571, -47.4, -557.0], // Morris Inn, gothic
  [16159493, -22.3, 68.6], // Remick Family Hall, sash
  [16160222, -68.4, -10.5], // Presbytery, sash
  [16214779, 153.6, 34.5], // Zahm Hall, gothic
  [16214779, 166.8, 64.3], // Zahm Hall, gothic
  [16217291, -327.0, -570.6, { level: -0.800, out: [-0.999, -0.047] }], // Duncan Hall, modernGrand
  [16379759, 597.3, -134.0, { level: 2.549, out: [-0.999, -0.036] }], // Pasquerilla Center, gothicGrand
  [16379759, 675.9, -136.3], // Pasquerilla Center, gothic
  [16379762, 601.5, -199.6], // Jordan Hall of Science, gothicGrand
  [16379762, 612.7, -199.3], // Jordan Hall of Science, gothicGrand
  [16379762, 646.2, -252.1], // Jordan Hall of Science, gothicGrand
  [16379762, 647.8, -274.4], // Jordan Hall of Science, gothicGrand
  [16379762, 648.4, -287.4], // Jordan Hall of Science, gothicGrand
  [16412013, 30.5, 225.4], // Sara Bea Learning Center, gothic
  [16412015, 81.8, 133.8, { level: 1.065, out: [-0.999, -0.038] }], // Saint Liam Hall, gothicGrand
  [16461612, 722.1, -363.4, { level: 1.675, out: [0.046, -0.999] }], // Rolfs Sports Recreation Center, modern
  [16476186, -132.1, -409.5], // Dillon Hall, gothic
  [16476186, -102.2, -385.3], // Dillon Hall, gothic
  [16476186, -95.6, -352.3], // Dillon Hall, gothic
  [16476186, -70.4, -421.1], // Dillon Hall, gothic
  [43656200, 220.1, -503.8], // DeBartolo Hall, modernGrand
  [43656200, 221.2, -529.5], // DeBartolo Hall, modernGrand
  [43656200, 223.9, -451.2], // DeBartolo Hall, modernGrand
  [43656200, 228.8, -575.7], // DeBartolo Hall, modernGrand
  [43656200, 262.7, -571.7], // DeBartolo Hall, modernGrand
  [43656200, 268.1, -501.4], // DeBartolo Hall, modernGrand
  [43656200, 269.2, -528.1, { level: 1.541, out: [0.999, 0.041] }], // DeBartolo Hall, modernGrand
  [43656200, 283.3, -458.7, { level: 1.480, out: [0.999, 0.041] }], // DeBartolo Hall, modernGrand
  [43666502, 239.8, -732.8], // Mendoza College of Business, modern
  [43666502, 271.7, -723.5], // Mendoza College of Business, modern
  [71071152, -79.5, -683.0, { level: 1.167, out: [-0.025, 1.000] }], // Hammes Bookstore, gothic
  [71071152, -30.1, -715.2], // Hammes Bookstore, gothic
  [76158395, 353.8, -738.5, { level: 1.976, out: [-0.011, 1.000] }], // Legends of Notre Dame, modernGrand
  [76158404, -15.9, -714.3, { level: 1.475, out: [-0.999, -0.038] }], // Eck Visitors Center, gothic
  [76158404, -11.9, -702.5, { level: 1.480, out: [-0.999, -0.038] }], // Eck Visitors Center, gothic
  [76158404, 8.4, -683.6, { deep: 1.9, level: 1.483, out: [0.999, 0.038] }], // Eck Visitors Center, gothic
  [76235091, 132.9, -521.0], // McKenna Hall, modern
  [76235091, 137.9, -546.0], // McKenna Hall, modern
  [76235097, 157.3, -905.2], // DeBartolo Performing Arts Center, gothicGrand
  [76245786, -264.6, -560.6], // McGlinn Hall, modern
  [76245789, -398.6, -439.1], // Grojean Hall, gothic
  [76245802, -145.0, -554.4], // Keough Hall, modern
  [76245815, -100.2, -532.6, { level: 0.631, out: [0.999, 0.032] }], // Welsh Family Hall, modern
  [76245835, -149.8, -385.6, { level: 0.293, out: [1.000, 0.016] }], // South Dining Hall, gothicGrand
  [76245842, -216.8, -553.1], // O'Neill Hall, modern
  [76245853, -279.9, -360.5], // Coyle Hall, gothic
  [76245853, -269.1, -398.5], // Coyle Hall, gothic
  [76245857, -42.1, -424.0], // Alumni Hall, gothic
  [76245857, -16.0, -380.8], // Alumni Hall, gothic
  [76245857, -10.2, -347.8, { level: 0.491, out: [-0.036, 0.999] }], // Alumni Hall, gothic
  [147380432, 874.3, -1099.8], // Innovation Park, modern
  [152169657, 117.3, -240.9, { shut: 'it looks at the wall of Hayes-Healy 2.6 m away, and no walk goes there' }], // Hurley Hall, gothic
  [152169657, 171.3, -259.4], // Hurley Hall, gothicGrand
  [152170412, 239.3, 186.0], // North Dining Hall, modern
  [152170412, 241.0, 149.8], // North Dining Hall, modernGrand
  [152170412, 242.6, 113.5, { level: 0.539, out: [-0.999, -0.045] }], // North Dining Hall, modern
  [152170412, 281.9, 112.0, { level: 0.731, out: [0.045, -0.999] }], // North Dining Hall, modern
  [152170414, 416.1, 225.3], // Grace Hall, modern
  [152170414, 431.6, 198.7], // Grace Hall, modern
  [152170414, 459.8, 182.0], // Grace Hall, modern
  [152170415, 171.3, -51.4], // Cavanaugh Hall, gothic
  [152170417, 250.5, -4.6, { porch: true }], // Breen-Phillips Hall, gothicGrand
  [152170417, 256.3, 6.8], // Breen-Phillips Hall, gothic
  [152170418, 364.2, 198.7, { level: 0.220, out: [-0.047, 0.999] }], // Flanner Hall, modernGrand
  [152170418, 371.4, 189.5], // Flanner Hall, modernGrand
  [152170418, 387.9, 218.3], // Flanner Hall, modernGrand
  [152170424, 186.7, -239.9, { level: 1.146, out: [-1.000, 0.019] }], // Riley Hall of Art and Design, modern
  [152170424, 229.6, -249.4], // Riley Hall of Art and Design, modernGrand
  [152170433, 161.2, 146.6, { side: 0.12 }], // Keenan Hall, modern
  [152170433, 161.3, 144.5, { side: 0.12 }], // Keenan Hall, modern
  [152170433, 171.4, 106.2], // Keenan Hall, modern
  [152173957, -56.6, -603.4], // Ryan Hall, gothic
  [152173979, 246.3, 50.8, { level: 1.001, out: [-0.998, -0.062] }], // Farley Hall, gothic
  [152173979, 255.4, 23.2], // Farley Hall, gothicGrand
  [152173982, -337.7, -285.4], // Lyons Hall, gothic
  [152173983, 497.2, -162.8], // Information Technology Center, modernGrand
  [152173983, 510.1, -133.4], // Information Technology Center, modernGrand
  [152173983, 512.9, -191.5], // Information Technology Center, modernGrand
  [152174002, -160.5, -259.1], // Badin Hall, sash
  [177182281, 1060.8, -352.0], // Eck Tennis Pavilion, modern
  [198929102, 727.1, -1054.6, { level: 2.345, out: [0.017, -1.000] }], // Compton Family Ice Arena, modern
  [198929102, 745.3, -987.4, { level: 2.414, out: [1.000, 0.017] }], // Compton Family Ice Arena, modern
  [198929103, 802.3, -334.4, { deep: 1.9 }], // Guglielmino Athletics Complex, gothicGrand
  [198929103, 849.6, -273.4], // Guglielmino Athletics Complex, gothicGrand
  [198929106, 892.7, -282.1, { level: 2.000, out: [0.009, -1.000] }], // Loftus Sports Center, modern
  [198929106, 920.1, -281.8, { level: 2.000, out: [0.009, -1.000] }], // Loftus Sports Center, modern
  [198929235, 788.6, 87.9], // Early Childhood Development Center, gothic
  [198932577, 295.8, -306.8], // O'Shaughnessy Hall, gothic
  [198932580, 295.3, -394.1], // Snite Museum, modernGrand
  [235217115, 198.2, 225.7, { level: 0.033, out: [-0.032, 0.999] }], // Haggar Hall, modernGrand
  [236663808, 259.3, 418.4], // Hessert Laboratory for Aerospace Research, modern
  [236663810, 276.8, 467.0, { level: 0.278, out: [0.999, 0.044] }], // Multidisciplinary Engineering Research Building, modern
  [351695732, 237.6, -754.0], // Stayer Center for Executive Education, gothic
  [351695732, 279.2, -752.0, { level: 2.019, out: [-0.048, 0.999] }], // Stayer Center for Executive Education, gothic
  [397174211, 159.9, -802.7], // Jenkins-Nanovic Hall, gothic
  [397174211, 160.7, -820.1], // Jenkins-Nanovic Hall, gothic
  [448525478, 610.5, -23.6], // McCourtney Hall West, gothicGrand
  [448525478, 612.4, 74.2], // McCourtney Hall West, gothic
  [448525478, 619.0, 61.5], // McCourtney Hall West, gothic
  [448525478, 665.5, -22.3], // McCourtney Hall West, gothicGrand
  [448525478, 680.0, -18.5], // McCourtney Hall West, gothicGrand
  [594304555, -505.3, -293.0, { level: -5.357, out: [-0.998, -0.056] }], // West Lake Hall, modern
  [1210825305, 667.5, 79.3], // McCourtney Hall East, gothic
  [1210825305, 677.1, 59.3], // McCourtney Hall East, gothic
  [1210825305, 689.1, -18.5], // McCourtney Hall East, gothicGrand
  [1210825305, 695.8, 60.2], // McCourtney Hall East, gothic
  [1210825305, 700.0, 58.1], // McCourtney Hall East, gothicGrand
  [1210825305, 721.0, -22.7], // McCourtney Hall East, gothicGrand
  [4294967313, 598.6, -550.9], // Joyce Center, low lobby, modernGrand
  [16075176, 600.5, -427.7, { level: 2.156, out: [-0.982, -0.189] }], // Joyce Athletic Center, modern
  [16075176, 606.3, -528.9], // Joyce Athletic Center, modern
  [16075176, 607.5, -485.9], // Joyce Athletic Center, modern
  [16075176, 607.7, -601.0, { level: 2.115, out: [-0.746, -0.666] }], // Joyce Athletic Center, modern
  [16075176, 610.8, -409.0], // Joyce Athletic Center, modern
  [16075176, 708.2, -406.8], // Joyce Athletic Center, modern
  [4294967314, 720.1, -551.3, { level: 2.848, out: [0.979, 0.203] }], // Joyce Center, low lobby, modernGrand
];
export const find = (id, x, y) => DOORS.find((q) => q[0] === id && Math.hypot(q[1] - x, q[2] - y) < 1.5);
export const opens = (id, x, y) => { const q = find(id, x, y); return !!q && !q[3]?.shut; };
// The survey has the ground go on under a hall, here and there higher than its threshold: lowered under the vestibule. Before the ground is drawn; not on phones, where these doors stay shut.
export function levelDoors(TER, data) {
  if (TER.t && data) for (const q of ownOpenings(data, baseOf)) { const P = (u, d) => [q.x + q.t[0] * u + q.nx * d, q.y + q.t[1] * u + q.ny * d]; TER.t.flatten([P(-q.half - 1.6, q.late ? 0.8 : 0), P(q.half + 1.6, q.late ? 0.8 : 0), P(q.half + 1.6, -4.6), P(-q.half - 1.6, -4.6)], q.base + q.up - 0.12); }
  if (TER.t) for (const [, x, y, o] of DOORS) if (o?.level != null) { const [nx, ny] = o.out, P = (u, d) => [x - ny * u + nx * d, y + nx * u + ny * d]; TER.t.flatten([P(-3.4, 0), P(3.4, 0), P(3.4, -5), P(-3.4, -5)], o.level - 0.08); }
}
// The doors that halls draw for themselves and that open (cut out of the finished drawing, cutout.js): building, place as in the list of doors, then in the wall's own metres from there
//   the leaves from .. to along the wall, from .. to over the foot of the hall, their plane before (+) or behind the place; the lower edge lies above the sill and the ground outside
//   n: number of leaves (2)     back: how deep behind the leaves the room begins (0.06), where the wall stands behind them     clear: a band drawn across the leaves by mistake goes, from this far before them
//   plain: a front of world.js' own, drawn after all halls     late: drawn by extras/crossroads.js, which leaves the leaves out itself
//   front: a landing of the hall's own ends at its wall, the floor before the leaves reaches out to it     recess: how far outlines across the way are cut before the leaves
export const OWN = [
  [594247407, 535.19, 158.19, -0.8, 0.8, 0.72, 2.62, -0.4], [594247410, 526.54, 33.63, -0.95, 0.95, 0.4, 2.42, -0.52], // Dunne, Flaherty
  [76245805, 78.25, -480.30, -0.95, 0.95, 0.19, 2.35, -0.02], [76245805, 79.04, -344.15, -1.0, 1.0, 0.94, 3.24, -0.02, { front: 0.8 }], // Law School, west and north
  [76245813, 147.64, -342.63, -1.3, 1.3, 0.13, 2.35, -0.02], [76245813, 199.56, -340.63, -0.95, 0.95, 0.09, 2.2, -0.01], // Cushing
  [76245833, 149.44, -415.76, -0.75, 0.75, 0.19, 2.49, 0, { n: 1 }], [76245833, 194.52, -414.41, -0.75, 0.75, 0.2, 2.49, 0, { n: 1 }], // Fitzpatrick
  [76245835, -188.36, -361.94, -1.24, 1.24, 0.42, 2.3, 0], [76245835, -184.31, -361.87, -1.24, 1.24, 0.42, 2.3, 0], [76245835, -192.41, -362.0, -1.24, 1.24, 0.42, 2.3, 0], // South Dining Hall
  [152169664, 138.39, -217.25, 1.35, 2.35, 0.52, 2.6, 0], // Hayes-Healy: the doorway beside its planter
  [152170423, 178.33, -141.94, -1.34, 1.34, 0.64, 2.9, 0], [152170423, 181.11, -200.07, -1.34, 1.34, 0.64, 2.9, 0], // Nieuwland
  [152173956, -225.18, -233.66, -0.65, 0.36, 0.22, 2.05, 0.03, { n: 1 }], [152173956, -210.29, -224.81, -0.5, 0.5, 0.64, 2.45, 0.03, { n: 1 }], // Howard
  [152173969, 365.28, -287.94, -1.0, 1.0, 0.26, 2.36, -0.02], // Decio
  [152173977, -278.71, -231.68, -0.82, 0.82, 2.64, 4.45, 0.01, { front: 0.8 }], // Morrissey
  [152173981, -118.29, -284.18, -0.95, 0.95, 0.25, 2.2, 0], [152173981, -120.49, -229.91, -0.95, 0.95, 0.29, 2.24, 0], // Coleman-Morse
  [198930069, -210.81, -175.98, -1.11, 1.09, 3.44, 6.42, -0.21], // Bond
  [198932575, 369.66, -230.08, -1.1, 1.1, 0.2, 2.6, 0.04, { clear: 0.05 }], // Malloy: the wall's stone band was drawn across the leaves
  [198932583, 288.17, -199.11, -1.2, 1.2, 0.37, 2.24, -0.01], [198932583, 287.87, -192.96, -1.18, 1.18, 0.39, 2.24, -0.01], // Stepan Chemistry
  [594678479, -61.56, 64.16, -0.95, 0.95, 0.46, 2.4, -0.01], // Carole Sandner
  [16109842, 478.75, -273.32, -0.84, 0.84, 0.27, 2.28, 0], // Galvin
  [16149571, 8.68, -462.95, -0.63, 0.62, 0.17, 2.35, -0.01], [16149571, 10.56, -533.59, -0.75, 0.75, 0.17, 2.35, -0.03], // Morris Inn
  [16435558, 344.23, 51.79, -0.97, 0.97, 0.49, 2.6, 0], // Siegfried
  [16460773, -62.31, -221.33, -0.7, 0.7, 1.8, 3.84, 0], [16460773, -61.37, -244.51, -0.7, 0.7, 1.8, 3.84, 0], [16460773, -63.29, -197.35, -0.7, 0.7, 1.8, 3.84, 0], // Walsh
  [16148836, 324.77, -39.16, -1.34, 1.34, 0.19, 2.63, -1.55, { recess: 1.6 }], // Geddes
  [152170426, 482.83, 116.17, -1.22, 1.22, 0.05, 2.08, -1.7, { recess: 1.75 }], [16568209, 342.04, 96.55, -1.22, 1.22, 0.07, 2.08, -1.7, { recess: 1.75 }], // Pasquerilla East, West
  [76245786, -263.62, -551.78, -1.05, 1.05, 0.1, 2.15, -0.53], [76245802, -144.05, -545.63, -1.05, 1.05, 0.13, 2.15, -0.53], [76245815, -96.41, -538.62, -1.05, 1.05, 0.17, 2.15, -0.53], [76245842, -215.92, -544.92, -1.05, 1.05, 0.19, 2.15, -0.53], // McGlinn, Keough, Welsh Family, O'Neill Family
  [76235096, 150.83, -602.16, -0.95, 0.95, 0.12, 2.35, -0.02], [76235096, 153.90, -642.92, -1.05, 1.05, 0.15, 2.44, -0.01], [76235096, 147.31, -597.45, -0.95, 0.95, 0.08, 2.3, -0.01], // Stinson-Remick
  [76235091, 85.79, -558.22, -1.35, 0.45, 0.09, 1.95, -0.01], [76235091, 78.52, -548.99, -1.35, 0.45, 0.02, 1.95, -0.01], // McKenna: two of its three leaves
  [76235097, 200.87, -879.61, -1.09, 1.08, 0.05, 2.35, -0.01], [76235097, 197.58, -879.77, -1.08, 1.09, 0.05, 2.35, -0.01], // DeBartolo Performing Arts Center
  [43666502, 223.01, -665.23, -1.45, 0.45, 0.1, 2.4, 0], // Mendoza
  [76245829, -365.62, -331.09, -2.13, -0.53, 3.77, 6.24, -0.9], [76245829, -365.62, -331.09, 0.53, 2.13, 3.77, 6.24, -0.9], // Rockne Memorial
  [594304557, -270.87, -161.10, -0.47, 0.46, 0.93, 2.95, 0.16, { n: 1, back: 0.3 }], // Log Chapel
  [152173969, 368.70, -353.66, -0.76, 0.76, 0.18, 2.42, 0.105, { plain: true }], // the plain glazed fronts of world.js: Decio,
  [16058814, 924.66, -548.62, -0.76, 0.76, 0.22, 2.42, 0.105, { plain: true }], // the soccer stadium,
  [198929102, 609.77, -1047.00, -0.76, 0.76, 0.18, 2.42, 0.105, { plain: true }], [76235099, 769.51, -530.73, -0.76, 0.76, 0.14, 2.42, 0.105, { plain: true }], [76235099, 769.60, -452.20, -0.76, 0.76, 0.14, 2.42, 0.105, { plain: true }], // Compton, Rolfs Aquatic Center
  [595094160, 107.49, -744.52, -0.7, 0.82, 0.16, 2.48, 0], [595094160, 153.89, -721.90, -0.7, 0.82, 0.14, 2.48, 0], // Hesburgh Center
  [986070416, 590.35, 235.27, -0.87, 0.87, 0.12, 2.08, 0], // Johnson Family
  [1458122198, 866.70, -379.90, -1.16, 1.16, -0.08, 2.64, -1.05, { recess: 1.1, back: 0.34 }], // Shields Family
  [76245789, -342.02, -369.87, -1.26, 1.26, 0.08, 2.4, 0, { recess: 0.95 }], // Grojean
  [448525478, 597.07, -8.87, -1.7, 0.54, 0.07, 2.38, -0.01], // McCourtney Hall West: two of its three leaves
  [16109829, 340.76, -204.39, -0.32, 1.16, 0.62, 3.1, 0], [16109829, 330.12, -204.95, -0.72, 0.76, 0.16, 2.56, 0], [16109829, 338.58, -179.61, -0.2, 1.28, 0.62, 3.1, 0], // Radiation Research
  [76158404, 10.71, -711.40, 0.12, 1.14, 0.22, 2.36, -0.01], // Eck Visitors Center: one of its four pairs
  [16108956, 303.15, -490.79, -0.95, 0.95, 0.18, 2.56, -1.4, { late: true, recess: 1.75 }], [16108956, 303.39, -528.89, -0.95, 0.95, 0.18, 2.56, -1.4, { late: true, recess: 1.4 }], [16108956, 313.58, -586.03, -0.95, 0.95, 0.18, 2.56, -1.4, { late: true, recess: 1.4 }], [16108956, 306.85, -440.92, -0.95, 0.95, 0.18, 2.56, -1.4, { late: true, recess: 1.4 }], [16108956, 312.66, -434.33, -0.95, 0.95, 0.18, 2.56, -1.4, { late: true, recess: 1.4 }], [16108956, 307.70, -579.81, -0.95, 0.95, 0.2, 2.56, -1.4, { late: true, recess: 1.4 }], // Duncan Student Center
  [16075175, 561.81, -545.85, -0.85, 0.85, 0.18, 2.56, -1.5, { late: true, recess: 1.5 }], [16075175, 561.37, -469.05, -0.85, 0.85, 0.18, 2.56, -1.5, { late: true, recess: 1.5 }], // Corbett
  [16108939, 422.17, -662.65, -0.95, 0.95, 0.18, 2.56, -1.7, { late: true, recess: 1.7 }], [16108939, 459.17, -662.20, -0.95, 0.95, 0.18, 2.56, -1.7, { late: true, recess: 1.7 }], // O'Neill, both ends of its south front
];
// what src/signature/openings.js wants to know of them
export function ownOpenings(data, baseOf) {
  return OWN.flatMap(([id, x, y, s0, s1, y0, y1, o, more]) => { const b = data.buildings.find((q) => q.id === id), d = (data.doors || []).find((q) => q[5] === id && Math.hypot(q[0] - x, q[1] - y) < 1); if (!b || !d) return []; const l = Math.hypot(d[2], d[3]), nx = d[2] / l, ny = d[3] / l, s = (s0 + s1) / 2;
    return [{ id, x: d[0] - ny * s + nx * o, y: d[1] + nx * s + ny * o, nx, ny, t: [-ny, nx], half: (s1 - s0) / 2, high: y1 - y0, up: y0, base: baseOf(b), own: true, cut: true, name: b.n, foot: 0, ...more }]; });
}
