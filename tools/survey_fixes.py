"""Corrections to the fitted survey, for buildings the 2017 lidar cannot describe or the automatic fit got wrong.

    python3 tools/survey_fixes.py [bpts.pkl]     rewrite data/campus.json (running it twice changes nothing)

build_campus.py applies the same tables at the end of a full rebuild. Each entry names its source; nothing here is a guess unless it says
"assumed". Wings are given in the building's own frame (fit_roofs.dominant_angle):
    (u0, u1, v0, v1, eave, kind 0 flat | 1 gable | 2 hip, rise, height where a hip is cut flat or 0, ridge across, roof colour)
rise is measured over half the narrower side (hip) or half the span (gable). Roof colours: median of USDA NAIP 2022 inside the wing.
"""
import numpy as np
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit_roofs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LYONS, MORRISSEY, BADIN, HOWARD, WALSH = 152173982, 152173977, 152174002, 152173956, 16460773
LYONS_ARCH = LYONS + 2 ** 32                    # the oblique block of Lyons is a record of its own, since a record has one direction; same low bits, so the same brick

NAMES = {'Morissey Hall': 'Morrissey Hall'}     # misspelt in OpenStreetMap; morrissey.nd.edu
NAMED = {1458122198: 'Shields Family Hall', 16066088: 'Harris Family Track and Field'}  # nameless in OpenStreetMap; facilities.nd.edu, tour.nd.edu. Height and storeys of Shields: nothing published, left as they were

HALLS = (198929106, 177182281)                  # sports halls: bumps on their roofs are ventilators, not dormers

# storeys above ground; src/buildings.js divides the main wing's eave by it where that gives a believable storey
LEVELS = {
    76245802: 4, 76245842: 4, 76245786: 4, 76245815: 4,                         # Keough, O'Neill, McGlinn, Welsh Family: four rows of windows, as in the bays of src/signature/easthalls.js
    152170414: 11, 152170418: 11,                                               # Grace, Flanner: OpenStreetMap building:levels
    16075454: 4, 16435558: 4, 152170426: 4, 16568209: 4, 152170433: 4, 152170427: 4,  # Knott, Siegfried, Pasquerilla E and W, Keenan, Stanford: residentiallife.nd.edu "Number of Floors"
    76235091: 4, 1144488451: 3, 76245853: 3,                                    # McKenna, Raclin Murphy, Coyle: facilities.nd.edu
}

# building id: (source of the shape as written to `src`, wings to leave out by centre or None for all, wings to put in, or one height for a flat roof over the outline)
SHAPE = {
    # Irish Athletic Center, built 2019. Outline OSM; hall and side blocks NAIP 2022; heights from their shadows there (+-12 %)
    16058808: ('manual', None, [(809.6, 874.5, -532.1, -406.6, 22.7, 0, 0, 0, 0, 'e4dfd3'), (795.5, 809.6, -453.5, -406.6, 10.0, 0, 0, 0, 0, 'e8e2d7'), (795.5, 809.6, -532.1, -495.8, 10.0, 0, 0, 0, 0, 'e5e0d3')]),
    # Walsh Family Hall of Architecture, built 2018. Hips NAIP 2022, eave 14.3 from the shadow; pitch, and the flat part level with the eave, assumed
    665964202: ('manual', None, [(324.9, 385.5, -891.0, -871.1, 14.3, 2, 5.0, 0, 0, '898d90'), (373.7, 385.5, -930.8, -881.0, 14.3, 2, 3.0, 0, 1, '939998'), (328.5, 385.4, -895.1, -891.0, 14.3, 0, 0, 0, 0, '828486'),
                           (350.0, 373.7, -933.5, -895.1, 14.3, 0, 0, 0, 0, 'c2bfb5'), (344.7, 350.0, -926.1, -920.0, 14.3, 0, 0, 0, 0, '7b7e81'), (346.3, 350.0, -936.0, -926.1, 14.3, 0, 0, 0, 0, '78787d'), (309.0, 322.7, -901.8, -878.2, 10.0, 0, 0, 0, 0, '94989a'), (322.7, 324.9, -891.0, -884.2, 10.0, 0, 0, 0, 0, '7f828a')]),
    # McKenna Hall, rebuilt 2020. Hipped blocks round two flat courts with a flat bar between, NAIP 2022; eave 12 and bar 15 from the shadows; pitch assumed so that the hips end level with the bar
    76235091: ('manual', None, [(50.2, 84.0, -559.5, -529.5, 12.0, 2, 5.3, 15.0, 0, '9e9a97'), (80.0, 109.7, -559.5, -530.5, 12.0, 2, 5.2, 15.0, 0, 'b3afa5'), (50.2, 63.8, -562.5, -527.1, 12.0, 2, 2.4, 0, 1, '777a7e'), (97.5, 109.7, -562.4, -527.1, 12.0, 2, 2.2, 0, 1, '797d7f'), (76.0, 88.2, -563.0, -527.9, 15.0, 0, 0, 0, 0, 'bfb9ae')]),
    # Raclin Murphy Museum of Art, built 2023. Hipped ring round a flat middle NAIP 2022; eave 12 from the shadow; pitch assumed
    1144488451: ('manual', None, [(313.5, 352.6, -1043.2, -992.2, 12.0, 2, 9.8, 16.4, 0, 'c4cacb')]),
    # Remick Family Hall. Outline OSM, hipped L NAIP 2022, eave, crown and flat south end 3DEP lidar 2017
    16159493: ('lidar', None, [(-21.2, -6.8, 65.4, 117.0, 8.5, 2, 9.0, 12.2, 1, '74767c'), (-39.3, -6.8, 102.4, 117.0, 8.5, 2, 9.0, 12.0, 0, '75787e'), (-21.1, -8.5, 51.3, 65.4, 12.2, 0, 0, 0, 0, 'b9b6aa'), (-19.3, -10.5, 45.5, 51.3, 12.2, 0, 0, 0, 0, '888a89'), (-24.8, -21.2, 71.0, 80.5, 8.5, 0, 0, 0, 0, '717575')]),
    # Coyle Hall, finished after every open aerial survey: the 2017 lidar here shows the hall it replaced and the trees around it. Outline OSM, three storeys facilities.nd.edu; roof shape unknown, drawn flat
    76245853: ('unknown', None, 12.5),
    # From here on 3DEP lidar 2017 throughout, wings read off the height grid where the automatic fit went wrong
    # Loftus Sports Center: one low-pitched hall, sloping bays along both sides, low blocks at the ends
    198929106: ('lidar', None, [(858.4, 995.2, -278.6, -229.4, 12.6, 1, 6.0, 0, 0, 'b4afaa'), (858.6, 995.0, -290.0, -267.2, 4.9, 1, 7.2, 0, 0, 'b4b0aa'), (858.6, 995.0, -240.8, -217.9, 4.9, 1, 7.2, 0, 0, '908f8e'), (847.1, 858.4, -278.6, -229.5, 7.1, 0, 0, 0, 0, 'aba8a3'), (995.2, 1006.1, -278.7, -229.3, 7.6, 0, 0, 0, 0, 'aeaaa3')]),
    # Eck Tennis Pavilion: a single hip
    177182281: ('lidar', None, [(1016.2, 1098.2, -365.7, -312.4, 8.4, 2, 8.2, 0, 0, 'b9b5af')]),
    # Ricci Band Rehearsal Hall: the roof climbs from a 3 m eave in the north to a level top, flat block to the south
    16461610: ('lidar', None, [(667.6, 727.3, -236.4, -207.3, 3.0, 1, 5.2, 0, 0, '838383'), (667.5, 727.4, -236.4, -221.9, 8.6, 0, 0, 0, 0, '8e8e8d'), (672.3, 697.9, -260.3, -236.4, 4.0, 0, 0, 0, 0, 'c1b7ab')]),
    # Coleman Morse Center: pitched ranges round a flat middle
    # Coleman-Morse: lidar ridges 17.3 (not 16-16.6) on eaves 10.4; the two cross ranges end in gables to the west, the east range in gables to north and south, four lower gabled pavilions; the gabled entrance bays in the middle of the two fronts are drawn in src/signature/coleman.js
    152173981: ('lidar', None, [(-143.1, -132.3, -272.0, -231.5, 10.4, 1, 6.9, 0, 1, '656b71'), (-121.1, -110.7, -278.3, -225.7, 10.4, 1, 6.9, 0, 1, '4f5763'), (-143.1, -121.1, -237.7, -225.7, 10.4, 1, 6.9, 0, 0, '5e646f'), (-121.1, -116.0, -236.8, -226.6, 11.4, 1, 5.9, 0, 0, '5e646f'), (-143.1, -121.1, -278.3, -266.3, 10.4, 1, 6.9, 0, 0, '6d7176'), (-121.1, -116.0, -277.4, -267.2, 11.4, 1, 5.9, 0, 0, '6d7176'), (-150.9, -143.1, -236.7, -225.7, 6.9, 1, 6.6, 0, 0, '5e646f'), (-150.9, -143.1, -278.3, -266.7, 6.9, 1, 6.6, 0, 0, '6d7176'), (-110.7, -106.4, -278.3, -266.7, 6.9, 1, 6.6, 0, 0, '6d7176'), (-110.7, -106.4, -236.7, -225.7, 6.9, 1, 6.6, 0, 0, '6d7176'), (-132.3, -121.1, -267.0, -236.6, 12.8, 0, 0, 0, 0, '5d636d')]),
    # Law School: north part with its square tower and the entrance bay to the north, the link with the archway tower, south part round a court. Read off the height grid, a metre at a time
    76245805: ('lidar', None, [(58.6, 95, -358.6, -348.8, 13.0, 1, 4.8, 0, 0, '5e646f'), (64.8, 73.4, -353.6, -345.9, 12.2, 1, 3.4, 0, 1, '5e646f'), (61.8, 79.4, -388.2, -356, 13.0, 1, 9.0, 17.3, 1, '5e646f'), (69.4, 95, -397.8, -387.6, 13.0, 1, 4.2, 0, 0, '5e646f'), (94.8, 105.6, -421, -345.6, 13.0, 1, 6.6, 0, 1, '5e646f'), (85.6, 106.4, -420.6, -408.8, 13.0, 1, 5.6, 0, 0, '5e646f'), (90.3, 102.1, -446.9, -420.6, 11.2, 1, 6.9, 0, 1, '5e646f'), (90.3, 102.1, -462, -457.8, 11.2, 1, 7.4, 0, 1, '5e646f'), (66.1, 79.5, -511.3, -471.8, 13.0, 1, 8.0, 0, 1, '5e646f'), (93.9, 107.1, -511.3, -461.8, 13.0, 1, 9.5, 0, 1, '5e646f'), (62.2, 100.5, -477.9, -465.5, 13.0, 1, 8.5, 0, 0, '5e646f'), (107.1, 119.6, -472.6, -461.7, 11.2, 1, 5.2, 0, 0, '5e646f'), (72.5, 100.5, -501.9, -489.3, 13.0, 1, 7.2, 0, 0, '5e646f'), (62.2, 72.5, -506.4, -496.9, 13.0, 1, 5.4, 0, 0, '5e646f'),
                          (107.1, 119.6, -499.2, -489.2, 11.2, 1, 3.1, 0, 0, '5e646f'), (58.4, 69.4, -398.2, -387.9, 19.2, 0, 0, 0, 0, 'b8b5af'), (58.4, 61.8, -387.9, -382.8, 6.0, 0, 0, 0, 0, 'b8b5af'), (79.4, 94.8, -387.6, -358.6, 13, 0, 0, 0, 0, 'b8b5af'), (88.2, 92, -366.8, -362.5, 16.6, 0, 0, 0, 0, 'b8b5af'), (85.8, 89.6, -408.8, -397.8, 5.8, 0, 0, 0, 0, 'b8b5af'), (89.6, 94.8, -408.8, -397.8, 13.2, 0, 0, 0, 0, 'b8b5af'), (102.1, 107, -439.5, -431, 6.0, 0, 0, 0, 0, 'b8b5af'), (90.2, 102, -457.8, -446.9, 19.4, 0, 0, 0, 0, 'b8b5af'), (76, 96.5, -491.5, -475.2, 17, 0, 0, 0, 0, 'b8b5af'), (90, 94, -466, -461.4, 14, 0, 0, 0, 0, 'b8b5af'), (107.1, 118.6, -489.2, -472.6, 5.9, 0, 0, 0, 0, 'b8b5af'), (63.8, 66.1, -487.2, -481, 13, 0, 0, 0, 0, 'b8b5af')]),
    # South Dining Hall: two long halls, gabled block between them in the north, kitchens, low range and taller centre in the south
    76245835: ('lidar', None, [(-226.9, -210.0, -410.4, -352.5, 11.6, 0, 0, 0, 0, '5b626d'), (-175.1, -157.1, -410.4, -352.0, 11.6, 0, 0, 0, 0, '5c636e'), (-206.0, -182.0, -370.0, -357.0, 10.0, 1, 6.2, 0, 0, '6e7276'), (-204.0, -182.0, -357.0, -352.9, 3.0, 0, 0, 0, 0, '424d5b'),
                          (-210.0, -175.1, -383.0, -366.0, 8.5, 0, 0, 0, 0, '73777d'), (-210.0, -206.0, -366.0, -354.9, 9.6, 0, 0, 0, 0, '5d646a'), (-182.0, -175.1, -366.0, -354.7, 9.6, 0, 0, 0, 0, '5d626e'), (-210.0, -175.1, -403.0, -383.0, 8.2, 0, 0, 0, 0, 'bcbbb5'), (-206.0, -175.1, -415.8, -403.0, 5.3, 0, 0, 0, 0, 'b2b1ad'), (-210.0, -206.0, -412.0, -403.0, 9.0, 0, 0, 0, 0, 'b8b5af'),
                          (-226.8, -206.0, -420.9, -410.4, 9.2, 0, 0, 0, 0, '646971'), (-181.0, -156.6, -421.6, -410.4, 9.2, 0, 0, 0, 0, '626871'), (-206.0, -181.0, -425.3, -415.8, 14.2, 0, 0, 0, 0, '6d727a')]),
    # Hammes Mowbray Hall: one long gable, a cross gable, an oriel gable in the south, one-storey range along the north
    16356042: ('lidar', None, [(337.4, 388.4, 284.5, 303.4, 14.0, 1, 9.2, 0, 0, '70757b'), (355.4, 367.8, 281.6, 304.8, 15.3, 1, 6.9, 0, 1, '6c717a'), (343.9, 349.4, 283.3, 290.0, 15.3, 1, 2.8, 0, 1, '6c717a'), (334.7, 337.4, 292.2, 303.4, 16.0, 0, 0, 0, 0, '666c75'), (388.4, 390.0, 298.0, 303.4, 15.5, 0, 0, 0, 0, '676d76'),
                              (358.7, 364.9, 279.4, 281.6, 5.0, 0, 0, 0, 0, '818488'), (337.4, 387.8, 303.4, 311.1, 4.45, 0, 0, 0, 0, '636a73'), (355.8, 366.9, 311.1, 313.9, 5.0, 0, 0, 0, 0, '686e78'), (383.6, 387.9, 311.1, 315.0, 2.8, 0, 0, 0, 0, '727378')]),
    # Log Chapel, 1906: a gable; the south side is under trees and taken like the north. Its log walls are in src/signature.js
    594304557: ('lidar', None, [(-326.1, -315.0, 5.7, 12.5, 4.5, 1, 2.3, 0, 0, '4d565b')]),
    # Track stand: rear block 11.3 m to its top, team building 5.9 m (lidar 2017, while it was being built). The raked seats are in src/signature.js
    16066088: ('box', None, [(781.4, 785.2, -957.0, -894.4, 10.35, 0, 0, 0, 0, 'e1ded3'), (781.4, 795.6, -1001.9, -957.0, 5.9, 0, 0, 0, 0, 'e3ded2'), (795.6, 819.2, -1001.9, -989.5, 5.9, 0, 0, 0, 0, 'e3ded2')]),
    # Baumer Hall, built 2019. Plan of the roofs NAIP 2022; flat-topped bays 15.5 and low east end 9 from their shadows (+-15 %); 13.5 m eaves and 45 degree roofs assumed
    726163744: ('manual', None, [(-225.2, -211.3, -653.7, -601.8, 13.5, 1, 6.95, 0, 1, '72777b'), (-240.5, -214.0, -650.9, -638.4, 13.5, 1, 6.25, 0, 0, '73777a'), (-225.2, -218.3, -617.5, -605.5, 13.5, 1, 6.0, 0, 0, '72777b'), (-218.3, -179.7, -632.5, -619.0, 13.5, 1, 6.75, 0, 0, '73787d'),
                               (-210.6, -196.6, -622.6, -618.9, 15.5, 0, 0, 0, 0, 'c9c4b8'), (-210.6, -196.6, -632.6, -628.4, 15.5, 0, 0, 0, 0, 'c9c4b8'), (-195.3, -182.0, -665.9, -615.1, 13.5, 1, 6.65, 0, 1, '72787d'), (-195.3, -171.9, -660.5, -648.7, 13.5, 1, 5.9, 0, 0, '767981'), (-171.9, -164.7, -660.5, -648.7, 9.0, 0, 0, 0, 0, 'b9b3a6')]),
    # Johnson Family Hall, built 2020. As Baumer; heights of the low flat parts from how far the aerial shows them leaning (+-20 %), of the arcade in the court assumed
    986070416: ('manual', None, [(560.5, 571.9, 204.2, 225.7, 13.5, 1, 5.7, 0, 1, '797d82'), (566.2, 615.8, 212.0, 223.6, 13.5, 1, 5.8, 0, 0, '787c7f'), (602.2, 614.4, 172.4, 226.0, 13.5, 1, 6.1, 0, 1, '777a80'), (600.5, 623.4, 166.3, 178.5, 13.5, 1, 6.1, 0, 0, '7a7f84'),
                               (557.6, 571.9, 198.2, 204.2, 9.0, 0, 0, 0, 0, 'c9c4b8'), (561.0, 568.5, 196.6, 198.2, 9.0, 0, 0, 0, 0, 'c9c4b8'), (557.6, 560.5, 204.2, 212.0, 9.0, 0, 0, 0, 0, 'c9c4b8'), (558.6, 560.5, 214.5, 223.6, 10.0, 0, 0, 0, 0, 'c9c4b8'), (571.9, 602.2, 209.9, 212.0, 4.0, 0, 0, 0, 0, 'c9c4b8')]),
    # Keough, O'Neill, McGlinn, Welsh Family: one design. Gabled wings 11.9 m wide over the eaves, ridge 20.4, slope 49 degrees; link and stair bays with flat roofs, one-storey rooms on the court side.
    # The walls stand up to 2 m beside OpenStreetMap's outline; the automatic fit had flat strips along the wings and wrong end wings
    76245802: ('lidar', None, [(-205.09, -173.89, -521.63, -510.43, 13.95, 1, 6.45, 0, 0, '686d75'), (-179.49, -168.29, -551.93, -510.13, 13.95, 1, 6.45, 0, 1, '686d75'), (-161.84, -150.64, -584.23, -538.93, 13.95, 1, 6.45, 0, 1, '686d75'), (-186.79, -156.24, -584.43, -573.23, 13.95, 1, 6.45, 0, 0, '686d75'), (-168.29, -161.84, -548.33, -539.93, 14.15, 0, 0, 0, 0, 'b8b5af'), (-188.79, -179.49, -523.03, -521.63, 15.4, 0, 0, 0, 0, 'b8b5af'), (-170.49, -161.84, -573.23, -571.83, 15.4, 0, 0, 0, 0, 'b8b5af'), (-184.59, -179.49, -551.93, -535.03, 4.4, 0, 0, 0, 0, 'b8b5af'), (-184.59, -171.79, -555.03, -551.93, 4.4, 0, 0, 0, 0, 'b8b5af'), (-171.79, -168.29, -554.63, -551.93, 15.4, 0, 0, 0, 0, 'b8b5af')]),
    76245842: ('lidar', None, [(-249.53, -238.33, -548.62, -489.32, 13.95, 1, 6.45, 0, 1, '686d75'), (-253.38, -234.28, -514.27, -503.07, 13.95, 1, 6.45, 0, 0, '686d75'), (-231.33, -220.13, -581.92, -535.82, 13.95, 1, 6.45, 0, 1, '686d75'), (-234.88, -203.58, -585.72, -574.52, 13.95, 1, 6.45, 0, 0, '686d75'), (-238.33, -231.33, -546.12, -537.32, 14.2, 0, 0, 0, 0, 'b8b5af'), (-220.13, -218.68, -574.52, -565.72, 15.4, 0, 0, 0, 0, 'b8b5af'), (-254.18, -249.53, -548.62, -532.32, 4.4, 0, 0, 0, 0, 'b8b5af'), (-252.58, -241.08, -551.82, -548.62, 4.4, 0, 0, 0, 0, 'b8b5af'), (-241.08, -237.88, -551.62, -548.62, 15.4, 0, 0, 0, 0, 'b8b5af')]),
    76245786: ('lidar', None, [(-323.8, -292.65, -523.47, -512.27, 13.95, 1, 6.45, 0, 0, '686d75'), (-298.25, -287.05, -553.07, -511.97, 13.95, 1, 6.45, 0, 1, '686d75'), (-280.6, -269.4, -586.07, -540.57, 13.95, 1, 6.45, 0, 1, '686d75'), (-305.3, -275.0, -586.07, -574.87, 13.95, 1, 6.45, 0, 0, '686d75'), (-287.05, -280.6, -550.47, -541.87, 14.1, 0, 0, 0, 0, 'b8b5af'), (-307.0, -298.25, -524.87, -523.47, 15.4, 0, 0, 0, 0, 'b8b5af'), (-289.2, -280.6, -574.87, -573.47, 15.4, 0, 0, 0, 0, 'b8b5af'), (-303.0, -298.25, -553.07, -536.27, 4.35, 0, 0, 0, 0, 'b8b5af'), (-302.6, -290.6, -556.37, -553.07, 4.35, 0, 0, 0, 0, 'b8b5af'), (-290.6, -287.05, -555.87, -553.07, 15.4, 0, 0, 0, 0, 'b8b5af')]),
    76245815: ('lidar', None, [(-128.4, -117.2, -547.14, -488.04, 13.95, 1, 6.45, 0, 1, '686d75'), (-132.35, -113.05, -512.59, -501.39, 13.95, 1, 6.45, 0, 0, '686d75'), (-110.1, -98.9, -580.24, -534.64, 13.95, 1, 6.45, 0, 1, '686d75'), (-113.55, -82.25, -584.29, -573.09, 13.95, 1, 6.45, 0, 0, '686d75'), (-117.2, -110.1, -544.34, -535.54, 14.15, 0, 0, 0, 0, 'b8b5af'), (-98.9, -97.45, -573.09, -564.34, 15.4, 0, 0, 0, 0, 'b8b5af'), (-133.35, -128.4, -547.14, -530.44, 4.35, 0, 0, 0, 0, 'b8b5af'), (-131.25, -119.95, -550.34, -547.14, 4.35, 0, 0, 0, 0, 'b8b5af'), (-119.95, -116.95, -550.14, -547.14, 15.4, 0, 0, 0, 0, 'b8b5af')]),
    # Saint Liam Hall: hipped wings cut off flat at 15.2 and 14.75, a gabled one across, low wing in the north-east
    16412015: ('lidar', None, [(87.75, 98.35, 106.38, 149.08, 11.7, 2, 6.0, 15.2, 1, '6d7279'), (85.35, 98.35, 106.38, 115.58, 11.7, 2, 5.2, 15.2, 0, '6d7279'), (79.35, 90.15, 144.88, 169.68, 11.9, 2, 5.9, 14.75, 1, '6c7177'), (78.35, 119.45, 144.78, 152.98, 11.0, 1, 4.6, 15.2, 0, '74787c'), (109.85, 119.15, 152.98, 158.58, 4.87, 0, 0, 0, 0, '616873')]),
    # Lyons Hall. Outline OSM, roofs 3DEP lidar 2017: eaves 13.2, slopes 50 degrees to a flat at 17.2; the west wall stands 1.8 m inside the outline, the north one 1.1
    LYONS: ('lidar', None, [(-353.6, -342.1, -269.0, -229.9, 13.2, 2, 6.9, 17.2, 1, 'b4afa6'), (-362.5, -334.8, -272.1, -260.1, 13.2, 2, 7.2, 17.2, 0, '838485'), (-366.6, -347.9, -232.9, -225.7, 13.2, 1, 4.4, 0, 0, '70777c'), (-370.0, -366.6, -233.2, -226.0, 3.4, 1, 5.4, 0, 0, '58636c'), (-374.0, -370.0, -234.6, -229.4, 2.0, 1, 2.9, 0, 0, '58636c'), (-370.0, -364.8, -235.8, -233.2, 1.9, 0, 0, 0, 0, '58636c'),  # the low chapel: ridges 8.8 and 4.9, lidar
                           
                            (-341.5, -334.9, -219.4, -213.8, 10.0, 1, 4.1, 0, 1, '6e7278'), (-334.9, -331.2, -219.4, -213.8, 10.0, 0, 0, 0, 0, '6e7278'), (-337.9, -331.2, -225.8, -219.0, 10.0, 1, 4.2, 0, 0, '636773')]),
    # Howard Hall, all from the lidar: eaves 9.2, slopes of 54 degrees to a flat at 13.65, cross gables (ridge 13.8) at both ends, tower roof 14.1 (parapets 16.0 and the raised corner 17.4 are in src/signature/howard.js); chapel in the
    # north-west (ridges 7.6 and 5.4), low gabled wing in the south-west (8.2) between two lean-to strips
    HOWARD: ('lidar', None, [(-233.9, -222.7, -267.5, -245.3, 9.2, 1, 7.84, 13.65, 1, '636971'), (-233.9, -222.7, -235.0, -212.1, 9.2, 1, 7.84, 13.65, 1, '636971'), (-234.05, -212.8, -215.6, -208.6, 9.2, 1, 4.6, 0, 0, '636971'), (-238.9, -228.0, -221.6, -214.9, 9.2, 1, 4.5, 0, 0, '636971'), (-237.6, -218.6, -271.0, -264.1, 9.2, 1, 4.6, 0, 0, '636971'),
                           (-234.0, -222.5, -245.7, -234.6, 14.1, 0, 0, 0, 0, '7d8287'), (-245.9, -237.6, -271.0, -264.1, 3.7, 1, 4.5, 0, 0, '636971'), (-245.9, -226.2, -274.7, -271.0, 3.6, 0, 0, 0, 0, '7d8287'), (-245.9, -233.9, -264.1, -261.8, 3.4, 0, 0, 0, 0, '7d8287'), (-218.6, -215.6, -271.0, -267.3, 6.6, 0, 0, 0, 0, '7d8287'), (-245.1, -241.7, -265.5, -261.75, 3.6, 1, 1.8, 0, 1, '636971'), (-240.6, -237.2, -265.5, -261.75, 3.6, 1, 1.8, 0, 1, '636971'),
                           (-243.4, -238.9, -221.6, -214.9, 3.0, 1, 4.6, 0, 0, '636971'), (-241.8, -238.4, -224.6, -218.2, 3.1, 1, 2.3, 0, 1, '636971'), (-238.4, -233.9, -223.8, -221.6, 3.3, 0, 0, 0, 0, '7d8287')]),
    # Morrissey Hall, all from the lidar: eaves 11.8, slopes of 53 degrees to a flat at 16.3 on every wing, a gable crossing each end of the side wings, tower roof 20.5 (parapet and turrets are in src/signature/morrissey.js).
    # What the automatic fit took for low blocks along the wings and before the tower are trees; the photographs show plain walls there. The walls stand up to 1.4 m east of OpenStreetMap's outline
    MORRISSEY: ('lidar', None, [(-316.0, -262.0, -221.2, -209.5, 11.8, 1, 7.9, 16.28, 0, '636971'), (-322.2, -310.0, -225.1, -206.1, 11.8, 1, 8.2, 16.3, 1, '636971'), (-268.4, -256.1, -225.1, -206.1, 11.8, 1, 8.2, 16.3, 1, '636971'),
                              (-322.2, -310.0, -209.8, -202.4, 11.8, 1, 4.9, 0, 0, '636971'), (-322.2, -310.0, -228.6, -221.4, 11.8, 1, 4.8, 0, 0, '636971'), (-268.4, -256.1, -209.8, -202.4, 11.8, 1, 4.9, 0, 0, '636971'), (-268.4, -256.1, -228.6, -221.4, 11.8, 1, 4.8, 0, 0, '636971'),
                              (-294.2, -283.9, -215.0, -189.9, 11.8, 1, 6.7, 16.3, 1, '636971'), (-294.6, -284.0, -221.4, -210.2, 20.5, 0, 0, 0, 0, '7d8287')]),
    # Walsh Hall, lidar: 12.4 x 70.4 m, 1.2 m west and south of the outline in OpenStreetMap; its bays and gables are in src/signature/walsh.js
    WALSH: ('lidar', None, [(-85.1, -72.7, -253.9, -183.5, 14.2, 2, 7.0, 20.35, 1, '6f6a72')]),
    # Badin Hall. Two mansard wings and a lower gabled middle (lidar 2017; the same is said of it in print). Chapel block of 2018 on the west: outline OSM, one storey assumed. Its east porch is in src/signature/badin.js
    BADIN: ('lidar', None, [(-191.2, -161.4, -239.6, -227.6, 10.5, 2, 13.3, 14.1, 0, '636870'), (-191.2, -161.4, -277.5, -265.6, 10.5, 2, 13.3, 14.1, 0, '5d636d'), (-183.7, -170.9, -266.0, -239.0, 10.5, 1, 3.1, 0, 1, '707278'), (-183.85, -170.75, -255.5, -249.5, 10.5, 1, 3.5, 0, 0, '707278'), (-197.6, -190.7, -257.7, -244.3, 5.0, 0, 0, 0, 0, '60646d'), (-190.7, -183.7, -256.5, -245.2, 5.0, 0, 0, 0, 0, '60646d')]),
}

# buildings of OpenStreetMap missing from the survey: id, name, kind, ground, height (median 3DEP lidar 2017), outline. Flat boxes without windows, as nothing more is on record.
# Left out: 473425016 and 473425020, whose heights are those of the trees above them
MISSING = [
    (76245825, 'Burke Maintenance Garage', 'university', 218.55, 3.0, [(-480.1, -331.3), (-455.2, -330.5), (-454.6, -348.2), (-467.0, -348.6), (-479.4, -349.1)]),
    (473425017, '', 'yes', 223.94, 3.5, [(832.1, 13.7), (832.1, 8.9), (824.7, 8.9), (824.6, 13.7)]),
    (473425018, '', 'yes', 224.06, 4.9, [(835.4, 22.6), (835.4, 31.1), (823.0, 31.1), (823.1, 22.5)]),
    (473425019, '', 'yes', 224.12, 4.0, [(866.4, 31.1), (879.6, 31.1), (879.6, 33.1), (882.7, 33.1), (882.7, 31.7), (893.2, 31.7), (893.2, 39.3), (882.7, 39.3), (882.7, 37.9), (880.0, 37.9), (880.0, 39.8), (868.9, 39.7), (868.9, 36.4), (866.4, 36.4)]),
    (473425021, '', 'yes', 224.14, 5.7, [(875.5, 13.6), (875.7, -5.0), (867.1, -5.2), (867.1, 1.3), (865.8, 1.3), (865.6, 13.5)]),
    (473425022, '', 'yes', 224.09, 3.7, [(880.4, -11.9), (868.6, -12.3), (869.1, -27.9), (877.9, -27.6), (877.7, -20.2), (880.7, -20.1)]),
    (473425023, '', 'yes', 224.1, 3.2, [(897.5, -22.7), (891.0, -22.9), (891.2, -29.1), (897.7, -28.9)]),
    (473425025, '', 'yes', 224.13, 6.6, [(835.4, -86.8), (835.3, -95.9), (824.2, -95.8), (824.3, -86.7), (827.3, -86.7), (827.4, -84.0), (831.8, -84.0), (831.7, -86.8)]),
]

# dormers seen in NAIP 2022 where there is no lidar: building, centre of the wing they stand on (own frame), places along it, how far in front of the ridge, width (assumed), top (assumed)
DORMERS = [(986070416, (608.3, 199.2), [205.7, 201.6, 190.2, 186.1, 182.4], 4.4, 2.0, 18.0)]

# Crowley Hall of Music, rear wing and link (drawn in src/extras/doors/masses.js): outline OSM; one flat roof 8.0 m over both, no steps, rim 5 cm higher (lidar 2017).
# assumed: the hall's own brick, plinth and a plain coping; no windows drawn, as no source shows the back

# doorways: building, x, y, 2 main | 1 | 0 assumed from a walk that ends there. Coordinates in the building's frame where the last value is True
DOORS = [
    # entrance nodes surveyed in OpenStreetMap that the automatic pass missed (left out: Galvin main and McCourtney East north, no fitted wall stands there)
    (16058808, 810.73, -470.04, 1), (16058808, 802.25, -493.85, 1), (16058808, 802.25, -451.47, 1),
    (43656200, 223.26, -503.74, 1), (43656200, 224.41, -529.35, 1), (43656200, 224.10, -455.69, 1),
    (1210825305, 703.23, 61.43, 1), (1210825305, 681.93, -20.73, 1), (198929106, 849.57, -272.17, 1),
    # not surveyed; a paved walk (OpenStreetMap, NAIP 2022) ends where the lidar of 2017 has a roof low over the ground. The kind of door is assumed: the plain one, not a main portal
    (594247410, 523.3, 33.4, 0),     # Flaherty: walk from the east ends at a porch 6 x 2.5 m, 4.3 m high, its ends 5.0
    (3184210, -22.9, 148.2, 0),      # Lewis: walks and a paved patch end at a flat roof 10 x 4.5 m, 3.6 m high, not in the outline and not drawn
    (76245786, -264.6, -560.0, 0),   # McGlinn: paving from the end of the walk into the corner, flat canopy 2.8 m
    (76245842, -217.1, -551.5, 0),   # O'Neill: the same
    (76245802, -145.0, -553.9, 0),   # Keough: the same design, paving faint in the picture
    # South Quad halls
    (MORRISSEY, -290.5, -222.7, 2, True),                                       # lidar bay in front of the tower; "off-center front door" magazine.nd.edu
    (LYONS, -342.1, -239.5, 0, True), (LYONS, -348.5, -272.1, 0, True),         # paved walks that end at the wall in NAIP 2022
    (BADIN, -171.1, -252.5, 2, True),                                           # front door behind the east porch: magazine.nd.edu, lidar
]


def record(b, fit, cols, src):
    """The same fields fit_building writes."""
    f2 = lambda v: round(float(v), 2); ms = []
    for o, col in zip(fit['m'], cols):
        c = fit_roofs.rot([[(o['u0'] + o['u1']) / 2, (o['v0'] + o['v1']) / 2]], -fit['ax'])[0]; hu, hv, turn = (o['u1'] - o['u0']) / 2, (o['v1'] - o['v0']) / 2, 0
        if o['t'] == 1: hu, hv, turn = hv, hu, 1
        ms.append([f2(c[0]), f2(c[1]), f2(hu), f2(hv), turn, f2(o['e']), o['k'], f2(o['r']), f2(o['cap']), col])
    b.update(ax=round(fit['ax'], 4), m=ms, w=[[f2(v) for v in w] for w in fit['w'] if w[4] < w[5] or not buried(w, ms, fit['ax'])], h=f2(fit['top']), src=src, err=0)
    b.pop('rf', None)


def buried(w, ms, ax):
    """A gable above the eaves of a pitched neighbour: there the two roofs run into each other and nothing stands."""
    L = math.hypot(w[2] - w[0], w[3] - w[1]); p = ((w[0] + w[2]) / 2 + (w[3] - w[1]) / L * .3, (w[1] + w[3]) / 2 - (w[2] - w[0]) / L * .3)
    return any(m[6] and inside(p, wing({'ax': ax}, m)[0]) for m in ms)


def finish(rows, ax):
    """fit_roofs.finish, keeping each wing's colour."""
    fit = fit_roofs.finish([(r[:4], (r[5], r[4], r[6], r[7], r[8])) for r in rows], ax, None, None, None); col = {tuple(r[:4]): r[9] for r in rows}
    return fit, [col[(o['u0'], o['u1'], o['v0'], o['v1'])] for o in fit['m']]


def shape(b, spec):
    src, drop, add = spec; ax = fit_roofs.dominant_angle(b['o']); rows = []
    if isinstance(add, float): fit = fit_roofs.fit(b['o'], b['hl'], [], (0, add, 0)); return record(b, fit, ['b9b2a6'] * len(fit['m']), src)
    for m in b['m'] if drop is not None else []:
        if any(abs(m[0] - x) + abs(m[1] - y) < .1 for x, y in drop): continue
        u, v = fit_roofs.rot([[m[0], m[1]]], ax)[0]; hu, hv = (m[3], m[2]) if m[4] else (m[2], m[3]); r = (u - hu, u + hu, v - hv, v + hv, m[5], m[6], m[7], m[8], m[4], m[9])
        if not any(max(abs(p - q) for p, q in zip(r[:4], a[:4])) < .1 for a in add): rows.append(r)
    record(b, *finish(rows + list(add), ax), src)


def lyons_arch(d, b):
    """The oblique block between the two halves of Lyons, with the archway (cut out in src/signature.js). Direction OSM; extent, eaves 13.9 and ridge 17.8 lidar (moved with the hall, whose outline lies 0.6 m west of the returns). Towards the lake OSM has the open porch in the outline."""
    d['buildings'] = [q for q in d['buildings'] if q['id'] != LYONS_ARCH]
    P = lambda u, v: tuple(fit_roofs.rot([[u, v]], -.0387)[0]); quad, lake = (P(-342.1, -229.8), P(-337.9, -225.7)), (P(-351.1, -224.6), P(-341.5, -214.1))
    ax = (math.atan2(quad[1][1] - quad[0][1], quad[1][0] - quad[0][0]) + math.atan2(lake[1][1] - lake[0][1], lake[1][0] - lake[0][0])) / 2
    (t0, a), (t1, a1), (s0, c), (s1, c1) = fit_roofs.rot([quad[0], quad[1], lake[0], lake[1]], ax); a, c = (a + a1) / 2, (c + c1) / 2
    c = a + 7.6; s1 = t0 + 11.5; rows = [(t0 - .6, t0 + 6.6, a - .45, c, 13.9, 1, 3.9, 0, 1, '707278'), (t0 - 7.5, t0 - .6, a - .4, c, 13.2, 1, 4.0, 0, 0, '70777c'), (t0 + 6.6, s1, a + .2, c, 10.0, 1, 4.3, 0, 0, '636773')]
    q = {k: b[k] for k in b if k != 'rf'}; ring = [(t0 - 3, a), (s1, a), (s1, c), (t0 - 3, c)]
    q.update(n='', id=LYONS_ARCH, o=[[round(float(x), 1) for x in p] for p in fit_roofs.rot(ring, -ax)], hl=[], a=round((s1 - t0 + 3) * (c - a))); q['c'] = [round(sum(p[i] for p in q['o']) / 4, 1) for i in (0, 1)]
    record(q, *finish(rows, ax), 'lidar')
    # leave out what stands inside the halls on either side
    halls = [wing(b, m) for m in b['m']]; keep = []
    for w in q['w']:
        L = math.hypot(w[2] - w[0], w[3] - w[1]); e = ((w[2] - w[0]) / L, (w[3] - w[1]) / L); n = (e[1], -e[0]); cut = {0., L}
        at = lambda s, o=.03: (w[0] + e[0] * s + n[0] * o, w[1] + e[1] * s + n[1] * o)
        for h, _ in halls:
            for i in range(4):
                s = cross(at(0), at(L), h[i], h[(i + 1) % 4])
                if s is not None: cut.add(s * L)
        cut = sorted(cut); run = []
        for s0, s1 in zip(cut, cut[1:]):
            if s1 - s0 < .08: continue
            z = max([e2 for h, e2 in halls if inside(at((s0 + s1) / 2), h)] or [0]); z = max(w[4], z - .3 if z else w[4])
            if z >= w[5] - .35: continue
            if run and abs(run[-1][1] - s0) < .1 and abs(run[-1][2] - z) < .05: run[-1][1] = s1
            else: run.append([s0, s1, z])
        whole = any(r[0] < .1 and r[1] > L - .1 for r in run)
        one = whole and len(run) == 1
        for s0, s1, z in run: keep.append([*at(s0, 0), *at(s1, 0), z, w[5], w[6] if one else 0])
        if whole and not one and w[6]: keep.append([*at(0, 0), *at(L, 0), w[5], w[5], w[6]])
    q['w'] = [[round(float(v), 2) for v in w] for w in keep]; d['buildings'].insert(d['buildings'].index(b) + 1, q)
    return q


def wing(b, m):
    c, s = math.cos(b['ax']), math.sin(b['ax']); u = (-s, c) if m[4] else (c, s); v = (-u[1], u[0])
    return [(m[0] + u[0] * i * m[2] + v[0] * j * m[3], m[1] + u[1] * i * m[2] + v[1] * j * m[3]) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], m[5]


def cross(a, b, c, d):
    r, s = (b[0] - a[0], b[1] - a[1]), (d[0] - c[0], d[1] - c[1]); k = r[0] * s[1] - r[1] * s[0]
    if abs(k) < 1e-9: return None
    t, u = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k
    return t if 0 < t < 1 and 0 <= u <= 1 else None


def inside(p, h): return all((h[(i + 1) % 4][0] - h[i][0]) * (p[1] - h[i][1]) - (h[(i + 1) % 4][1] - h[i][1]) * (p[0] - h[i][0]) > 0 for i in range(4))


def door(doors, b, x, y, main, local=False):
    """Onto the nearest ground-floor wall of its building, as read_doors does, but up to 8 m straight ahead: fitted walls bridge recesses of the outline."""
    if local: x, y = fit_roofs.rot([[x, y]], -b['ax'])[0]
    best = None
    for x0, y0, x1, y1, z0, z1, _ in b['w']:
        L = math.hypot(x1 - x0, y1 - y0)
        if z0 > 0 or z1 < 2.9 or L < 2.4: continue
        d = ((x1 - x0) / L, (y1 - y0) / L); t = (x - x0) * d[0] + (y - y0) * d[1]
        if not -1 < t < L + 1: continue
        s = min(max(t, 1.2), L - 1.2); q = (x0 + d[0] * s, y0 + d[1] * s); r = math.hypot(q[0] - x, q[1] - y)
        if best is None or r < best[0]: best = (r, q, d)
    r, q, d = best or (99, None, None)
    if r > 8: print('no wall near door', b['n'], x, y, round(r, 1)); return
    if any(e[5] == b['id'] and math.hypot(e[0] - q[0], e[1] - q[1]) < 2.5 for e in doors): return
    doors.append([round(q[0], 2), round(q[1], 2), round(d[1], 3), round(-d[0], 3), main, b['id']])


MOVED = {152173981: (-1.5, .75)}  # outline and lidar do not lie on each other here: the returns moved onto the outline [m]


def moved(p, i):
    q = np.array(p, float); q[:, :2] += MOVED.get(i, (0, 0)); return q


def frame(b, m):
    c, s = math.cos(b['ax']), math.sin(b['ax']); u = (-s, c) if m[4] else (c, s); return u, (-u[1], u[0])


def height(b, m, x, y):
    """Top of wing m over (x, y), None outside it."""
    u, v = frame(b, m); a, c = abs((x - m[0]) * u[0] + (y - m[1]) * u[1]), abs((x - m[0]) * v[0] + (y - m[1]) * v[1])
    if a > m[2] + .02 or c > m[3] + .02: return None
    if not m[6]: return m[5]
    q = m[3] - c if m[6] == 1 else min(m[3] - c, m[2] - a); t = m[5] + m[7] * max(0, min(1, q / (m[3] if m[6] == 1 else min(m[2], m[3])))); return min(t, m[8]) if m[8] else t


def tidy(b):
    """Every building: a gable roof that ends in the open gets its wall, and dormers stand on the roof one sees.
    Returns (walls added, dormers lowered to the ridge, moved in from a hip, dropped because another roof covers them)."""
    n = [0, 0, 0, 0]; over = lambda m, x, y: max([h for q in b['m'] if q is not m for h in [height(b, q, x, y)] if h is not None] or [-99])
    for m in b['m']:
        if m[6] != 1: continue
        u, v = frame(b, m)
        for e in (-1, 1):
            at = lambda c, o=0: (m[0] + u[0] * (m[2] + o) * e + v[0] * c, m[1] + u[1] * (m[2] + o) * e + v[1] * c); clear = max(m[5] + m[7] * (1 - abs(k) / 8) - max(over(m, *at(m[3] * k / 8, .1)), m[5]) for k in range(-7, 8))
            if clear < .3 or any(w[6] > 0 and math.hypot((w[0] + w[2]) / 2 - at(0)[0], (w[1] + w[3]) / 2 - at(0)[1]) < 1 for w in b['w']): continue
            p, q = at(m[3] * -e), at(m[3] * e); b['w'].append([round(float(z), 2) for z in (*p, *q, m[5], m[5], m[7])]); n[0] += 1
    keep = []
    for f in b.get('rf') or []:
        m = b['m'][f[1]] if f[1] < len(b['m']) else None
        if f[0] == 1 and m and m[7] and m[6]:
            f = list(f); u, v = frame(b, m); half = m[3] if m[6] == 1 else min(m[2], m[3]); own = m[5] + m[7] * max(0, min(1, (m[3] - abs(f[3])) / half)); own = min(own, m[8]) if m[8] else own
            if f[5] - own >= .9:
                if f[5] > m[5] + m[7] + .05: f[5] = round(m[5] + m[7], 2); n[1] += 1
                if m[6] == 2 and (own - m[5]) / m[7] * half > m[2] - abs(f[2]) + .3 / m[7] * half:  # its foot lies on the hip
                    l = max(0, m[2] - (own - m[5]) / m[7] * half - f[4] / 2); f[2] = round(math.copysign(l, f[2]), 2); n[2] += 1
                if over(m, m[0] + u[0] * f[2] + v[0] * f[3], m[1] + u[1] * f[2] + v[1] * f[3]) > own + .5: n[3] += 1; continue
        keep.append(f)
    if keep: b['rf'] = keep
    else: b.pop('rf', None)
    return n


def apply(d, pts=None):
    """pts: {index in d['buildings']: lidar returns (x, y, height above g)}, for the dormers of reshaped lidar buildings; without it theirs stay as they are."""
    from roof_features import features
    by = {b['id']: b for b in d['buildings']}; order = [b['id'] for b in d['buildings'] if b['id'] != LYONS_ARCH]; was = {i: by[i].get('rf') for i in SHAPE}
    for b in d['buildings']: b['n'] = NAMED.get(b['id'], NAMES.get(b['n'], b['n']))
    for i, spec in SHAPE.items():
        shape(by[i], spec)
        if spec[0] == 'lidar' and i not in HALLS and i != 594304557: rf = features(by[i], moved(pts[order.index(i)], i)) if pts else was[i]; rf and by[i].update(rf=rf)
    for i, c, along, across, wide, top in DORMERS:
        b = by[i]; at = [fit_roofs.rot([m[:2]], b['ax'])[0] for m in b['m']]; k = min(range(len(at)), key=lambda j: math.hypot(at[j][0] - c[0], at[j][1] - c[1]))
        b['rf'] = [[1, k, round(float(v - at[k][1]), 2), across, wide, top] for v in along]
    for i, n in LEVELS.items(): by[i]['lv'] = n
    new = {r[0] for r in MISSING}; d['buildings'] = [b for b in d['buildings'] if b['id'] not in new]
    for i, n, bt, g, h, o in MISSING:
        ring = o if sum(o[k - 1][0] * o[k][1] - o[k][0] * o[k - 1][1] for k in range(len(o))) > 0 else o[::-1]; c = [round(sum(p[k] for p in ring) / len(ring), 1) for k in (0, 1)]
        b = dict(n=n, h=h, mh=0, k=0, bt=bt, part=0, id=i, rs='', rh=0, rc='', lv=0, lr=0, ph=0, phF=0, src='box', g=g, o=[list(p) for p in ring], hl=[], c=c, a=round(abs(sum(ring[k - 1][0] * ring[k][1] - ring[k][0] * ring[k - 1][1] for k in range(len(ring)))) / 2), built=1)
        fit = fit_roofs.fit(ring, [], [], (0, float(h), 0)); record(b, fit, ['8d8d8b'] * len(fit['m']), 'box'); d['buildings'].append(b)
    lyons_arch(d, by[LYONS])
    total = [tidy(b) for b in d['buildings'] if b.get('m') and b['k'] == 0 and b['id'] != LYONS_ARCH]; print('gable walls, dormers lowered, moved, dropped:', [sum(t[k] for t in total) for k in range(4)])
    for i, x, y, main, *local in DOORS: door(d['doors'], by[i], x, y, main, *local)
    return d


if __name__ == '__main__':
    import pickle
    p = os.path.join(ROOT, 'data/campus.json'); pts = pickle.load(open(sys.argv[1], 'rb')) if len(sys.argv) > 1 else None
    d = apply(json.load(open(p)), pts); json.dump(d, open(p, 'w'), separators=(',', ':'), ensure_ascii=False); print(os.path.getsize(p))
