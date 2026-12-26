import { kitActor } from '../../src/character/nd47-kit/index.mjs';
import { talkPose } from '../../src/character/nd47-kit/shot.mjs';
import { narration } from '../../src/character/nd47.mjs';
import { SURF } from '../../src/surface.js';

export async function onStage(S, { fullDistance = 2.2 } = {}) {
  const { scene, renderer, sun, camera, csm } = S;
  const recipe = await (await fetch('/assets/character/pal.json')).json();
  const plants = await (await fetch('/assets/character/pal-plants.json')).json();
  const campus = !!csm;
  if (!campus) S.shot([35, 1.7, -300], [35, 1.3, -296.5], 50, 1);
  else {
    S.governor.enabled = false;
    S.governor.level = 0;
    S.setMode('drone');
    window.shotBench.clock.getDelta = () => 0;
  }
  renderer.info.autoReset = false;
  const dir = campus
    ? csm.lightDirection.clone().negate()
    : sun.position.clone().sub(sun.target.position).normalize();
  const A = await kitActor({
    recipe,
    clip: await narration(),
    renderer,
    sun: dir,
    csm,
    groundHeight: (x, y) => SURF.at(x, y),
    fullDistance,
  });
  const pose = (t) => ({ ...talkPose(A.rig, A.person.height, t), plants, shotTime: t });
  scene.add(A.root);
  // Count the actor in isolation even when wind or streaming changes the rest of the frame.
  let character;
  A.root.traverse((o) => {
    if (!o.isMesh) return;
    for (const [key, pass] of [
      ['onBeforeRender', 'color'],
      ['onBeforeShadow', 'shadow'],
    ]) {
      const before = o[key];
      o[key] = function (...args) {
        const m = o.isInstancedMesh ? o.count : 1;
        if (character && m) {
          character[pass].calls++;
          const g = o.geometry;
          const group = args.at(-1);
          const start = Math.max(g.drawRange.start, group?.start ?? 0);
          const end = Math.min(
            g.index?.count ?? g.attributes.position.count,
            g.drawRange.start + g.drawRange.count,
            group ? group.start + group.count : Infinity,
          );
          character[pass].triangles += (m * Math.max(0, end - start)) / 3;
        }
        before?.apply(this, args);
      };
    }
  });
  const info = {
    ...A.info,
    campus,
    width: renderer.domElement.width,
    height: renderer.domElement.height,
    people: S.people?.masses?.count ?? S.people?.count,
  };
  function frame(t, d, visible = true, dx = 0, dy = 0, allowFullFace = true) {
    const x = 35 + dx,
      y = -296.5 - d + dy;
    if (!campus && window.__trees) {
      // Move the directional shadow camera with the subject in the small stage.
      const focus = 35 + dx,
        north = -296.5 + dy;
      sun.target.position.set(focus, SURF.at(focus, north), -north);
      sun.position.copy(sun.target.position).addScaledVector(dir, 200);
      sun.target.updateMatrixWorld();
    }
    camera.fov = 50;
    camera.updateProjectionMatrix();
    camera.position.set(x, SURF.at(x, y) + 1.7, -y);
    camera.lookAt(x, SURF.at(x, -250 + dy) + 1.3, 250 - dy);
    camera.updateMatrixWorld();
    if (campus) {
      S.setView([x, 1.7, y], [x, 1.3, -250 + dy]);
      S.player.x = x;
      S.player.y = y - 1;
    }
    if (!campus && window.__trees) window.__trees.update(1, camera.position, camera);
    A.root.visible = visible;
    const v = pose(t);
    v.x += dx;
    v.y += dy;
    if (dx || dy) v.plants = null;
    const metrics = visible ? A.seek(v, camera.position, allowFullFace) : {};
    character = { color: { calls: 0, triangles: 0 }, shadow: { calls: 0, triangles: 0 } };
    renderer.info.reset();
    if (campus) {
      for (const l of csm.lights) l.shadow.needsUpdate = true;
      window.shotBench.loop(1000);
    } else renderer.render(scene, camera);
    const { calls, triangles } = renderer.info.render;
    const image = renderer.domElement.toDataURL('image/jpeg', 0.96);
    return {
      image,
      metrics: {
        ...metrics,
        character,
        calls,
        triangles,
        geometry: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        eye: camera.position.toArray(),
      },
    };
  }
  function timing(d) {
    const cam = camera.position.clone().set(35, 1.9, 296.5 + d);
    const times = [];
    for (let k = 0; k < 11; k++) {
      const start = performance.now();
      for (let i = 0; i < 60; i++) A.seek(pose(1.8 + i / 24), cam);
      if (k) times.push((performance.now() - start) / 60);
    }
    times.sort((a, b) => a - b);
    return { distance: d, medianMs: (times[4] + times[5]) / 2, maxBatchMs: times[9] };
  }
  return { frame, info, actor: A, timing };
}
