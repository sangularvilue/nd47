import * as T from 'three';
import { distant } from './distant.mjs';
import { cast } from './recipe.mjs';
import { character } from './nd47.mjs';
import { crowd, bakeCrowd } from './crowd.mjs';

export function createStage(container) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.01, 100);
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  const canvas = renderer.domElement;
  container.append(canvas);
  const neutral = new T.Color('#696f77');
  const sweep = document.createElement('canvas');
  sweep.width = sweep.height = 512;
  const context = sweep.getContext('2d');
  const gradient = context.createRadialGradient(315, 202, 7, 288, 234, 374);
  gradient.addColorStop(0, '#60696d');
  gradient.addColorStop(0.57, '#353e44');
  gradient.addColorStop(1, '#171c20');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 512);
  const backdrop = new T.CanvasTexture(sweep);
  backdrop.colorSpace = T.SRGBColorSpace;
  scene.background = neutral;
  const fill = new T.DirectionalLight(0xe6edff, 0.59);
  fill.position.set(1.4, 0.42, 4);
  fill.visible = false;
  scene.add(fill);
  const key = new T.DirectionalLight(0xfffaf3, 2.08);
  // Reserve close-contact shadows for the portrait camera. The small
  // orthographic frustum resolves occlusion inside the eye and mouth.
  key.position.set(-3, 5, 4);
  scene.add(key.target);
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.00018;
  key.shadow.normalBias = 0.00045;
  const shadowCamera = key.shadow.camera;
  Object.assign(shadowCamera, { left: -0.226, right: 0.226, top: 0.226, bottom: -0.226 });
  const sky = new T.HemisphereLight(0xfffaff, 0xbac2d2, 1.58);
  const rim = new T.DirectionalLight(0xdce8ff, 1.13);
  rim.position.set(1, 2, -3);
  scene.add(key, sky, rim);
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  const ground = new T.Mesh(new T.PlaneGeometry(100, 100), new T.MeshStandardMaterial({ color: '#767d82' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.001;
  scene.add(ground);
  const card = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshStandardMaterial({ color: new T.Color(0.18, 0.18, 0.18), roughness: 1 }),
  );
  scene.add(card);
  const target = new T.Vector3(),
    offset = new T.Vector3();
  const state = {
    level: 'studio',
    view: 'Face',
    mode: 'Talk',
    sun: false,
    filmAngle: false,
    yaw: 0,
    zoom: 1,
    count: 192,
    impostors: true,
    time: 0,
  };
  let actor,
    activeClip = null,
    groups = [],
    request = 0,
    dirty = true,
    buildMs = 0;
  const resize = () => {
    const width = container.clientWidth,
      height = container.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  new ResizeObserver(resize).observe(container);
  resize();
  async function load(r, options = {}, clip = null) {
    const job = ++request,
      start = performance.now(),
      desired = { ...state, ...options };
    const isCrowd = desired.view === 'Crowd';
    const reuse =
      actor &&
      !groups.length &&
      !isCrowd &&
      actor.level === desired.level &&
      clip === activeClip &&
      actor.refit(r);
    const next = reuse ? actor : await character(r, isCrowd ? 'mobile' : desired.level, clip);
    const batches = [];
    if (isCrowd) {
      for (const [i, source] of [
        next,
        await character(cast[1], 'mobile'),
        await character(cast[2], 'mobile'),
      ].entries()) {
        const list = [];
        for (let n = i; n < desired.count; n += 3) {
          const row = Math.floor(n / 16);
          list.push({
            x: ((n % 16) - 7.5) * 0.87 + 0.17 * Math.sin(n * 4),
            z: -row * 1.24 + 0.19 * Math.cos(n * 11),
            yaw: 0.47 * Math.sin(n * 16),
            phase: (n * 0.618) % 1,
          });
        }
        const vat = bakeCrowd(source);
        batches.push(desired.impostors ? distant(renderer, vat, list) : crowd(vat, list));
        if (source !== next) source.dispose();
      }
    }
    if (job !== request) {
      next.dispose();
      batches.forEach((g) => g.dispose());
      return false;
    }
    if (!reuse) actor?.dispose();
    groups.forEach((g) => g.dispose());
    groups = batches;
    actor = next;
    activeClip = clip;
    Object.assign(state, options);
    if (isCrowd) groups.forEach((g) => scene.add(g.mesh));
    else if (!reuse) scene.add(actor.root);
    // Aim once at the bind performance. Hold framing throughout the clip.
    actor.seek(0, 'Talk', true);
    actor.actor.head.getWorldPosition(target);
    target.y -= 0.025;
    buildMs = performance.now() - start;
    dirty = true;
    render(state.time, true);
    return true;
  }
  function render(seconds, force = false) {
    if (!actor || (!force && !dirty && seconds === state.time)) return;
    const { sun, mode, view, yaw, zoom } = state;
    const isCrowd = view === 'Crowd',
      close = view === 'Face';
    if (isCrowd) {
      groups.forEach((g) => g.seek(seconds));
    } else if (!actor.seek(seconds, mode, force || dirty) && !dirty && !force) return;
    state.time = seconds;
    // Match the offline portrait lens and position without changing the
    // benchmark, direct sun reference or standard straight-on camera.
    const match = close && state.filmAngle;
    const soft = match && !sun;
    const fov = match ? T.MathUtils.radToDeg(2 * Math.atan(18 / 95)) : 28;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    scene.background = soft ? backdrop : neutral;
    fill.visible = soft;
    // The grazing point reflection on the temple used to overpower
    // the cheek. Rebalance the portrait toward broad indirect fill.
    rim.intensity = soft ? 0.48 : 1.13;
    rim.color.setHex(soft ? 0xffebd5 : 0xdce8ff);
    if (soft) rim.position.set(0.41, 0.34, -0.68);
    else rim.position.set(1, 2, -3);
    sky.groundColor.setHex(soft ? 0xbba89e : 0xbac2d2);
    key.intensity = sun ? 3.65 : soft ? 2.15 : 2.08;
    sky.intensity = sun ? 1.21 : soft ? 1.48 : 1.58;
    const portrait = close && (state.level === 'film' || state.level === 'studio');
    key.castShadow = renderer.shadowMap.enabled = portrait;
    renderer.shadowMap.type = soft ? T.PCFShadowMap : T.PCFSoftShadowMap;
    key.shadow.radius = soft ? 6 : 1;
    key.shadow.intensity = sun ? 0.81 : soft ? 0.68 : 0.46;
    key.target.position.set(0, 0, 0);
    if (soft) key.position.set(-5, 2.8, 3.3);
    else key.position.set(sun ? -5 : -3, sun ? 7 : 5, 4);
    ground.visible = !close;
    card.visible = sun && !isCrowd;
    if (isCrowd) {
      camera.position.set(0, 6, Math.max(15, 30 / camera.aspect));
      camera.lookAt(0, 0.82, -5.9);
    } else {
      const aim = close ? target.clone() : new T.Vector3(0, 0.94, 0);
      if (match) aim.y += 0.003;
      // Keep the neckline above the playback controls in rear inspection.
      // Fade back to the standard framing as the camera swings forward.
      if (match && state.nape) aim.y -= 0.071 * T.MathUtils.smoothstep(-Math.cos(yaw), -0.15, 0.4);
      if (close && mode === 'Sit') aim.y -= (0.39 * actor.recipe.height) / 177;
      if (portrait) {
        const range = key.position.length();
        key.target.position.copy(aim);
        key.position.add(aim);
        shadowCamera.near = range - 0.45;
        shadowCamera.far = range + 0.45;
        shadowCamera.updateProjectionMatrix();
      }
      const d = (close ? 0.865 : 5.45) * zoom * Math.max(1, 0.78 / camera.aspect);
      if (match) {
        offset.set(0.131, 0.031, 0.887).multiplyScalar(d / 0.865);
        const { x, z } = offset;
        offset.x = x * Math.cos(yaw) + z * Math.sin(yaw);
        offset.z = z * Math.cos(yaw) - x * Math.sin(yaw);
      } else offset.set(Math.sin(yaw) * d, 0, Math.cos(yaw) * d);
      camera.position.copy(aim).add(offset);
      camera.lookAt(aim);
      const w = (match ? 0.046 : 0.064) * d;
      card.scale.setScalar(w);
      card.position
        .copy(aim)
        .add(new T.Vector3(d * (match ? 0.134 : 0.173) * camera.aspect, 0.08 * d, 0).applyQuaternion(camera.quaternion));
      card.quaternion.copy(camera.quaternion);
    }
    renderer.render(scene, camera);
    dirty = false;
  }
  // Fixed lens and radius regardless of viewport, user zoom or film framing.
  // Draw synchronously so no media tick or resize can separate the four views.
  function headSheet() {
    if (!actor || groups.length) throw Error('Choose Face or Body first');
    const saved = { ...state };
    const size = 512;
    const sheet = document.createElement('canvas');
    sheet.width = 2 * size;
    sheet.height = 2 * (size + 40);
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#171b20';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.font = '16px sans-serif';
    try {
      Object.assign(state, { view: 'Face', filmAngle: false, zoom: 1, sun: false });
      renderer.setSize(size, size, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
      for (const [i, degrees] of [0, 45, 90, 180].entries()) {
        state.yaw = T.MathUtils.degToRad(degrees);
        render(saved.time, true);
        const x = (i % 2) * size, y = Math.floor(i / 2) * (size + 40);
        ctx.drawImage(canvas, x, y, size, size);
        ctx.fillStyle = '#a2ebd4';
        ctx.fillText(degrees + '°', x + 16, y + size + 26);
        ctx.fillStyle = '#e7ecee';
        ctx.fillText(actor.recipe.name, x + 72, y + size + 26, 205);
        ctx.textAlign = 'right';
        ctx.fillText(saved.level + ' · ' + saved.mode + ' · ' + saved.time.toFixed(3) + ' s',
          x + size - 16, y + size + 26, 202);
        ctx.textAlign = 'left';
      }
      return sheet;
    } finally {
      Object.assign(state, saved);
      resize();
      render(saved.time, true);
    }
  }
  function stats() {
    return {
      triangles: renderer.info.render.triangles,
      draws: renderer.info.render.calls,
      buildMs,
      bytes: groups.reduce((s, g) => s + g.bytes, 0),
      width: canvas.width,
      height: canvas.height,
    };
  }
  async function benchmark(samples = 60) {
    const gl = renderer.getContext(),
      dst = new Uint8Array(4);
    const frame = () => {
      const before = performance.now();
      render(state.time + 1 / 24, true);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dst);
      return performance.now() - before;
    };
    for (let i = 0; i < 8; i++) frame();
    const times = [];
    for (let i = 0; i < samples; i++) {
      if (i % 10 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
      times.push(frame());
    }
    times.sort((a, b) => a - b);
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      ...stats(),
      samples,
      p50: times[Math.floor(samples * 0.5)],
      p95: times[Math.ceil(samples * 0.95) - 1],
      mean: times.reduce((a, b) => a + b) / samples,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      heap: performance.memory?.usedJSHeapSize,
      view: state.view,
      crowdMode: state.view === 'Crowd' ? (state.impostors ? 'atlas' : 'mesh') : null,
      instances: state.view === 'Crowd' ? state.count : 1,
    };
  }
  let drag;
  canvas.onpointerdown = (e) => {
    drag = [e.clientX, state.yaw];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      state.yaw = drag[1] + (drag[0] - e.clientX) * 0.009;
      render(state.time, true);
    }
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.onwheel = (e) => {
    e.preventDefault();
    state.zoom = T.MathUtils.clamp(state.zoom * Math.exp(e.deltaY * 0.001), 0.56, 2);
    render(state.time, true);
  };
  return {
    state,
    canvas,
    load,
    render,
    resize,
    headSheet,
    stats,
    benchmark,
    get actor() {
      return actor;
    },
  };
}
