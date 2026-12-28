import { Vector3 as V, Matrix4, Quaternion, Euler } from 'three';
import { stageOf, skullGrowth } from './recipe.mjs';
import { smooth } from './performance.mjs';

const yAxis = new V(0, 1, 0);
const rotation = (axis, angle) => new Quaternion().setFromAxisAngle(axis, angle);
export function makeRig(asset, r) {
  const { joints, J, W, anim, count, ix, groups } = asset;
  const bind = joints.map((j) => new V(...j.slice(2)));
  const ids = Object.fromEntries(joints.map(([name], i) => [name, i]));
  const keys = Object.keys(groups),
    slot = new Uint8Array(count);
  let start = 0;
  keys.forEach((key, i) => {
    for (const v of ix.subarray(start, (start += groups[key]))) slot[v] = i;
  });
  const height = r.height / 177;
  const extension = (r.neckLength ?? 0) * 0.001;
  const girth = (r.neckWidth ?? 0) * 0.001;
  const stage = stageOf(r),
    youth = stage.youth;
  const mass = (r.weight - stage.weight[2]) / ((stage.weight[2] * 2) / 3),
    fat = (r.fat - 18) / 27,
    muscle = (r.muscle - 36) / 19;
  const bulk = 0.13 * mass + 0.1 * fat,
    leg = 1 - 0.106 * youth + 0.0008 * r.legs - 0.0005 * r.torso;
  const hip = 0.0016 * r.hips + 0.38 * bulk,
    shoulder = 0.0015 * r.shoulders + 0.05 * muscle - 0.045 * youth;
  // Shorter legs and a lower shoulder line make room for the larger head.
  // Keep the skull crown at the same height relative to the soles.
  const eyeDrop = 0.042 * youth;
  const stature = (y) =>
    y <= 0.915
      ? y * leg
      : y +
        0.915 * (leg - 1) * (1 - smooth(0.915, 1.6, y)) -
        youth * 0.057 * smooth(0.915, 1.38, y) +
        0.015 * youth * smooth(1.46, 1.61, y);
  // Apply a single deformation field to garment, joint centres and audit samples.
  // Translations at limb roots blend by original skin weights.
  function fit(point, weights, material = '') {
    let { x, y, z } = point;
    const side = Math.sign(x),
      ax = Math.abs(x);
    const arm = weights[0],
      hand = weights[1],
      foot = weights[2];
    const waist = Math.exp(-(((y - 1.04) / 0.2) ** 2));
    const chest = Math.exp(-(((y - 1.28 + 0.00024 * r.bustShape) / (0.102 + 0.00022 * r.bustShape)) ** 2));
    const seat = Math.exp(-(((y - 0.87) / 0.14) ** 2));
    const frame = (1 - smooth(0.91, 1.31, y)) * hip + smooth(0.91, 1.31, y) * shoulder;
    const ease = { Regular: 0, Tailored: -0.016, Loose: 0.075 }[r.fit];
    const cloth = ['varsity', 'sleeves', 'tee', 'denim'].includes(material)
      ? ease * (material === 'tee' ? 0.45 : 1)
      : 0;
    const upper = smooth(0.44, 0.85, y);
    const dx =
      x * ((frame + waist * bulk + chest * 0.04 * muscle + cloth) * upper + (1 - upper) * hip * 0.62);
    const dz =
      (z - 0.02) * (bulk * (waist + 0.46 * seat + 0.51 * chest) + muscle * 0.1 * chest + cloth) +
      chest * smooth(0.03, 0.14, z) * r.bust * 0.00049 * (1 - 0.4 * Math.min(1, ax / 0.17)) -
      seat * smooth(0.02, -0.09, z) * r.hipShape * 0.00032;
    const a = 0.001 * r.arms - 0.124 * youth,
      handSize = (0.0019 * r.hands + 0.09 * youth) * hand;
    const gain = 0.07 * muscle + 0.35 * bulk + cloth;
    const midY = 1.34 - Math.min(0.34, Math.max(0, (ax - 0.19) * 1.12));
    const armX = x + side * (0.193 * shoulder + (ax - 0.193) * a + (ax - 0.51) * handSize);
    const armY =
      stature(1.34) + (y - 1.34) * (1 + a) + (y - midY) * gain * (1 - hand) + (y - 1.006) * handSize;
    const armZ =
      z +
      (z - 0.02) * a +
      (z - 0.2) * handSize +
      (z - 0.02 - Math.max(0, ax - 0.38) * 1.36) * gain * (1 - hand);
    // Let the neckline follow a wider neck without scaling the entire jacket.
    // Use the same rest-space field for all seam duplicates, including sleeves.
    const opening = smooth(1.33, 1.455, y) * smooth(0.155, 0.082, Math.hypot(x, z - 0.019));
    const allowance = material ? opening * girth * 0.7 : 0;
    // Shape the ribbed bands in bind space. The stand rolls in and down
    // over the shoulders and opens towards the placket. The inner crew
    // neck lies lower in front and follows the nape at the back.
    const result = new V(
      x + x * allowance + dx + (armX - x - dx) * arm + (ax - 0.195) * side * foot * r.feet * 0.0016,
      stature(y) * (1 - arm) + armY * arm,
      z + dz + (armZ - z - dz) * arm + (z - 0.014) * foot * r.feet * 0.0018,
    );
    // Reserve room for the undershirt and jeans beneath the knitted hem.
    // Resolve the gap in each drape before mixing walk phases so that it
    // follows the pelvis rather than expanding along fixed world axes.
    if (material === 'tee' || material === 'varsity') {
      const outer = material === 'varsity';
      const hem = smooth(outer ? 0.96 : 0.911, outer ? 0.871 : 0.808, y);
      const thigh = smooth(0.032, 0.112, z) * smooth(0.925, 0.802, y);
      const seatEase = smooth(0.014, -0.054, z);
      const easeMm = outer ? 13 + 8 * seatEase : 5 + 16 * seatEase * smooth(0.834, 0.785, y);
      const space =
        ((easeMm * hem + (outer ? 17 : 14) * thigh) * 0.001) / Math.max(0.09, Math.hypot(x, z - 0.02));
      result.x += x * space;
      result.z += (z - 0.02) * space;
      if (outer) {
        const placket = smooth(0.135, 0.066, ax) * smooth(0.971, 1.044, y) * smooth(1.403, 1.306, y);
        result.z += 0.0075 * placket * smooth(0.05, 0.126, z);
      } else {
        const armhole =
          smooth(0.166, 0.205, ax) *
          smooth(0.257, 0.222, ax) *
          smooth(1.134, 1.201, y) *
          smooth(1.282, 1.229, y) *
          smooth(0.028, -0.018, z);
        // Let the front hem ride up over the flexed thigh instead of
        // stretching the jersey away from the leg along its entire length.
        result.y += 0.026 * thigh * smooth(0.845, 0.782, y);
        result.x -= 0.002 * armhole * side;
        result.z -= 0.012 * armhole;
      }
    }
    if (material === 'sleeves' && ax > 0.395) {
      // Make room inside the cuff in the plane normal to the forearm.
      // Use its own wrist pivot so hand length and elbow flexion are independent.
      const wrist = bind[ids[side > 0 ? 'hand_l' : 'hand_r']];
      const elbow = bind[ids[side > 0 ? 'lowerarm_l' : 'lowerarm_r']];
      const axis = wrist.clone().sub(elbow).normalize();
      const radial = point.clone().sub(wrist);
      const along = radial.dot(axis);
      radial.addScaledVector(axis, -along);
      const band = smooth(-0.088, -0.015, along) * smooth(0.08, 0.045, along);
      result.addScaledVector(radial, band * 0.095);
    }
    if (y > 1.32 && ax < 0.21) {
      const front = smooth(0.024, 0.085, z);
      const back = smooth(0.023, -0.031, z);
      if (material === 'tee') {
        // The crew is cut on a slope. Lift its joining seam toward the
        // folded edge using the same field on both sides of the UV split.
        // Keep the inside lip seated against the existing neck contour.
        // The loose body has extra ease below the seam. Let the elastic
        // crew recover toward the neck instead of widening by that amount.
        const recovery = Math.max(0, ease) * 0.34 * opening;
        result.x -= x * recovery;
        result.z -= (z - 0.02) * recovery;
        const across = y + 0.39 * z;
        const seam = smooth(1.39, 1.449, across) * smooth(1.477, 1.449, across);
        const band = smooth(0.115, 0.082, Math.hypot(x, z - 0.019));
        const tension = Math.sin(76 * x + 33 * z) + 0.45 * Math.sin(173 * x - 82 * z);
        result.y += band * seam * (0.0076 + 0.0028 * front + 0.0016 * tension);
        result.y -= (0.005 + 0.0019 * tension + 0.026 * x) * front * opening;
        result.z += 0.0017 * tension * band * seam * front;
        result.z += (0.001 * front + 0.01 * back) * opening;
      } else if (material === 'varsity' || material === 'sleeves') {
        const rise = smooth(1.452, 1.492, y + 0.39 * z);
        const stand = rise * smooth(0.131, 0.101, Math.hypot(x, z - 0.02));
        const fold = Math.sin(112 * x + 76 * z);
        result.y -= stand * (0.014 + 0.003 * side + 0.0025 * fold);
        result.x -= stand * (0.076 * x * (1 - front) + 0.002 * fold);
        result.z += stand * (0.01 * back + 0.006 * front + 0.002 * fold);
        // Roll the high side panels toward the tee, fading out before
        // the nape and placket where the two layers already sit close.
        const roll = stand * smooth(0.044, 0.086, ax) * smooth(-0.045, 0, z) * smooth(0.078, 0.031, z);
        // The stand loses room over a narrow shoulder. Reserve the
        // extra space for the inner crew, especially in tailored fits.
        const travel = 0.007 + 0.0045 * smooth(-0.08, 0, shoulder) + Math.min(0, ease) * 0.09;
        result.x -= side * travel * roll;
        result.y -= 0.004 * roll;
        // Spread the leading edges of the open jacket over the ribbing.
        // A slight unequal pull keeps the edges off the same horizontal.
        const lapel = front * smooth(1.343, 1.431, y) * smooth(0.103, 0.035, ax);
        result.x += side * lapel * (0.014 + side * 0.004);
        result.y -= lapel * (0.0035 - side * 0.003);
        result.z += lapel * (0.007 - side * 0.002);
        // Compression between the high point of the arm and the collar seam.
        const panel = smooth(1.32, 1.404, y) * smooth(0.21, 0.146, ax) * smooth(0.065, 0.1, ax);
        const crease = y - 1.418 + (ax - 0.12) * 0.47 - 0.2 * z + x * 0.055;
        const gather =
          Math.exp(-((crease / 0.009) ** 2)) - 0.68 * Math.exp(-(((crease + 0.015) / 0.012) ** 2));
        result.y += panel * 0.004 * gather;
        result.z += panel * front * 0.005 * gather;
      }
    }
    return result;
  }
  function weightsFor(name) {
    return [
      /arm|hand|index|middle|ring|pinky|thumb/.test(name),
      /hand|index|middle|ring|pinky|thumb/.test(name),
      /foot|ball/.test(name),
    ].map(Number);
  }
  const tags = joints.map(([key]) => weightsFor(key));
  const rest = bind.map((v, i) => fit(v, tags[i]));
  function fitSurface(raw, j, w, slots) {
    const target = new Float32Array(raw.length);
    const v = new V();
    for (let i = 0; i < raw.length / 3; i++) {
      const blend = [0, 0, 0];
      for (let k = 4 * i; k < 4 * i + 4; k++)
        for (let c = 0; c < 3; c++) blend[c] += (tags[j[k]][c] * w[k]) / 255;
      fit(v.fromArray(raw, i * 3), blend, slots ? keys[slots[i]] : '').toArray(target, i * 3);
    }
    return target;
  }
  // Keep the skull rooted at the cervical joint. The original scan has a
  // shorter jaw-to-eye distance than the body used to fit this wardrobe.
  rest[ids.head].y += extension - 0.015;
  const drapes = Array.from({ length: 4 }, (_, d) =>
    fitSurface(
      Float32Array.from(
        asset.drape.subarray(d * count * 3, (d + 1) * count * 3),
        (x, i) => (x + (d ? asset.drape[i] : 0)) / 12000,
      ),
      J,
      W,
      slot,
    ),
  );
  // Width samples from the two widest upper-leg points of varsity.v1
  // in the reference drape. Refit the same points at every LOD so the
  // arm chain never reacts to a vertex disappearing in a smaller mesh.
  const envelope = Math.max(
    ...[new V(0.21825, 0.71725, 0.0174), new V(0.2151, 0.7782, 0.0554)].map(
      (p) => fit(p, [0, 0, 0], 'denim').x,
    ),
  );
  const matrix = new Matrix4(),
    unit = new V(1, 1, 1),
    eye = new V(...asset.eye);
  eye.y += extension - 0.015 - eyeDrop;
  // Center skull growth over the cervical pivot, not the pupils. A fixed
  // pupil position would move the entire extra depth behind the shoulders.
  eye.z += (asset.eye[2] - bind[ids.head].z) * skullGrowth(r);
  const boneCount = joints.length,
    rows = anim.length / 12 / boneCount - 1;
  const rotations = [],
    points = [],
    palette = joints.map(() => new Matrix4());
  const temp = new V(),
    q = new Quaternion();
  function read(row, i) {
    const o = (row * boneCount + i) * 12;
    return matrix.set(...anim.subarray(o, o + 12), 0, 0, 0, 1);
  }
  function skin(raw, j, w, result) {
    for (let i = 0; i < raw.length / 3; i++) {
      const k = 3 * i,
        x = raw[k],
        y = raw[k + 1],
        z = raw[k + 2];
      let a = 0,
        b = 0,
        c = 0;
      for (let n = 4 * i; n < 4 * i + 4; n++) {
        if (!w[n]) continue;
        const e = palette[j[n]].elements,
          s = w[n] / 255;
        a += (e[0] * x + e[4] * y + e[8] * z + e[12]) * s;
        b += (e[1] * x + e[5] * y + e[9] * z + e[13]) * s;
        c += (e[2] * x + e[6] * y + e[10] * z + e[14]) * s;
      }
      result[k] = a;
      result[k + 1] = b;
      result[k + 2] = c;
    }
    return result;
  }
  const mixed = new Float32Array(count * 3),
    positions = new Float32Array(count * 3);
  const delta = (i, p) => rest[i].clone().sub(rest[p]).applyQuaternion(rotations[p]);
  // Analytic two-link solve. Rotate the entire downstream chain by the wrist correction.
  function solve(a, b, c, target, pole) {
    const root = points[a],
      u = delta(b, a),
      v = delta(c, b),
      len = u.length(),
      low = v.length();
    const axis = target.clone().sub(root),
      d = Math.max(Math.abs(len - low) + 1e-5, Math.min(axis.length(), len + low - 1e-5));
    axis.normalize();
    const along = (len * len - low * low + d * d) / (2 * d);
    const bend = pole
      .addScaledVector(axis, -pole.dot(axis))
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, len * len - along * along)));
    const next = bend.addScaledVector(axis, along),
      end = axis.multiplyScalar(d).sub(next);
    rotations[a].premultiply(new Quaternion().setFromUnitVectors(u.normalize(), next.clone().normalize()));
    rotations[b].premultiply(new Quaternion().setFromUnitVectors(v.normalize(), end.clone().normalize()));
    points[b] = root.clone().add(next);
    points[c] = points[b].clone().add(end);
  }
  // The inner folded edge of varsity.v1 has a stable chart coordinate.
  // Work in the neck joint's frame. This avoids a round collar assumption,
  // and handles the lower neckline in front and any asymmetry in the drape.
  const rim = [];
  for (let i = 0; i < count; i++)
    if (asset.knit?.[2 * i] === 255 && Math.abs(asset.uv[2 * i + 1] / 65535 - 0.254375) < 1e-5)
      rim.push({ index: 3 * i, angle: 0, radius: 0, y: 0 });
  function opening() {
    if (rim.length < 8) return null;
    const unturn = q.copy(rotations[ids.spine_03]).invert();
    for (const row of rim) {
      temp.fromArray(positions, row.index).sub(points[ids.neck_01]).applyQuaternion(unturn);
      row.angle = Math.atan2(temp.x, temp.z);
      row.radius = Math.hypot(temp.x, temp.z);
      row.y = temp.y;
    }
    return rim.sort((a, b) => a.angle - b.angle);
  }
  function pose(mode, seconds, face) {
    const walk = mode === 'Walk',
      phase = (((seconds / 1.3333333333) % 1) + 1) % 1;
    const frame = phase * rows,
      l = Math.floor(frame),
      t = frame - l;
    const a = walk ? 1 + l : 0,
      b = walk ? 1 + ((l + 1) % rows) : 0;
    points.length = 0;
    for (let i = 0; i < boneCount; i++) {
      const ro = (rotations[i] ??= new Quaternion());
      ro.setFromRotationMatrix(read(a, i));
      if (walk) ro.slerp(q.setFromRotationMatrix(read(b, i)), t);
      if (!walk && i === ids.head) ro.setFromEuler(new Euler(face.neckPitch, face.neckYaw, face.neckRoll));
      if (
        (mode === 'Turn' || face.torsoYaw) &&
        /spine_03|arm|clavicle|hand|neck|head|index|middle|thumb|ring|pinky/.test(joints[i][0])
      )
        ro.premultiply(rotation(yAxis, face.torsoYaw ?? 0.67 * Math.sin(seconds * 2)));
    }
    function locate(i) {
      if (points[i]) return points[i];
      const p = joints[i][1];
      if (p < 0 || i === ids.pelvis) {
        const origin = bind[i].clone().applyMatrix4(read(a, i));
        if (walk) origin.lerp(temp.copy(bind[i]).applyMatrix4(read(b, i)), t);
        origin.y += 0.915 * (leg - 1);
        if (mode === 'Sit') {
          origin.y -= 0.396 * leg;
          origin.z -= 0.31;
        }
        return (points[i] = origin);
      }
      const position = locate(p).clone().add(delta(i, p));
      // Author inhalation separately from jaw motion. Move the sternum and
      // clavicles before solving wrist targets, so held objects stay put.
      if (face.chestLift) {
        if (i === ids.spine_03)
          position.addScaledVector(temp.set(0, 0.004, 0.003).applyQuaternion(rotations[i]), face.chestLift);
        if (i === ids.clavicle_l || i === ids.clavicle_r) position.y += 0.002 * face.chestLift;
      }
      return (points[i] = position);
    }
    locate(ids.pelvis);
    for (const s of ['l', 'r']) {
      const hip = ids['thigh_' + s],
        knee = ids['calf_' + s],
        ankle = ids['foot_' + s];
      locate(ankle);
      if (walk) {
        // Lock the ball of each planted foot against the forward travel of the root.
        // Blend in after heel strike and release before toe-off.
        const f = (phase + (s === 'l' ? 0 : 0.5)) % 1;
        const weight = smooth(0.09, 0.19, f) * smooth(0.6, 0.49, f);
        if (weight > 0) {
          const toe = ids['ball_' + s],
            target = points[ankle].clone();
          const ball = target.clone().add(delta(toe, ankle));
          target.z += weight * ((0.446 - 1.104 * f) * leg - ball.z);
          target.y += weight * (0.01 * leg - ball.y);
          solve(hip, knee, ankle, target, new V(0, 0, 1));
        }
      }
      if (mode === 'Sit') {
        solve(hip, knee, ankle, new V(s === 'l' ? 0.145 : -0.145, 0.087, 0.135), new V(0, 1, 1));
        rotations[ankle].identity();
        rotations[ids['ball_' + s]].identity();
      }
    }
    // Let a free arm swing outside the fitted hip. Rotate the entire chain
    // together about the shoulder, preserving the capture's elbow bend,
    // pronation and stride phase. Authored world targets take precedence.
    for (const side of ['l', 'r']) {
      if (face.targets?.['hand_' + side] || (mode === 'Reach' && side === 'l')) continue;
      const hand = ids['hand_' + side],
        elbow = ids['lowerarm_' + side],
        shoulder = ids['upperarm_' + side];
      const offset = locate(hand).clone().sub(points[ids.pelvis]);
      const sense = side === 'l' ? 1 : -1;
      const near = smooth(0.34, 0.18, Math.abs(offset.z)) * smooth(0.1, -0.055, offset.y);
      const clearance = envelope + (walk ? 0.09 : 0.058);
      // A smooth maximum retains the outward arc without a hard stop.
      const gap = clearance - sense * offset.x;
      const want = (gap + Math.hypot(gap, 0.032)) * 0.5 * near;
      // In the seated pose the raised thigh occupies the space below
      // the forward wrist. Bring that forearm up toward the torso.
      const lift = mode === 'Sit' ? smooth(0.14, 0.25, offset.z) * 0.34 : 0;
      if (!want && !lift) continue;
      const length = Math.max(0.34, points[shoulder].y - points[hand].y);
      const turn = rotation(new V(0, 0, 1), sense * Math.min(0.215, Math.asin(Math.min(0.9, want / length))));
      if (lift) turn.premultiply(rotation(new V(1, 0, 0), -lift));
      for (let j = 0; j < boneCount; j++) {
        if ((j === shoulder || j === elbow || tags[j][1]) && joints[j][0].endsWith('_' + side))
          rotations[j].premultiply(turn);
      }
      points[elbow] = points[hand] = null;
    }
    // Wrist targets use stage metres relative to the actor origin before sole correction.
    for (const side of ['l', 'r']) {
      const key = 'hand_' + side;
      // The demo reach uses a lower shelf for smaller actors. An authored
      // prop stays at its explicit world position even when out of reach.
      const fallback = youth
        ? [0.245 * height, (1.26 - 0.084 * youth) * height, (0.455 - 0.06 * youth) * height]
        : [0.245, 1.26, 0.455];
      const target = face.targets?.[key] ?? (mode === 'Reach' && side === 'l' ? fallback : null);
      if (!target) continue;
      const i = ids['lowerarm_' + side],
        old = rotations[i].clone().invert();
      locate(ids[key]);
      solve(
        ids['upperarm_' + side],
        i,
        ids[key],
        new V(...target).divideScalar(height),
        new V(side === 'l' ? 0.4 : -0.4, -1, 0),
      );
      const d = rotations[i].clone().multiply(old);
      joints.forEach(([joint], n) => {
        if (tags[n][1] && joint.endsWith('_' + side)) rotations[n].premultiply(d);
      });
    }
    for (let i = 0; i < boneCount; i++) {
      const q = rotations[i],
        p = locate(i);
      palette[i].compose(temp.copy(rest[i]).applyQuaternion(q).negate().add(p), q, unit);
    }
    if (walk) {
      const at = phase * asset.walk.length,
        k = Math.floor(at),
        f = at - k;
      const blend = asset.walk[k].map((v, c) => v * (1 - f) + asset.walk[(k + 1) % asset.walk.length][c] * f);
      for (let i = 0; i < mixed.length; i++)
        mixed[i] = blend[0] * drapes[1][i] + blend[1] * drapes[2][i] + blend[2] * drapes[3][i];
    }
    skin(walk ? mixed : drapes[0], J, W, positions);
    // Corrective at hip flexion. The lower edge gathers above the thighs.
    if (mode === 'Sit') {
      const pivot = points[ids.pelvis];
      for (let i = 0; i < count; i++) {
        const name = keys[slot[i]];
        if (name !== 'tee' && name !== 'varsity') continue;
        const j = 3 * i,
          y = positions[j + 1] - pivot.y,
          z = positions[j + 2] - pivot.z;
        const front = smooth(-0.12, 0.055, z),
          outer = name === 'varsity';
        const clearance = outer ? 0.167 : 0.149;
        const lift = Math.max(0, clearance - y) * front;
        positions[j + 1] += lift * (0.78 + 0.12 * smooth(0.15, -0.12, y));
        if (outer) positions[j] += (positions[j] - pivot.x) * 0.084 * smooth(0.26, 0.01, y);
        positions[j + 2] += front * smooth(0.25, -0.05, y) * (outer ? 0.034 : 0.009);
      }
    }
    let floor = Infinity;
    for (let i = 1; i < positions.length; i += 3) floor = Math.min(floor, positions[i]);
    return {
      eye: eye.clone().applyMatrix4(palette[ids.head]),
      rotation: rotations[ids.head],
      collar: {
        origin: points[ids.neck_01],
        rim: opening(),
        orientation: rotations[ids.spine_03],
        span: 1 + shoulder + 0.45 * { Regular: 0, Tailored: -0.016, Loose: 0.075 }[r.fit],
        extension,
        bulk: 1 + 0.28 * bulk + 0.05 * muscle + girth,
      },
      floor,
      height,
      positions,
      phase,
      speed: 1.104 * leg * height * 0.75,
      points,
      ids,
    };
  }
  return { pose, fitSurface, skin, slot, keys, drapes };
}
