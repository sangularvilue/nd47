import { Matrix4, Vector3 } from 'three';
import { smooth } from '../performance.mjs';

// A light head includes a shoulder patch which normally extends into a
// bare chest. Seat it inside the hoodie and blend it onto the neck joint.
// Work in the baked mesh's local space so shadows see the identical shape.
export function bindCollar(geometry, rig) {
  const pos = geometry.attributes.position;
  const joint = rig.H.joints[rig.at('neck')];
  const [x0, y0, z0] = rig.H.eye;
  const centreZ = joint[2] - z0 + 0.012;
  const anchors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const w = smooth(-0.119, -0.191, y);
    if (!w) continue;
    // Preserve the throat. Pull the wide clavicle ends under the neck opening.
    const u = smooth(-0.174, -0.249, y);
    const r = Math.hypot(x, (z - centreZ) * 0.91);
    const k = Math.min(1, (0.07 - 0.031 * u) / Math.max(0.001, r));
    anchors.push({
      i,
      x,
      y,
      z,
      w,
      rest: new Vector3(x * k + x0 - joint[0], y + y0 - joint[1], (z - centreZ) * k),
    });
  }
  const transform = new Matrix4(),
    p = new Vector3();
  return function seat(headMatrix, neckMatrix) {
    transform.copy(headMatrix).invert().multiply(neckMatrix);
    for (const { i, x, y, z, w, rest } of anchors) {
      p.copy(rest).applyMatrix4(transform);
      pos.setXYZ(i, x + w * (p.x - x), y + w * (p.y - y), z + w * (p.z - z));
    }
    pos.needsUpdate = true;
  };
}
