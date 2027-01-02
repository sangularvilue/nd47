import { shadeFurrows } from './furrows.mjs';
import { mottle } from './mottling.mjs';
import { cornerRig } from './corners.mjs';
import { smileResponse } from './restraint.mjs';
import { tongueReachRig } from './tongue.mjs';
import { lipProfile } from './lip-detail.mjs';
import { throatProfile } from './throat.mjs';
import { sculptFace } from './contour.mjs';
import { scleraPixels } from './sclera.mjs';
import { irisPixels, irisSeed } from './iris.mjs';
import { shave, beardCast, stubbleLayers } from './shave.mjs';
import { tintMouth } from './enamel.mjs';
import { agePigment } from './skin.mjs';
import { ageFace } from './aging.mjs';
import { identities } from './identities.mjs';
import { stageOf, headScale } from './recipe.mjs';
import { lipContact, incisorContact } from './lips.mjs';
import { weightedLids, upperMargin, lidContact, lidFold, socketLift, socketDepth } from './lids.mjs';
import { cheekRig, speechRig } from './cheeks.mjs';
import { orbitalRig } from './orbit.mjs';
import * as T from 'three';
import { smooth, contactWeight } from './performance.mjs';
import { groom } from './groom.mjs';
import { rng } from '../people2/outfit.js';

// Fixed binocular calibration of the human.v1 portrait rig. The optical
// offset is in radians and the shared fixation distance in head-local metres.
export const optics = Object.freeze({ angleKappa: 0.074, distance: 0.90, irisSlope: 58 });

export function geometry(asset, position, uv) {
  const g = new T.BufferGeometry();
  g.setIndex(new T.BufferAttribute(asset.ix, 1));
  g.setAttribute('position', new T.BufferAttribute(position, 3));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  let start = 0;
  Object.values(asset.groups).forEach((size, i) => {
    g.addGroup(start, size, i);
    start += size;
  });
  return g;
}
function canvas(w, h) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el.getContext('2d');
}
function texture(ctx) {
  const t = new T.CanvasTexture(ctx.canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// All marks live on the original ICT chart so the morphs cannot slide beneath them.
export function skinMap(r, image, size, pigment, folds, wear = null) {
  const youth = stageOf(r).youth;
  const ctx = canvas(size, (size * 2) / 3),
    neckNoise = rng(506);
  ctx.scale(size / 1536, size / 1536);
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, size, ctx.canvas.height),
    px = data.data;
  shave(px, size, r.beard, r.gray);
  const { lift: cleanShave, detail: stubble, chroma } = stubbleLayers(r.beard, r.gray);
  const castLift = [18, 11, 8];
  let detail;
  if (pigment) {
    const tex = canvas(size, ctx.canvas.height);
    tex.drawImage(pigment, 0, 0, ctx.canvas.height, ctx.canvas.height);
    detail = tex.getImageData(0, 0, size, ctx.canvas.height).data;
  }
  const tint = [1, 3, 5].map(
    (i, c) =>
      (parseInt(r.tone.slice(i, i + 2), 16) / [168, 134, 115][c]) *
      (1 + r.undertone * [0.0006, 0, -0.001][c]),
  );
  // Moderate chroma while preserving the selected luminance and undertone.
  const mean = tint[0] * 168 * 0.2126 + tint[1] * 134 * 0.7152 + tint[2] * 115 * 0.0722;
  for (let i = 0; i < 3; i++) tint[i] = 0.88 * tint[i] + (0.12 * mean) / [168, 134, 115][i];
  for (let i = 0; i < px.length; i += 4) {
    const x = (((i / 4) % size) * 1536) / size,
      y = (Math.floor(i / 4 / size) * 1536) / size;
    // Distances in the original ICT chart. Keep the lip border and the thin
    // vascular regions around each eyelid anchored through speech and blinks.
    const u = Math.abs(x - 512);
    const lipX = u / 122;
    const lipHeight = Math.sqrt(Math.max(0, 1 - lipX * lipX));
    const bow = 9 * Math.exp(-(((u - 27) / 14) ** 2));
    const vermilion =
      smooth(1, 0.83, lipX) *
      smooth(584 - 71 * lipHeight - bow, 593 - 64 * lipHeight - bow, y) *
      smooth(586 + 76 * lipHeight, 583 + 59 * lipHeight, y);
    const cast = cleanShave && beardCast(u, y, vermilion) * cleanShave;
    const q = (u - 150) / 84;
    const corner = smooth(1.04, 0.62, Math.abs(q));
    const orbital =
      corner *
      (Math.exp(-(((y - 312 + 7 * q * q) / 24) ** 2)) +
        0.55 * Math.exp(-(((y - 265 - 8 * q * q) / 24) ** 2)));
    const rim =
      corner *
      (Math.exp(-(((y - 280 - 5 * q * q) / 6) ** 2)) + 0.44 * Math.exp(-(((y - 300 + 4 * q * q) / 5) ** 2)));
    const throat = x < 1024 ? smooth(818, 895, y) * smooth(1016, 981, y) * smooth(350, 235, u) : 0;
    const mature = youth ? 0 : r.maturity || 0;
    const trough = mature * corner * Math.exp(-(((y - 339 + 14 * q * q) / 22) ** 2));
    const pore = throat ? (neckNoise() - 0.5) * 0.11 * throat : 0;
    const brow = x < 1024 && y > 146 && y < 242 && Math.abs(x - 512) < 318;
    const lower = y > 420 && x < 1024 && Math.abs(x - 512) > 100 * Math.max(0, 1 - Math.abs(580 - y) / 92);
    const scalp = (x >= 1024 && y < 512) || (x < 1024 && (y < 134 || (Math.abs(x - 512) > 406 && y < 342)));
    const shadow = scalp ? smooth(137, 72, px[i]) : 0;
    const factor = brow
      ? 0.38 + r.brows * 0.0067
      : lower
        ? 0.77 + r.beard * 0.004 * (1 - cleanShave) - 0.34 * youth
        : 1 - 0.36 * youth;
    const pigmentGray = detail && lower && chroma < 1
      ? detail[i] * 0.3 + detail[i + 1] * 0.6 + detail[i + 2] * 0.1
      : 0;
    const luma = px[i] * 0.3 + px[i + 1] * 0.6 + px[i + 2] * 0.1;
    for (let c = 0; c < 3; c++) {
      const neutral = [168, 134, 115][c],
        base = px[i + c] * 0.89 + luma * 0.11 + cast * castLift[c];
      const linked = neutral + (base - neutral) * factor * (1 + r.age * 0.001);
      const contrast =
        detail && x < 1024
          ? 1 +
            ((pigmentGray ? pigmentGray + chroma * (detail[i + c] - pigmentGray) : detail[i + c]) / 128 - 1) *
              (brow ? r.brows / 75 : lower ? stubble - 0.38 * youth : 1.12 - 0.62 * youth)
          : 1;
      px[i + c] =
        contrast *
        tint[c] *
        (linked * (1 - shadow) + neutral * shadow) *
        (1 +
          [0.008, -0.155, -0.096][c] * vermilion +
          [-0.023, -0.048, -0.039][c] * orbital +
          [-0.117, -0.165, -0.158][c] * rim +
          pore - [0.074, 0.103, 0.088][c] * trough -
          [0.032, 0.046, 0.058][c] * throat);
    }
  }
  if (wear && !youth) shadeFurrows(px, size, wear, r.weathering);
  ctx.putImageData(data, 0, 0);
  if (wear && !youth) mottle(ctx, r.identity, r.weathering);
  if (!youth && r.maturity) agePigment(ctx, r.maturity);
  const dot = (x, y, rx, ry, c, angle = 0) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const s of [-1, 1]) {
    // Preserve Reed's first 48 marks per cheek. Further marks have
    // independent streams so increasing coverage never moves earlier ones.
    const first = rng(558);
    if (s > 0) for (let i = 0; i < 48 * 5; i++) first();
    const extra = rng(951 + s);
    ctx.globalAlpha = 1;
    for (let i = 0; i < r.freckles * 4; i++) {
      const rand = i < 48 ? first : extra;
      const x = 512 + s * (20 + rand() * 247),
        y = 385 + rand() * 77 + rand() * 36;
      const radius = 0.5 + rand() * 2.4;
      dot(x, y, radius, radius * 0.72, 'rgba(75,36,16,' + (0.1 + rand() * 0.35) + ')');
    }
    ctx.globalAlpha = r.makeup * 0.0023;
    const blush = ctx.createRadialGradient(512 + s * 210, 441, 8, 512 + s * 210, 441, 98);
    blush.addColorStop(0, '#c34f64');
    blush.addColorStop(1, 'transparent');
    dot(512 + s * 210, 441, 100, 100, blush);
  }
  ctx.globalAlpha = r.scar * 0.007;
  dot(725, 381, 3.3, 48, '#ecbcad', -0.41);
  dot(729, 381, 1.7, 46, '#874844', -0.41);
  ctx.globalAlpha = r.tattoo * 0.008;
  ctx.strokeStyle = '#132633';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(236, 350);
  ctx.lineTo(259, 386);
  ctx.lineTo(279, 351);
  ctx.closePath();
  ctx.stroke();
  dot(257, 360, 5, 5, '#142731');
  if (folds) {
    // Keep most crease contrast in the normal map so it responds to light.
    ctx.globalAlpha = 0.072 + (youth ? 0 : 0.022 * (r.maturity || 0));
    ctx.drawImage(folds, 0, 0);
  }
  return texture(ctx);
}
// WebGL portrait approximation for the narrow studio key. Retain Three's
// shadow visibility and specular normals. Soften the diffuse terminator over
// a wider angle in red, where skin scatters light farther.
function portraitSkin(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `
          #include <roughnessmap_fragment>
          // Broaden the brightest scan highlights with a smooth roughness
          // floor. The glossiest areas retain their relative ordering.
          float excess = roughnessFactor - 0.42;
          roughnessFactor = min(1.0, 0.42 + 0.5 * (excess + sqrt(excess * excess + 0.007)));
        `,
      )
      .replace(
        '#include <lights_physical_pars_fragment>',
        `
          #include <lights_physical_pars_fragment>
          #undef RE_Direct
          #define RE_Direct portraitDirect
          void portraitDirect(IncidentLight incident, vec3 positionVS, vec3 n, vec3 viewDir,
                              vec3 coatNormal, PhysicalMaterial surface, inout ReflectedLight result) {
            RE_Direct_Physical(incident, positionVS, n, viewDir, coatNormal, surface, result);
            float ndl = dot(n, incident.direction);
            float diffuseCosine = mix(dot(normalize(vNormal), incident.direction), ndl, 0.47);
            // Quadratic blend to Lambert with matching slopes at both ends.
            vec3 widthRGB = vec3(0.44, 0.27, 0.21);
            vec3 shoulder = max(widthRGB - abs(diffuseCosine), vec3(0.0));
            vec3 scattered = vec3(max(diffuseCosine, 0.0)) + shoulder * shoulder / (4.0 * widthRGB);
            result.directDiffuse += (scattered - saturate(ndl)) * incident.color
                                    * BRDF_Lambert(surface.diffuseColor);
          }
        `,
      );
  };
}

// The browser portrait has no HDR environment. Evaluate a broad window
// reflection on the wet surface rather than attaching a dot to the pupil.
// The light is in world space and the reflection follows the viewer.
function portraitEye(material, iris = false) {
  // Three uses the function body as a cache key. Keep the two variants
  // distinct even when sharing the same renderer across cast changes.
  material.customProgramCacheKey = () => iris ? 'iris-layers' : 'sclera';
  material.onBeforeCompile = (shader) => {
    if (iris) {
      // Position is in eye-local metres. Carry the two lighting directions
      // independently through globe rotations. Keep the silhouette intact.
      const varyings = 'varying vec3 vIrisNormal, vTearNormal;\n';
      shader.uniforms.irisSlope = { value: optics.irisSlope };
      shader.vertexShader = varyings + 'uniform float irisSlope;\n' + shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `
          #include <beginnormal_vertex>
          vIrisNormal = normalMatrix * vec3(-irisSlope * position.xy, 1.0);
          vec2 cornea = position.xy / 0.0081;
          vTearNormal = normalMatrix * vec3(cornea, sqrt(max(0.0, 1.0 - dot(cornea, cornea))));
        `,
      );
      shader.fragmentShader = varyings + shader.fragmentShader.replace(
        '#include <clearcoat_normal_fragment_begin>',
        `
          #include <clearcoat_normal_fragment_begin>
          // The browser lacks the film room's indirect fill. Restore
          // diffuse light in pale pigment without lifting the pupil.
          float pigment = dot(diffuseColor.rgb, vec3(0.213, 0.715, 0.072));
          diffuseColor.rgb *= 1.0 + 0.65 * smoothstep(0.005, 0.075, pigment);
          normal = normalize(vIrisNormal);
          clearcoatNormal = normalize(vTearNormal);
        `,
      );
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
        vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition), ${iris ? 'clearcoatNormal' : 'normal'}), viewMatrix);

        vec2 pane = abs(reflected.xy - vec2(-0.255, 0.265));
        vec2 angular = pane / vec2(0.105, 0.150);
        float windowLight = exp(-dot(angular, angular)) * smoothstep(0.5, 0.82, reflected.z);

        outgoingLight += vec3(0.55, 0.59, 0.64) * windowLight;
        #include <opaque_fragment>
      `,
    );
  };
}

// Cache immutable canvases per identity and eye across edits. Every actor
// owns its GPU textures and can dispose of them independently.
const scleraSources = new Map();
function scleraMap(side, identity) {
  const key = irisSeed(identity, side);
  if (!scleraSources.has(key)) {
    const ctx = canvas(512, 512);
    ctx.putImageData(new ImageData(scleraPixels(side, 512, key), 512, 512), 0, 0);
    if (scleraSources.size >= 4) scleraSources.delete(scleraSources.keys().next().value);
    scleraSources.set(key, ctx);
  }
  return texture(scleraSources.get(key));
}

function iris(color, seed) {
  const c = canvas(512, 512);
  c.putImageData(new ImageData(irisPixels(color, 512, seed, seed !== undefined), 512, 512), 0, 0);
  return texture(c);
}
function apply(base, a, k, weight) {
  const ids = a[k + '$'],
    d = a[k];
  if (!weight || !ids) return;
  for (let j = 0; j < ids.length; j++)
    for (let i = 0; i < 3; i++) base[3 * ids[j] + i] += weight * 0.00001 * d[3 * j + i];
}
// ICT uses one connected surface for both gums, palate and tongue. Bind only
// the forward part of its tongue island, using source indices across LODs.
// Weights fall to zero before the base and sides meet the floor of the mouth.
export function tongueRig(source, neutral) {
  const weights = [];
  for (let i = 0; i < source.length; i++) {
    if (source[i] < 16611 || source[i] > 17038) continue;
    const k = i * 3;
    const weight =
      smooth(-0.018, 0.011, neutral[k + 2]) *
      smooth(0.018, 0.006, Math.abs(neutral[k])) *
      smooth(-0.086, -0.078, neutral[k + 1]);
    if (weight) weights.push([k + 1, weight * 0.006]);
  }
  return (positions, lift) => {
    if (lift) for (const [k, dy] of weights) positions[k] += lift * dy;
  };
}

export function faceRig(r, tier, a, atlas, normals, roughnessMap = null, reflectance = null) {
  const head = new T.Group(),
    neutral = a.pos.slice(),
    dynamic = neutral.slice();
  const id = identities[r.identity];
  apply(neutral, a, id, r.strength * 0.01);
  // Growth of the midface and mandible continues after most skull growth.
  // Keep the orbital rim stable and move both dental arches with the lips.
  const youth = stageOf(r).youth;
  const growth = youth ** 0.82;
  function shape(x, y, z) {
    // Compress the lower face without pulling on the skull or the neck
    // attachment. The internal teeth and tongue share the same deformation.
    const lower = growth * smooth(-0.002, -0.119, y) * smooth(-0.165, -0.119, y);
    const dome = youth * smooth(0.009, 0.087, y);
    const jawTip = lower * smooth(-0.046, -0.009, z);
    const round =
      youth *
      Math.exp(-(((Math.abs(x) - 0.042) / 0.027) ** 2 + ((y + 0.041) / 0.027) ** 2)) *
      smooth(-0.053, -0.008, z);
    const brow = youth * smooth(0.012, 0.066, y) * smooth(-0.06, 0.006, z);

    const cheek = Math.exp(
      -(((x - 0.041) / 0.032) ** 2 + ((y + 0.038) / 0.026) ** 2 + ((z - 0.008) / 0.04) ** 2),
    );
    const nose = Math.exp(-((x / 0.018) ** 2 + ((y + 0.032) / 0.024) ** 2)) * smooth(0, 0.035, z);
    const lips =
      Math.exp(-(((y + 0.068) / 0.016) ** 2)) * smooth(-0.01, 0.016, z) * smooth(0.052, 0.026, Math.abs(x));
    return [
      x *
        (1 +
          0.045 * round +
          0.04 * dome +
          0.036 * brow -
          0.054 * lower -
          0.065 * jawTip +
          r.width * 0.001 +
          r.jaw * 0.0016 * smooth(-0.032, -0.1, y) +
          r.lipWidth * 0.0015 * lips) +
        Math.sign(x) *
          0.00004 *
          r.eyeSpacing *
          smooth(0, 0.025, Math.abs(x)) *
          smooth(0.046, 0.019, Math.abs(y)) *
          smooth(-0.035, 0.001, z),
      y +
        0.019 * lower * smooth(-0.12, -0.024, z) +
        0.009 * dome +
        0.000047 * r.asymmetry * cheek -
        0.055 * smooth(-0.12, -0.196, y),
      z +
        0.0032 * round -
        0.0055 * jawTip +
        0.0028 * brow +
        (r.nose * 0.00011 - 0.0056 * growth) * nose -
        0.045 * smooth(-0.116, -0.187, y),
    ];
  }
  for (let i = 0; i < neutral.length; i += 3)
    neutral.set(shape(neutral[i], neutral[i + 1], neutral[i + 2]), i);
  const animateBrow = ageFace(a, neutral, youth ? 0 : r.maturity);
  const geo = geometry(a, dynamic, a.uv);
  const Skin = reflectance ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
  const skin = new Skin({
    color: atlas ? 'white' : r.tone,
    map: atlas,
    roughness: roughnessMap ? 1 : 0.52,
    roughnessMap,
    normalMap: normals,
    normalScale: new T.Vector2(0.36 - 0.175 * youth + r.age * 0.004, 0.36 - 0.175 * youth + r.age * 0.004),
  });
  if (reflectance) {
    // The portrait chart occupies two thirds of the horizontal atlas.
    // Use raw scalar samples, with 128 neutral, as in the Cycles material.
    const gain = new T.Texture(reflectance);
    gain.repeat.x = 1.5;
    gain.needsUpdate = true;
    skin.ior = 1.4;
    skin.specularColor.setScalar(255 / 128);
    skin.specularColorMap = gain;
  }
  if (tier.face < 2) portraitSkin(skin);
  const mats = {
    skin,
    cavity: new T.MeshStandardMaterial({ color: '#3b1013', side: T.DoubleSide }),
    tongue: new T.MeshStandardMaterial({ color: '#8c3f48', side: T.DoubleSide }),
    teeth: new T.MeshStandardMaterial({ color: '#d5c6ae', roughness: 0.33 }),
    meniscus: new T.MeshStandardMaterial({
      color: '#ebaba3',
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.22,
      roughness: 0.065,
      depthWrite: false,
    }),
    lashes: new T.MeshStandardMaterial({
      color: '#291f1c',
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
    }),
  };
  const mesh = new T.Mesh(
    geo,
    Object.keys(a.groups).map((k) => mats[k]),
  );
  mesh.name = 'head';
  head.add(mesh);
  const eyes = [];
  const shadeEyes = [];
  if (tier.face < 3 && a.eyes.length) {
    const sharedIris = tier.face === 2 ? iris(r.iris) : null;
    for (const [x, y, z] of a.eyes) {
      const eyeball = new T.Group(),
        sign = Math.sign(x);
      let center = new T.Vector3(),
        count = 0;
      // The source stores the eye socket. Track its average identity displacement.
      for (let i = 0; i < a.src.length; i++) {
        const k = a.src[i];
        if (k < 13294 || k >= 14062 || Math.sign(a.pos[i * 3]) !== sign) continue;
        for (let c = 0; c < 3; c++)
          center.setComponent(c, center.getComponent(c) + neutral[i * 3 + c] - a.pos[i * 3 + c]);
        count++;
      }
      eyeball.position.set(x, y, z).addScaledVector(center, 1 / Math.max(count, 1));
      // The socket centroid sits above the visible palpebral opening.
      // Centre the pupil in the resting fissure, leaving space below the upper lid.
      eyeball.position.y += socketLift(r, sign) - 0.00194;
      eyeball.position.z += socketDepth(r, sign) - 0.00045;
      const radius = 0.01523;
      const ball = new T.Mesh(
        new T.SphereGeometry(radius, 40, 24),
        new T.MeshStandardMaterial({ color: '#837b77', roughness: 0.28 }),
      );
      ball.name = 'sclera';
      // A curved corneal cap instead of a flat decal floating over the lids.
      const cap = new T.SphereGeometry(0.01534, 56, 12, 0, 2 * Math.PI, 0, 0.409);
      cap.rotateX(Math.PI / 2);
      const { position, uv } = cap.attributes;
      for (let j = 0; j < position.count; j++)
        uv.setXY(j, 0.5 + position.getX(j) / 0.01225, 0.5 + position.getY(j) / 0.01225);
      const map = sharedIris ?? iris(r.iris, irisSeed(r.identity, sign));
      // At normal incidence Three's clear coat reflects about 4%.
      // A tear layer at IOR 1.336 reflects about 2.1%.
      const pigment = tier.face < 2
        ? new T.MeshPhysicalMaterial({
            map, roughness: 0.36, specularIntensity: 0, clearcoat: 0.52, clearcoatRoughness: 0.065,
          })
        : new T.MeshStandardMaterial({ map, roughness: 0.18 });
      const disc = new T.Mesh(cap, pigment);
      disc.name = 'iris';
      const glint = new T.Mesh(
        new T.SphereGeometry(0.00065, 10, 8),
        new T.MeshBasicMaterial({ color: 0xfff7e6 }),
      );
      glint.position.set(-0.002, 0.0022, 0.01507);
      glint.name = 'reflection';
      if (tier.face < 2) {
        // The exposed hemisphere uses the same eye-local XY basis as the iris.
        // Attach vessels to the rotating globe, independent of lid deformation.
        ball.material.map = scleraMap(sign, r.identity);
        const globe = ball.geometry.attributes;
        for (let i = 0; i < globe.position.count; i++)
          globe.uv.setXY(i, 0.5 + globe.position.getX(i) / (2 * radius), 0.5 + globe.position.getY(i) / (2 * radius));
        portraitEye(ball.material);
        portraitEye(disc.material, true);
        glint.visible = false;
        const margin = upperMargin(a, sign, tier.face, true);
        const point = new T.Vector3();
        for (const surface of [ball, disc]) {
          const vertices = surface.geometry.attributes.position;
          const color = new T.BufferAttribute(new Uint8Array(vertices.count * 3), 3, true);
          surface.geometry.setAttribute('color', color);
          surface.material.vertexColors = true;
          shadeEyes.push(() => {
            const shade = margin(dynamic);
            for (let i = 0; i < vertices.count; i++) {
              point.fromBufferAttribute(vertices, i).applyQuaternion(eyeball.quaternion).add(eyeball.position);
              const value = shade(point.x, point.y);
              color.setXYZ(i, value, value, value);
            }
            color.needsUpdate = true;
          });
        }
      }
      eyeball.add(ball, disc, glint);
      eyes.push(eyeball);
      head.add(eyeball);
    }
  }
  const hair = groom(r, tier, shape, neutral, a.src);
  head.add(hair.mesh);
  // Cycles shades individual welded teeth separately. Leave its source
  // pigmentation intact while baking occlusion into the WebGL preview.
  const incisorEdges = [];
  const shading = tier.face < 2 ? hair.roots.slice() : hair.roots;
  if (tier.face < 2) {
    tintMouth(a, shading, r.dentalShade, incisorEdges);
    for (const [name, roughness] of [['teeth', 0.46], ['cavity', 0.84], ['tongue', 0.72]]) {
      const mat = mats[name];
      mat.userData.bindSurface = { color: mat.color.toArray(), roughness: mat.roughness };
      mat.vertexColors = true;
      mat.roughness = roughness;
    }
    mats.teeth.color.setScalar(1);
    // Small diffuse bounce from inside the lips, as in the film shader.
    mats.teeth.emissive.setRGB(0.012, 0.009, 0.007);
  }
  geo.setAttribute('color', new T.BufferAttribute(shading, 3));
  skin.vertexColors = true;
  // Blend the two normals along each split UV seam of the source skin.
  const seams = new Map();
  for (let i = 0; i < a.src.length; i++) {
    const id = a.src[i];
    if (id >= 11248) continue;
    if (!seams.has(id)) seams.set(id, []);
    seams.get(id).push(i);
  }
  const duplicates = [...seams.values()].filter((g) => g.length > 1);
  const temp = new T.Vector3(),
    sum = new T.Vector3();
  head.scale.setScalar(headScale(r));
  const keys = a.keys.filter((k) => !k.startsWith('id'));
  // Refit the lower scan in the moving chest's local frame. Use the original
  // polar angle so that UVs and the silhouette stay continuous into the jaw.
  const neck = [];
  for (let i = 0; i < a.src.length; i++) {
    const k = i * 3,
      depth = -neutral[k + 1];
    if (a.src[i] >= 11248) continue;
    // A short neck can put the back of the skull below the crew edge.
    // Include that scan patch even where ordinary neck blending is zero.
    const rear = smooth(-0.104, -0.139, a.pos[k + 2]) * smooth(-0.040, -0.086, a.pos[k + 1]);
    const high = depth < 0.108 - 0.02 * youth;
    if (high && !rear) continue;
    const x = neutral[k],
      z = neutral[k + 2];
    const back = 0.086 + 0.018 * smooth(0.109, 0.155, depth) + 0.045 * smooth(0.116, 0.242, depth);
    const angle = Math.atan2(x, z + back);
    const side = Math.sin(angle),
      front = Math.cos(angle);
    // Preserve the underside of the chin at the front, blend earlier at the sides.
    const nape = youth * (0.52 + 0.48 * smooth(0.52, -0.55, front));
    // With a proportionally larger skull, the underside reaches the
    // throat earlier. A late handoff reverses the first rows of the neck.
    const throat = youth * smooth(0.2, 0.9, front);
    const mix = high ? 0 : smooth(
      0.102 - 0.018 * nape + 0.027 * Math.max(0, front) - 0.024 * throat,
      0.173 - 0.031 * nape - 0.016 * throat, depth,
    );
    const spread = smooth(0.126, 0.214, depth);
    const tendon = Math.exp(-(((Math.abs(side) - (0.82 - 0.58 * spread)) / 0.14) ** 2)) * Math.max(0, front);
    neck.push({ k, depth, mix, side, front, spread, tendon, rear });
  }
  const point = new T.Vector3(),
    inverse = new T.Quaternion();
  // Soften the skin where the crew band touches it. At the garment edge
  // preserve a few mm of ease. The lower mesh ends inside the knit,
  // so taper its hidden edge behind the facing even well below the rim.
  const throat = throatProfile(r, youth);
  function followRim(p, rim) {
    const a = Math.atan2(p.x, p.z);
    let j = 0;
    while (j < rim.length && rim[j].angle < a) j++;
    const lo = rim[(j + rim.length - 1) % rim.length],
      hi = rim[j % rim.length];
    const before = j ? lo.angle : lo.angle - 2 * Math.PI;
    const after = j < rim.length ? hi.angle : hi.angle + 2 * Math.PI;
    const t = (a - before) / Math.max(1e-7, after - before);
    const h = p.y - (lo.y + t * (hi.y - lo.y));
    const contact = smooth(0.035, 0.004, h);
    if (contact === 0) return h;
    const d = Math.hypot(p.x, p.z);
    const covered = smooth(-0.002, -0.014, h);
    const limit = lo.radius + t * (hi.radius - lo.radius) - 0.002 - 0.24 * Math.max(0, h) - 0.003 * covered;
    const shift = Math.min(0.008 * (1 - covered), Math.max(-0.012 - 0.036 * covered, limit - d)) * contact;
    const factor = 1 + shift / Math.max(0.001, d);
    p.x *= factor;
    p.z *= factor;
    return h;
  }
  const local = new T.Vector3(),
    untwist = new T.Quaternion();
  const relative = new T.Euler(0, 0, 0, 'YXZ');
  const turn = new T.Quaternion();
  function seatNeck({ collar, eye, rotation }, jaw) {
    inverse.copy(rotation).invert();
    untwist.copy(collar.orientation).invert();
    relative.setFromQuaternion(turn.copy(untwist).multiply(rotation));
    for (const { k, depth, mix, side, front, spread, tendon, rear } of neck) {
      // Taper into the trapezius at the sides, leaving a shallow hollow
      // beside the two oblique muscles. The larynx follows the mandible
      // slightly, fading to zero before the chest attachment.
      const foot = smooth(0.118, 0.205, depth);
      const sideSlope = foot * (1 - foot) * side * side;
      const width = (0.048 * collar.bulk + 0.036 * spread + 0.021 * sideSlope) * collar.span;
      const larynx = Math.exp(-((side / 0.32) ** 2 + ((depth - 0.17 + jaw * 0.008) / 0.014) ** 2));
      const hollow = Math.exp(-(((Math.abs(side) - 0.43) / 0.16) ** 2)) * front * front;
      const radius =
        0.049 * collar.bulk +
        0.022 * spread +
        0.0074 * tendon +
        Math.max(0, front) * (0.0062 * larynx - 0.0048 * hollow - 0.005 * foot) +
        0.007 * Math.max(0, -front) * smooth(0.12, 0.18, depth);
      const y = 0.19 - depth + collar.extension * (1 - foot);
      point
        .set(side * width, y, 0.014 * (1 - spread) + front * radius)
        .applyQuaternion(collar.orientation)
        .add(collar.origin)
        .sub(eye)
        .applyQuaternion(inverse)
        .divideScalar(head.scale.x);
      dynamic[k] += (point.x - dynamic[k]) * mix;
      dynamic[k + 1] += (point.y - dynamic[k + 1]) * mix;
      dynamic[k + 2] += (point.z - dynamic[k + 2]) * mix;
      if (collar.rim) {
        local
          .fromArray(dynamic, k)
          .multiplyScalar(head.scale.x)
          .applyQuaternion(rotation)
          .add(eye)
          .sub(collar.origin)
          .applyQuaternion(untwist);
        if (rear) {
          // Near the rear centre the uncorrected neck can lie on the
          // polar axis. Give it posterior depth before sampling the rim.
          const across = local.x / (0.064 * collar.span);
          const arch = smooth(0.033, 0.094, local.y);
          const extent = (0.037 - 0.028 * arch) * Math.sqrt(Math.max(0, 1 - across * across));
          const blend = rear * smooth(0.134, 0.068, local.y);
          local.z -= blend * Math.max(0, local.z + extent);
        }
        const clearance = followRim(local, collar.rim);
        throat(local, clearance, depth, relative.y, relative.z, jaw);
        local
          .applyQuaternion(collar.orientation)
          .add(collar.origin)
          .sub(eye)
          .applyQuaternion(inverse)
          .divideScalar(head.scale.x)
          .toArray(dynamic, k);
      }
    }
  }
  const lowerLids = weightedLids(a);
  const seatLids = tier.face === 0 ? lidContact(a) : null;
  const fold = tier.face === 0 ? lidFold(a, youth ? 0 : r.maturity) : null;
  // Bind scalp, eye sockets and neck weights once. Each sculpt starts
  // from the same aged rest shape so dragging back never accumulates error.
  let unedited;
  function reshape(next) {
    if (!unedited && !(next.cheekVolume || next.noseWidth || next.chinDepth)) return;
    if (!unedited) unedited = neutral.slice();
    else neutral.set(unedited);
    sculptFace(a, neutral, next, youth);
  }
  // Front locks share the shell, shader and root shading of the original
  // groom. Keep the attached mesh and its place in the export traversal.
  function reframe(next) {
    if (!tier.hairs || next.length <= 20) return;
    const fresh = groom(next, tier, shape, unedited || neutral, a.src);
    const old = hair.mesh.geometry;
    hair.mesh.geometry = fresh.mesh.geometry;
    fresh.mesh.material.dispose();
    old.dispose();
    hair.guides = fresh.guides;
    hair.move = fresh.move;
    hair.offset = fresh.offset;
  }
  reshape(r);
  const liftTongue = tongueRig(a.src, neutral);
  const reachTongue = tongueReachRig(a.src, a.pos);
  let supportCorners;
  const seatLips = tier.face === 0 ? lipContact(a) : null;
  const seatIncisors = tier.face === 0 ? incisorContact(a) : null;
  const moveCheeks = cheekRig(a, r.cheekDetail);
  const moveCorners = speechRig(a, r.speechTension);
  const shapeLips = lipProfile(a, r.lipFullness);
  const compressOrbit = tier.face < 2 ? orbitalRig(a, 100) : null;
  function animate(values, t, state, eyeSmile = r.eyeSmile ?? 0, rounding = r.crownRound ?? 0, lidWeight = r.lidWeight ?? 0,
    restraint = r.restraint, smileBias = r.smileBias, cornerSupport = r.cornerSupport) {
    if (keys.length) values = smileResponse(values, restraint, smileBias);
    dynamic.set(neutral);
    const close = contactWeight(a.lip, id, r.strength * 0.01, values);
    for (const k of keys) apply(dynamic, a, k, k === 'mouthClose' ? close : values[k]);
    animateBrow?.(dynamic, values);
    moveCheeks?.(dynamic, values);
    moveCorners?.(dynamic, values);
    shapeLips?.(dynamic);
    compressOrbit?.(dynamic, values, eyeSmile);
    lowerLids(dynamic, values, lidWeight);
    fold?.(dynamic, values);
    seatLids?.(dynamic, values);
    seatIncisors?.(dynamic, values.incisorContact, values.autoSeal, values.incisorExit, values.incisorLead);
    seatLips?.(dynamic, values.autoSeal);
    // A contact midpoint can clear the incisor tips but still intersect
    // the curved crown at the edges of the gesture.
    if (values.incisorGuard) seatIncisors?.(dynamic, 0, 0, values.incisorGuard);
    if (cornerSupport && tier.face === 0) {
      supportCorners ??= cornerRig(a);
      supportCorners(dynamic, cornerSupport);
    }
    if (rounding) for (const [k, cut] of incisorEdges) dynamic[k] += cut * rounding / 100;
    if (state?.collar) seatNeck(state, values.jawOpen ?? 0);
    liftTongue(dynamic, values.tongueLift);
    reachTongue?.(dynamic, values.tongueReach, values.autoSeal);
    // A shared fixation approximately one metre away. The visual axis
    // is slightly nasal of the optical axis, so compensate on each side.
    for (const e of eyes) {
      const convergence = Math.atan2(Math.abs(e.position.x), optics.distance);
      const optical = values.gazeX + Math.sign(e.position.x) * (optics.angleKappa - convergence);
      e.rotation.set(-values.gazeY, optical, 0);
    }
    for (const shade of shadeEyes) shade();
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    const normal = geo.attributes.normal;
    for (const ids of duplicates) {
      sum.set(0, 0, 0);
      for (const i of ids) sum.add(temp.fromBufferAttribute(normal, i));
      sum.normalize();
      for (const i of ids) normal.setXYZ(i, sum.x, sum.y, sum.z);
    }
    hair.move(state?.hairOffset);
  }
  function shadeMouth(amount) {
    if (tier.face >= 2) return;
    tintMouth(a, shading, amount);
    geo.attributes.color.needsUpdate = true;
  }
  return { head, hair, animate, mesh, shadeMouth, reshape, reframe };
}
