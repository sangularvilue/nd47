// Distant walk impostors. Rasterize once per unique VAT while loading the scene.
// 16 phases × 8 headings. No per-walker CPU pose evaluation or texture readback.
import * as T from 'three';
import { crowd } from './crowd.mjs';

const frames = 16,
  views = 8,
  width = 48,
  height = 88,
  pixelsPerMetre = 36;
export function distant(renderer, buffer, placements) {
  const target = new T.WebGLRenderTarget(frames * width, views * height, { samples: 0 });
  const cells = [];
  for (let i = 0; i < views; i++)
    for (let j = 0; j < frames; j++) {
      cells.push({
        phase: j / frames,
        yaw: (i * Math.PI * 2) / views,
        x: ((j + 0.5) * width) / pixelsPerMetre,
        y: (i * height + 4) / pixelsPerMetre,
        z: 0,
      });
    }
  const source = crowd(buffer, cells);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(
      0,
      (frames * width) / pixelsPerMetre,
      (views * height) / pixelsPerMetre,
      0,
      0.01,
      4,
    );
  camera.position.z = 2;
  scene.add(source.mesh);
  const prev = renderer.getRenderTarget(),
    prevAlpha = renderer.getClearAlpha();
  const clear = renderer.getClearColor(new T.Color());
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(scene, camera);
  } finally {
    renderer.setRenderTarget(prev);
    renderer.setClearColor(clear, prevAlpha);
    source.dispose();
  }
  const seconds = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { seconds, atlas: { value: target.texture } },
    vertexShader: `
      uniform float seconds;
      attribute float phase;
      varying vec2 coord;
      void main(){
        mat4 world=modelMatrix*instanceMatrix;
        vec3 forward=world[2].xyz;
        vec3 center=world[3].xyz;
        vec3 dir=normalize(vec3(cameraPosition.x-center.x,0.,cameraPosition.z-center.z));
        vec3 right=vec3(dir.z,0.,-dir.x);
        float angle=atan(dot(forward,right),dot(forward,dir));
        float row=mod(floor(angle*8./6.2831853+.5),8.);
        float col=mod(floor(seconds*12.+phase*16.+.5),16.);
        coord=(vec2(col,row)+uv)/vec2(16.,8.);
        gl_Position=projectionMatrix*viewMatrix*vec4(center+position.x*right+vec3(0.,position.y,0.),1.);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 coord;
      void main(){
        vec4 c=texture2D(atlas,coord);
        if(c.a<.45) discard;
        gl_FragColor=vec4(c.rgb/c.a,1.);
        #include <colorspace_fragment>
      }`,
  });
  const g = new T.PlaneGeometry(width / pixelsPerMetre, height / pixelsPerMetre);
  g.translate(0, (height / 2 - 4) / pixelsPerMetre, 0);
  g.setAttribute(
    'phase',
    new T.InstancedBufferAttribute(
      Float32Array.from(placements, (p) => p.phase || 0),
      1,
    ),
  );
  const mesh = new T.InstancedMesh(g, material, placements.length);
  mesh.frustumCulled = false;
  placements.forEach(({ x, y = 0, z, yaw = 0 }, i) =>
    mesh.setMatrixAt(i, new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z)),
  );
  return {
    mesh,
    // RGBA8 + estimated 32-bit depth attachment, quad and placement data.
    bytes: frames * views * width * height * 8 + 140 + 68 * placements.length,
    seek(t) {
      seconds.value = t;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
      material.dispose();
      g.dispose();
      target.dispose();
    },
  };
}
