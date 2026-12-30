import * as T from 'three';

// Evaluate the film groom from the same six animated guide points per lash.
// The packed source IDs are stable across UV splits and cache ordering.
export function lashPaths(source, rest, groom) {
  const count = groom.yaw.length;
  const lookup = new Map();
  source.forEach((id, i) => lookup.set(id, i * 3));
  function bind(id) {
    if (!lookup.has(id)) throw Error('Missing film lash vertex ' + id);
    return lookup.get(id);
  }
  const a = groom.a.map(bind), b = groom.b.map(bind);
  const paths = new Float32Array(count * 18);
  const sampled = new Float64Array(count * 18);
  const length = new Float64Array(count * 5);
  const sinYaw = groom.yaw.map(Math.sin), cosYaw = groom.yaw.map(Math.cos);
  const sinPitch = groom.pitch.map(Math.sin), cosPitch = groom.pitch.map(Math.cos);
  function sample(p) {
    for (let i = 0; i < a.length; i++) {
      const w = groom.w[i];
      for (let c = 0; c < 3; c++)
        sampled[3 * i + c] = p[a[i] + c] * (1 - w) + p[b[i] + c] * w;
    }
  }
  sample(rest);
  function segment(k) {
    return Math.hypot(sampled[k] - sampled[k - 3], sampled[k + 1] - sampled[k - 2],
      sampled[k + 2] - sampled[k - 1]);
  }
  for (let i = 0; i < count; i++) for (let j = 0; j < 5; j++) {
    const n = i * 5 + j;
    length[n] = segment(i * 18 + (j + 1) * 3) * groom.length[n];
  }
  return p => {
    sample(p);
    for (let i = 0; i < count; i++) {
      const start = i * 18;
      for (let c = 0; c < 3; c++) paths[start + c] = sampled[start + c];
      for (let j = 0; j < 5; j++) {
        const k = start + (j + 1) * 3, n = 5 * i + j;
        const span = segment(k);
        if (!(span > 1e-8)) throw Error('Collapsed lash guide');
        const scale = length[n] / span;
        const x = (sampled[k] - sampled[k - 3]) * scale;
        const y = (sampled[k + 1] - sampled[k - 2]) * scale;
        const z = (sampled[k + 2] - sampled[k - 1]) * scale;
        const depth = z * cosPitch[n] - y * sinPitch[n];
        paths[k] = paths[k - 3] + x * cosYaw[i] + depth * sinYaw[i];
        paths[k + 1] = paths[k - 2] + y * cosPitch[n] + z * sinPitch[n];
        paths[k + 2] = paths[k - 1] + depth * cosYaw[i] - x * sinYaw[i];
      }
    }
    return paths;
  };
}

export function bindLashes(actor, asset, groom) {
  const skin = actor.mesh.geometry.attributes.position.array;
  const update = lashPaths(asset.src, skin, groom);
  const geometry = new T.BufferGeometry();
  const vertices = new T.BufferAttribute(update(skin), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', vertices);
  const rgba = new Float32Array(groom.radii.length * 4);
  const edges = [];
  groom.radii.forEach((radius, i) => {
    // Subpixel coverage for single-pixel WebGL lines, tapered along the shaft.
    rgba.set([1, 1, 1, Math.min(0.62, radius * 7600)], i * 4);
    if (i % 6) edges.push(i - 1, i);
  });
  geometry.setAttribute('color', new T.BufferAttribute(rgba, 4));
  geometry.setIndex(edges);
  const lashes = new T.LineSegments(geometry, new T.LineBasicMaterial({
    color: '#271e1b', vertexColors: true, transparent: true, depthWrite: false,
  }));
  lashes.name = 'Eyelashes';
  lashes.frustumCulled = false;
  actor.head.add(lashes);
  // Preserve the original card vertices and groups for export and animation.
  actor.mesh.material[Object.keys(asset.groups).indexOf('lashes')].visible = false;
  return () => {
    update(skin);
    vertices.needsUpdate = true;
  };
}
