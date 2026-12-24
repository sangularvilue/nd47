# Stock faces

    node tools/faces/make.mjs --count 100 --seed 7          # a batch into assets/faces/gen/faces.bin
    node tools/faces/make.mjs face.json --add               # one face from sliders, added to the file
    node tools/faces/make.mjs --count 100 --mix 38,24,15,11,12  # shares of five skin tones, very light to dark (these are the default)
    node tools/faces/make.mjs --count 60 --seed 7 --keep 3,8,21   # after looking at the sheet: only these

A face is 64 bytes: which avatar carries it (body, hair, clothes, UVs, weights and clips stay that avatar's), 35 shape numbers, two library faces it leans on, two
skins it borrows and its colours. The game turns them into offsets per vertex when it loads (`src/extras/facegen`); all detail levels share those vertices and no draw call is added.
Crown, neck and the backs of the ears never move, so hats, hair and collars fit. Look at them on the test stage: `tools/stage.html?m=faces&gen=1-24` (numbers as printed; row `i` stands at x 400, y -300 + 30 i).

Sliders, all optional (a JSON object, or a list of them); shape ones run from -3 to 3, 0 is average, 1 is what one person in six exceeds:
`faceWidth jawWidth chinWidth faceLength chinLength chinForward jawForward browHeight browDepth eyeSpacing eyeWidth eyeOpen eyeSlant noseWidth noseLength noseBridge noseTip noseHump noseUp mouthWidth mouthHeight upperLip lowerLip cheeks`.
Others: `sex` m/f, `age` 9-75 (under 14: a child), `weight` -3..3, `host` (an avatar name: decides hair cut and clothes), `skin` 0 light - 1 dark, `flush wrinkles freckles stubble lips brows grey asymmetry` 0-1, `smile teeth raise squint` 0-1 (the resting expression), `beard` 0-1, `goatee` and `cropped` true/false,
`hair` black, dark brown, brown, light brown, auburn, red, dark blonde, blonde, `eyes` dark brown, brown, hazel, green, blue, grey (or linear [r, g, b]), `variety` (0.85), `seed`.

    { "sex": "f", "age": 62, "skin": 0.2, "noseLength": 1.5, "cheeks": -1, "hair": "brown", "grey": 0.7 }

Faces are thrown away and drawn again when skin folds through itself, an eye touches its lid, crown or neck move more than 1.2 mm, an offset leaves the range, or the proportions are implausible.

Data (needed only to rebuild the basis): `python basis.py ICT-FaceKit-master/FaceXModel assets WORK` and `python skins.py SRC assets`.
Shapes: ICT-FaceKit light model (c) 2020 USC Institute for Creative Technologies, MIT, statistics of many scans; library faces, skins and meshes: Microsoft Rocketbox, MIT.
No face is fitted to, named for or meant to resemble anybody, and no photograph goes in.

## Looking at every face

`dev`-style test page: open the faces stage with `&audit` (`src/extras/facegen/audit.js`). `__audit.shot(id, yaw, distance, shade, fov)` shows one person with the crowd's own material, light and exposure;
`id` may also be the name of an avatar (its own face). The rule for keeping a face: nobody a stranger would stare at.

`faces.bin` holds the 224 faces that passed, out of 409 made and looked at; the file itself is the master (the checks have changed since the first batches, so seeds do not repeat it). Do not add faces without looking at them in sun and in shade.

What the generator refuses by itself: any slider beyond `LIMIT()` (1.1 to 1.5 standard deviations), eyes or mouth more than about 1 mm uneven, folded or creased skin, an eye through its lid,
skin that stays dark round eyes and nose (`shade` in skins.json, measured by skins.py), skin too dark to show eyes and mouth in open shade. The skin of Male_Adult_12 is left out as a donor (blotches). Women never get skins of men: with `wrinkles` above 0.61 the shader draws lines of age on a woman's own skin (`ageL` in faces.js); grey hair suits Female_Adult_13, 14 and 17 only (the buns of 07 and 09 stay dark); painted beards exist only on avatars that have one.
