# Character interchange v1

## Scope

The portable components are a recipe, a compatible asset set and a time-based performance. The editor stores the recipe. A performance is a separate reusable file. Capture source rights, release scope and attribution with the production asset set. The supplied audio is attributed in [NOTICE](../../assets/character/NOTICE.md). No personal identifier or live performer mesh is required.

All mesh data use metres in a right-handed coordinate system with Y up and Z forward. Left means the actor's left (+X in the neutral pose). Rotations use radians, times use seconds, and colors are sRGB hex strings in recipes. See [recipe.mjs](../../src/character/recipe.mjs) for required fields, defaults, enums, exact ranges and reference characters. A consumer can use validate() without Three. Unknown fields or versions are rejected. Save all slider values including those initially copied from a cut preset. The preset label is provenance, editing it alone in JSON does not resample the sliders. Duplicate before changing a production identity. Source control provides edit history outside the editor.

Height scales the 177 cm reference. Weight, body fat and muscularity are visual estimates with overlapping regional effects. Height and weight do not guarantee measured stature or mass. Body, joint and cloth edits are evaluated from rest on each update. Stature, breadth, volume, garment ease and limb lengths compose before skinning. Fit reuses vertex order, material regions, UV chart and pose basis. Use the three reference builds and the collision report as a starting validation set. Extreme combinations are unqualified.

## Asset set

The supplied v1 importer is tools/character/bake.py. It targets the original ND47 packed man, its fitted MakeHuman skeleton and the original ICT face with a fixed atlas. This is a specific source importer. Another asset family needs a converter, retarget map, version and compatible skin and garment charts. An arbitrary GLB cannot be loaded as a human.v1 garment.

After gzip decoding, each stream has a little-endian uint32 header size, then that many bytes of UTF-8 JSON including space padding. The header's arrays table maps field names to [dtype, byte offset relative to the end of the header, element count]. Arrays are aligned to four bytes. Dtypes are float32, int16, uint16 or uint8. The reader expects trusted build outputs. Group values are index counts in insertion order. Indices reference triangles. Validate index bounds, joint palette, expression names and array lengths in any new converter.

- **outfit0/1/2** share joints as [name, parent index, x, y, z], the eye midpoint, a bind-space drape and three displacement drapes in signed 1/12000 m units. Four influences per vertex use palette indices J and byte weights W. Animation consists of 3 × 4 row-major skin transforms for each joint per sample. Row zero is the standing reference. Subsequent rows form a cyclic 4/3 s stride. The walk table supplies three blend weights per phase. Surface slots are hands, tee, varsity, denim, trainers and sleeves. Chart coordinates are normalized uint16. Do not reorder the packed material groups. Preserve panel boundaries and weights when reducing geometry.
- **face0/1/2/3** contain neutral XYZ, UV, indices, per-vertex original ICT index src, identity and expression channels. Each channel has a sparse local index array named with a trailing dollar sign and int16 XYZ displacements in 10 micrometre units. The [identity table](../../src/character/identities.mjs) maps ten stable names to ten independent ICT shape channels. Keep the table, all four packs and the neutral eye offsets in lids.mjs together. The offsets correct the socket centre relative to each neutral lid opening, before any gaze rotation. The optional cheekDetail and separation fields are percentages of cheek deformation and lock separation. Both default to zero for older recipes. Authored animation cannot drive them. The lip table holds signed vertical distances used by the centre-closure solver. Missing expression channels at lower LODs are skipped. Scars, makeup and skin marks are baked in chart space.
- **collider** contains sparse under-garment body samples for diagnostic tests. It is neither rendered nor a closed collision volume.
- **.vat** has little-endian uint32 [version 1, vertex count, index count], 16 frames of half-float RGBA positions (XYZ and padding), uint16 triangle indices and square-root-encoded linear RGB bytes. Addresses are frame-major then vertex. The shaders use WebGL 2. One draw per distinct asset. Placements supply x, y, z, yaw and phase. Use world placement on an external group for animated root travel. Keep the absolute clip time and phase through switches. Both crowd players currently support only the packed walk.

## Performance

See the [reach example](../../assets/character/reach.json) and [narration](../../assets/character/cart.json). A clip requires version 1, rig human.v1, positive duration, phones and tracks. Use an empty list for no phones and an empty object for no keys. Phone intervals [start, end, ARPAbet symbol] must be non-overlapping. Strip stress numbers before import. A scalar track is a strictly increasing list of [second, value]. Values are interpolated linearly and held at the ends. Time wraps at duration. Keys take precedence over the procedural layer. Set explicit neutral channels to suppress procedural acting. The audio reference is descriptive. In the studio only the bundled narration plays audio.

- Facial keys use the full face0 keys list excluding the identity fields. The supported controls include separate left and right lip, cheek, lid and brow values. Ranges are 0 to 1. Tongue lift is a local corrective.
- gazeX, gazeY, neckYaw, neckPitch, neckRoll and torsoYaw accept −1 to 1 radians. Gaze is local to the head. Compensate head motion when authoring fixation. The automatic layer estimates an eyeline and includes authored glance timing.
- Optional targets.hand_l and targets.hand_r use [second, x, y, z] in actor placement space before sole-height correction. Smoothstep easing connects positions. The two-link solver targets the wrist. Orientation, fingers, props and arbitrary skeletal capture need additional constraints. The built-in walk uses a separate phase solver. The default authored track slot plays with the standing base.

## Render cache

Export writes scene.json with per-mesh topology, color factors, UV charts, material bindings, local guide centre lines, recipe, clip and column-major world matrices. Surface PNGs are stored alongside it. face.bin and outfit.bin are float32 XYZ positions ordered by frame then by vertex. The optional cloth.bin replaces the latter on request. Regenerate a cache in a fresh output directory when changing the input. The Blender adapter reads the cache, adds skin scattering, area lights, AgX and tapered strand curves. WebGL adds motion to hair tips. Current Cycles caches also carry hair offsets as described below. The rendered clips use experimental settings for review.

### Optional delivery cues

A performance can include a `delivery` object. Use this for authored narration layered under explicit tracks. Existing performances with only phones or tracks remain valid. Supply all three arrays together.

- `energy` contains one normalized speech level from 0 to 1 per 40 ms, starting at time zero. Use ceil(duration × 25) samples. Interpolate linearly and hold the last level.
- Optional `inflection` contains one signed estimate of relative pitch in [−1, 1] per energy sample. Zero is neutral. Interpolate at 25 Hz, with endpoints held. With this array present the sampler uses duration-sensitive vowel targets and applies small offsets to cheeks, lips and brows. Explicit keys retain priority.
- `beats` contains increasing rows of [second, neckYaw, neckPitch, neckRoll, aimYaw, aimPitch, browLift, smile]. Start at zero and end at duration. Angles are signed radians in [−1, 1]. The two expression values are in [0, 1]. Smoothstep connects beats. The actor converts the aiming direction in the neutral actor frame to approximate head-local gaze by subtracting yaw and adding pitch. Downward glances lower the upper lids.
- Optional `eyeKeys` holds at least one strictly increasing row of [second, yawOffset, pitchOffset, soften]. The time is in [0, duration), the offsets are signed radians in [−0.25, 0.25], and soften is in [0, 1]. Add the offsets to the authored aim including focus. Soften eases the brow lift and eye widening and lets the upper lid descend slightly. The blink still closes. Smoothstep connects rows at most 350 ms apart. Fade in from neutral over 83 ms before a group and return over 125 ms after it. Explicit tracks still win per channel. The editor displays angles in degrees. The correction is part of Save tracks.
- Optional `eyeAdjustments` uses the same rows and interpolation as `eyeKeys`. Apply it after all absolute tracks and automatic gaze compensation. Add yaw and pitch to gazeX and gazeY. On each side add 0.135 × soften × (1 − blink) to the blink weight, scale eyeWide by 1 − soften and both brow lifts by 1 − 0.32 × soften. The editor writes this layer when either gaze track is baked. The original eyeKeys layer remains unchanged. Undoing the last correction restores unmodified playback.
- Optional `releaseFricatives` is a boolean. When enabled, the lower lip starts unrolling before adjacent F/V to B/M/P transitions. Absolute jawOpen or mouthClose imports retain their timing. The optional track `incisorContact` ranges from zero to one and seats the lower lip against the central incisors on face0. A renderer without dental landmarks can play the sampled mouthRollLower and jaw curves alone. Such playback has no dental clearance guarantee.
- Optional `focus` holds at least two increasing [second, yawOffset, pitchOffset] rows. Radians are relative to the automatic eye target, limited to ±1 on each axis. Smoothstep connects fixations, and endpoints hold. Explicit gaze tracks take priority.
- `blinks` contains increasing times of peak closure. The opposite lid follows nine milliseconds later. The film mesh uses both original ICT lid rims for a final contact correction. Lower levels sample the same curves without the full topology correction.

The supplied clip derives speech intensity and phone timing from audio. An authored cue sheet in align.py supplies the head turns, blinks and expressions. A new recording requires its own cues. Explicit keys override procedural values. Neither sparse controls nor audio provide a recording of the speaker’s facial movements.

### Film materials and facial hair

The first two face streams add a meniscus group after the lash slot. Material indices are local to each mesh. Use the actual group ranges, including empty groups. Regenerate old caches to include sourceIds, the original ICT position index for each face corner. The film renderer uses this correspondence for lighting seams and lid motion. The film and studio actors read a roughness channel from man_n and composite the neutral-centered pigment detail into their skin atlas. Film material entries can also name a roughnessMap and relief. Read those two textures as scalar data. The relief occupies the square tile at U × 1.5, V in the skin chart. Preserve color factors, UVs and the identity recipe independently of the material implementation.

The Cycles adapter replaces the web lash strips with tapered curves. It binds facial hairs to the face chart with recorded triangle weights and evaluates them on each posed frame. Brows and stubble scale with the recipe. Hair is still approximate. This chart binding depends on the original ICT UVs. A converter to another topology needs new correspondences. Location lighting, camera offsets, lens and postprocessing belong to the scene. Do not include them in a character recipe.

### Tongue and speech controls

The historical material name `tongue` covers the connected ICT gums, palate and tongue mesh. Bind `tongueLift` to the anterior tongue only. The ICT adapter uses source indices 16611 through 17038, then fades toward the base and sides using the neutral head position. At full weight the tip rises up to 6 mm relative to its pose. The film and studio meshes preserve this surface. A different head topology requires its own painted tongue weights. The control is an additive deformation and does not solve contact with the palate or teeth.

When `delivery` is present, spread vowels add a small amount of cheek squint, dimpling and corner lift based on the current speech energy. Closing consonants suppress that extra action. Brow emphasis slightly raises the resting upper lid. A blink returns to that moving rest pose. Explicit facial tracks continue to override the generated values per channel.

### Neck proportions, chest and hair

Two v1 recipe additions are optional when reading earlier files. `neckLength` is the offset of the skull pivot in millimetres in the 177 cm bind pose, before whole-body scale. `neckWidth` ranges from −100 to 100 and adds up to ten percent of the reference neck radius, with a smaller lateral allowance at the neckline. The loader supplies zero for omitted offsets. The full editor writes both. The head, jaw and neck solve in the same actor frame at every level.

`chestLift` is a scalar performance channel in [0, 1]. It raises the upper spine by up to 4 mm, moves it forward 3 mm and raises the clavicles another 2 mm in the bind frame. Hands are solved afterward. In the narration layer only, automatic fixation also compensates torsoYaw. A keyed gaze is always head-local.

The optional `hairOffsets` cache array holds one local XYZ tip displacement in metres per frame. For each strand with N samples, add offset × (i / (N − 1))² at zero-based sample i. Keep the root fixed. The exported groom contains the rest curves. A cache lacking the array retains a rigid film groom. The spring estimates inertial lag from head angles and chest translation during Talk. Its input history is bounded to 42 steps at 90 Hz for deterministic seeking. It does not handle collisions or full-body locomotion.

### Facial capture CSV and reference media

Under Performance & export, choose the frame rate, then Load tracks. Use an authorized, numeric CSV with a header and at least two sample rows. The same converter is available via the CLI. Save tracks writes a portable JSON file. Reference video, sound and the media offset stay local to the editor session.

- Use a `Seconds` column or non-drop `Timecode` in HH:MM:SS:FF[.fraction] at the selected integer frame rate. Seconds takes priority. The first sample maps to time zero. Times must be finite, nonnegative, strictly increasing and within a single day when using timecode. The median interval supplies the final hold. Correct dropped-frame, midnight and fractional-rate timecode to elapsed seconds before import.
- Name channels using the keys from face0 or their Left and Right spellings, such as EyeBlinkLeft or mouthSmile_R. Case, spaces, underscores and hyphens are ignored. BrowInnerUp and CheekPuff supply both sides in the absence of a more specific key. Sides are relative to the performer. Use scalar values in [0,1] and signed radians in [−1,1] for angular channels. Unmapped columns appear in the import report. A row containing a malformed mapped value fails import. Only simple numeric fields are supported, without embedded commas or quoted line breaks.
- Supply gazeX and gazeY directly for calibrated eye rotation. Otherwise a complete set of EyeLookIn, Out, Up and Down weights on both eyes can drive an approximate gaze. Each axis averages the two eyes and assumes a ±0.45 radian range. Use the named neckYaw, neckPitch and neckRoll channels in actor coordinates. Recorder-specific head axes, jaw calibration, camera mirroring and timecode conversion remain the responsibility of the source adapter. This importer does not estimate a performance from a video file.
- Choose media attaches a browser-decodable local video or audio file to the current performance. Set Start in media to the timestamp in seconds corresponding to the first sample. The previous and next buttons move by the selected frame interval. Playback uses the media clock, with or without sound. If playback reaches either stream’s end it stops. Switching tracks releases the media. Select another actor or tier to check the same performance. A browser preview may skip frames under load. Use offline frame export for detailed review.

Small format example for the CLI, using synthetic control values.

```csv
Timecode,JawOpen,EyeBlinkLeft,EyeBlinkRight,Unused
13:07:01:00.0,0.1,0.2,0.3,0
13:07:01:01.0,0.2,0.4,0.3,0
13:07:01:02.0,0.3,0.5,0.31,0
```

```sh
node tools/character/capture.mjs "$w/capture.csv" 24 > "$w/capture.json"
node tools/character/export.cjs "$w/synthetic" 24 - "$w/capture.json"
```

### Film lip contact

The mouthClose weight is calculated from the signed centre gap. During automatic B, P and M seals above 0.65, the full topology additionally uses ICT landmark pairs 6216/6470 and 5711/5966. It moves the lower lip only, by at most 0.765 mm. The original jaw-open response identifies mobile lower-lip skin. Authored jawOpen or mouthClose suppresses both automatic corrections. Other meshes require their own landmark correspondences.
The signed jawOffset track adds a correction between −1 and 1 to the evaluated jaw opening, clamped to the unit interval. It preserves automatic contact when used alone. Set both ends to zero for a local edit. An absolute jawOpen or mouthClose track still takes ownership of contact.

### Growth

The optional v1 field `growth` defaults to `Adult`. `Age 5`, `Age 9` and `Age 13` are discrete art presets. The `age` channel still controls skin detail. `stages` in recipe.mjs provides the permitted height and weight ranges and default values for each stage. The editor maps each slider proportionately either side of its default when changing stages. Choosing a younger stage clears beard, gray, skin age and bust adjustments. Undo restores the prior values. Saved recipes retain height and weight in centimetres and visual kilograms.

Apply the shared stature field in rig.mjs to clothing and skeleton, including the change in shoulder height, before pose evaluation. Fit the face in eye space and scale the head including the groom by `headScale(recipe)`. The preset growth pivot lies behind the eyes. Keep saved performance time in seconds. Never scale authored wrist target coordinates on import. The old v1 validator will reject recipes with a growth field, so take recipe, rig, face and renderer updates together.

### Varsity neckline and cache compatibility

The film and studio tiers use outfit0 with a front facing continuous with the 28 lower front segments of the crew band. Its 87 extra vertices and 168 triangles are part of the tee slot. Old per-vertex caches for outfit0 must be exported again. Read count and group lengths from the header. The distant assets keep their smaller charts. The skin contact limit is measured relative to the animated top loop. The facing rolls under that lip to cover areas the original shirt omitted behind the jacket.

For a fitted garment, inspect the rest coordinates logged by `node tools/character/audit.mjs --regions`. Each contact is [outer triangle, inner triangle, x, y, z] with global triangle ordinals in the current packed mesh and a point on the outer rest drape in millimetres. The report stores one example per crossed outer triangle per layer pair. Recompute after rebaking. Triangle ordinals can change. Body sample warnings and crossed triangle counts are different tests.

### Speech expression intensity

An optional scalar `delivery.phrasing` from 0 through 1 controls secondary motion in a pitch take. It requires `delivery.inflection`, a 25 Hz curve of signed pitch offsets normalized into [−1, 1] with one entry per energy sample. Missing or zero intensity preserves the previous pitch take. The sampler reads a short energy window ending 73 ms ahead of the current frame, a pitch rise and a delayed pitch value. A live adapter needs corresponding look-ahead or must supply its own acting tracks. The jaw and lateral mouth shifts fade at seals and during rounding. During a smiling M, B or P, the sampler holds cheek lift and a fraction of the mouth corner lift. Lip contact still solves after these offsets. A keyed mouthSmile_L or mouthSmile_R takes precedence on its own side. Imported tracks win per channel. This setting is part of Save tracks. Save JSON continues to store only the actor.

The optional v1 hair field `wisps` is a visual strength from 0 to 100. Missing values use zero. Loose side part sets it to 100. Five head-local strokes redirect existing follicles through the editable guides. The mobile shell omits these individual fibres. The `age` field controls surface detail, separate from growth stage. The ICT face chart carries crease coverage, pigment and normal perturbations. Preserve both maps for close-ups and use the color map alone for gameplay.

Pitch-directed performances can set `delivery.restraint` from 0 to 1. Missing or zero keeps the previous performance. The control softens automatic smile, stretch, dimple, upper lip and cheek responses to open speech. Side-specific cheek support samples the energy curve 44 and 69 ms earlier. Jaw opening supplies a counteracting corner lift on spread vowels. A full seal bypasses the adjustment, and explicit tracks still take priority. The editor exposes this field as Smile restraint and includes nonzero values in Save tracks. This is acting direction, independent of the actor's shape and of skin detail.


## Cast study

[Ten actors](../../assets/character/audition.json) is an array of complete v1 recipes. Each entry can be loaded and saved independently. The [directed reading](../../assets/character/audition-track.json) is a separate human.v1 performance. It drives head, gaze, brow and lid tracks at 48 Hz with phoneme-driven mouth motion. Use the same timeline for every character. The study opens at source frame 115 at 24 fps. The editor keeps the regular saved actor separate from the study. Choose Save JSON to retain an edited study actor before leaving.

The optional final argument to export.cjs after the mode selects a single positive source frame for a still. The resulting cache contains the original camera reference at index zero and the requested sample at index one. Its sourceFrames array maps both indices to the original timeline. Use a full export for playback.

## Age range

Use the [age study recipes](../../assets/character/ages.json) with the same four face packs and performance. The three growth presets are art-directed proportions, and their numbers are reference ages. Growth affects skull-to-body ratio, face proportions, limbs and the fitted neck. Use changeStage to transfer a recipe. It resets adult surface and facial ageing controls on entry to a younger stage.

On adults, the optional v1 field maturity is a visual strength from 0 to 1. It defaults to 0. The separate age field controls existing skin detail on a 0 to 100 scale. Neither scalar represents years. Apply ageFace in local metres after identity and proportions, before expressions. It binds to the neutral scan, so all actors share anatomical regions and texture coordinates. Fold detail and pigment use the face UV chart. Normal and roughness adjustments are available only at the two upper mesh tiers. A new appearance does not imply a new performance. Keep growth and maturity out of the animation curves.

## Portrait shading and moving brow folds

The top two browser tiers and the Cycles exporter share reflectance.png, a scalar 2048-square map on the same UV chart as the displacement relief. Sample at (1.5u, v) with clamped edges and no color transform. Decode a normalized texel as a multiplier of 255/128 times its value. Apply this to the specular amplitude with skin IOR 1.4. Keep the roughness map independent. The multiplier is a bounded artistic approximation of a registered scan, with no absolute radiometric calibration. The remaining tiers do not request this texture.

ageFace now returns an optional update function. Invoke it on freshly posed positions with the existing browDown, browInnerUp and browOuterUp channels per side. The update adds depth in the forehead region in metres. Calling it twice on the same positions would double the relief. Authored timing and the mouth and lid contact solvers are unchanged.

The browser shades the oral cavity and enamel on a copy of the pigmentation array. Export the unmodified hair roots and original material bases for renderers with separate light transport. The Cycles portrait shader uses its own dental finish. The browser eye shader approximates the window reflection in world space. Skip that shader and the legacy catchlight proxy when importing into a path tracer.

### Blending authored speech

The optional numeric field `delivery.articulationMix` blends generated speech into the authored curves. It ranges from 0 (generated) through 1 (authored, the default). It applies to jawOffset, mouthPucker, mouthFunnel and the bilateral mouthSmile, mouthDimple, mouthStretch, mouthUpperUp, cheekRaiser, cheekSquint and noseSneer tracks. Other tracks retain their normal priority. Save tracks stores the selected mix in the performance. The actor recipe stays independent.

### Lip detail and skin passes

Optional human.v1 field `lipDetail` is a visual strength in the closed range 0–100. The default is 60. At 0 the additional lip furrows are absent. The base scan, mouth shape, speech controls and timing are unchanged. Use the stable ICT identity to seed the pattern. Keep its location independent of the display name and animation. On the 1536 × 1024 chart, the centre of the upper lip surface is near (512, 530) and the lower surface near (512, 640). The interval between the inner margins lies inside the mouth. The WebGL studio and film preview shade the creases with diffuse and tangent maps. The game atlas retains scaled colour. The distant configuration has no lip atlas detail.

In a tousled Cycles multilayer export the optional Skin pass stores linear diffuse luminance, normalized relief and skin coverage in R, G and B respectively. Pixels are premultiplied by visibility. Keep this pass linear until calculating local gain. It is applied after denoising and before 8-bit conversion. Older passes without Skin still resolve. Only Cycles adds the separate damp vermilion coat.

### Long curls

The same recipe `separation` value (0–100) now also groups hanging curls. Increasing it draws neighboring fibres toward the center of their lock, varies the ridge height by up to 6 mm and narrows the phase spread within that lock. Root positions and the color seed stay fixed. The effect blends in over 21–31 cm length and 28–42 curl. The mobile shell samples the same guide paths along the drape. It has no individual strands. Re-export baked variants after updating groom.mjs. No recipe migration is needed.

### Story accents

`?take=story&actor=Reed&frame=80` opens the authored story performance at a frame on the same 24 Hz review clock. The slider positions are optional query values, for example `&accents=100,60,80,100,120` in the order Befell, May, Guinevere, Knights, Warning. The editor blends keyed brow, cheek, eye widening and squint tracks against the quiet take at 48 Hz. Each edit starts from the original keys. A value of 100 reproduces the authored expression exactly. The additive jaw offset and the lower lip curve at “befell” remain part of the Story reading even at zero. The saved JSON is a complete human.v1 performance with the selected weights baked into its ordinary tracks. The five edit controls require the two source takes. A custom import needs neither asset for playback.
