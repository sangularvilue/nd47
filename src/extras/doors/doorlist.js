// The portals of doors.js that open as somebody comes near, one line each: building, place (plan metres, within 1.5 m), then what is out of the ordinary.
//   level, out: height of the threshold and the way the door looks; the ground behind the wall is taken down under it before anything is laid (levelDoors below)
//   shut: why the door stays shut     side: how far the vestibule reaches beyond the opening (0.35)     porch: piers of the hall's own stand close before it
export const DOORS = [
  [3184210, -22.8, 146.4], // Lewis Hall, modern
  [16058808, 802.2, -451.5, { level: 2.081, out: [0.002, -1.000] }], // Irish Athletic Center, modernGrand
  [16058808, 802.2, -493.8], // Irish Athletic Center, modernGrand
  [16075454, 422.4, 78.0], // Knott Hall, modernGrand
  [16075454, 472.5, 66.1], // Knott Hall, modernGrand
  [16075454, 482.3, -1.1], // Knott Hall, modern
  [16108939, 384.9, -636.8, { shut: 'a wall runs 1.1 m behind it' }], // O'Neill Hall, gothic
  [16109833, 375.3, -54.4, { shut: 'the furnished Library lies behind it' }], // Hesburgh Library, modern
  [16109833, 376.8, -86.2, { shut: 'the furnished Library lies behind it' }], // Hesburgh Library, modern
  [16109833, 416.2, -20.8, { shut: 'the furnished Library lies behind it' }], // Hesburgh Library, modern
  [16109833, 421.6, -20.6, { shut: 'the furnished Library lies behind it' }], // Hesburgh Library, modern
  [16109833, 465.2, -34.1, { shut: 'the furnished Library lies behind it' }], // Hesburgh Library, modern
  [16109833, 467.3, -79.2, { shut: 'the furnished Library lies behind it' }], // Hesburgh Library, modern
  [16109833, 467.6, -85.6, { shut: 'the furnished Library lies behind it' }], // Hesburgh Library, modern
  [16131680, -13.8, 16.0, { shut: 'the great hall lies behind it' }], // Main Building, sash
  [16131680, 66.2, 6.8, { shut: 'the great hall lies behind it' }], // Main Building, sash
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
  [76158404, 8.4, -683.6, { shut: 'the wing is only 2.4 m deep there' }], // Eck Visitors Center, gothic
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
  [152169657, 117.3, -240.9, { shut: 'an inner corner of the walls stands 2 m behind it' }], // Hurley Hall, gothic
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
  [198929103, 802.3, -334.4, { shut: 'the wing is only 2.3 m deep there' }], // Guglielmino Athletics Complex, gothicGrand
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
  [665964202, 392.7, -884.8], // Walsh Family Hall of Architecture, sash
  [1210825305, 667.5, 79.3], // McCourtney Hall East, gothic
  [1210825305, 677.1, 59.3], // McCourtney Hall East, gothic
  [1210825305, 689.1, -18.5], // McCourtney Hall East, gothicGrand
  [1210825305, 695.8, 60.2], // McCourtney Hall East, gothic
  [1210825305, 700.0, 58.1], // McCourtney Hall East, gothicGrand
  [1210825305, 721.0, -22.7], // McCourtney Hall East, gothicGrand
  [4294967313, 598.6, -550.9], // Joyce Center, low lobby, modernGrand
  [4294967314, 720.1, -551.3, { level: 2.848, out: [0.979, 0.203] }], // Joyce Center, low lobby, modernGrand
];
export const find = (id, x, y) => DOORS.find((q) => q[0] === id && Math.hypot(q[1] - x, q[2] - y) < 1.5);
export const opens = (id, x, y) => { const q = find(id, x, y); return !!q && !q[3]?.shut; };
// The survey has the ground go on under a hall, here and there higher than its threshold: lowered under the vestibule. Before the ground is drawn; not on phones, where these doors stay shut.
export function levelDoors(TER) {
  if (TER.t) for (const [, x, y, o] of DOORS) if (o?.level != null) { const [nx, ny] = o.out, P = (u, d) => [x - ny * u + nx * d, y + nx * u + ny * d]; TER.t.flatten([P(-3.4, 0), P(3.4, 0), P(3.4, -5), P(-3.4, -5)], o.level - 0.08); }
}
