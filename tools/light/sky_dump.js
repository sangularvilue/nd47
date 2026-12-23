// Evaluate in tools/stage.html (EV=... of the stage runner): the sky without the sun's disc as 64 x 32 directions, world axes, linear. Saved as tools/light/sky.json
(async () => {
  const T = await import('three'), K = await import('../src/sky.js'), A = await import('../src/sun.js'), r = __stage.renderer, W = 64, H = 32;
  const sk = K.makeSky(new T.Scene(), r, new T.Vector3(...A.sunVector()), { clouds: '../assets/tex/clouds.webp' }); await sk.ready;
  const m = new T.ShaderMaterial({ uniforms: sk.shared, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: K.SKY_GLSL + 'varying vec2 u; void main() { float a = (u.x * 2.0 - 1.0) * 3.14159265, e = u.y * 1.57079633; vec3 c = skyColor(vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)), 0.0); c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))), 0.25); gl_FragColor = vec4(c, 1.0); }' });
  const rt = new T.WebGLRenderTarget(W, H, { type: T.FloatType }), s = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), m), a = new Float32Array(W * H * 4), o = []; q.frustumCulled = false; s.add(q);
  r.setRenderTarget(rt); r.render(s, __stage.camera); r.readRenderTargetPixels(rt, 0, 0, W, H, a); r.setRenderTarget(null);
  for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) o.push(+a[i * 4 + k].toFixed(4)); return { ...A.SUN_AT, W, H, o };
})()
