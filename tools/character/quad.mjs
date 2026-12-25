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
  const info = {
    ...A.info,
    campus,
    width: renderer.domElement.width,
    height: renderer.domElement.height,
    people: S.people?.masses?.count ?? S.people?.count,
  };
  function frame(t, d, visible = true, dx = 0, dy = 0) {
    const x = 35 + dx,
      y = -296.5 - d + dy;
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
    A.root.visible = visible;
    const v = pose(t);
    v.x += dx;
    v.y += dy;
    if (dx || dy) v.plants = null;
    const metrics = visible ? A.seek(v, camera.position) : {};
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
