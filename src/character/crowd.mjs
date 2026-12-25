// One draw per identity. Absolute seconds drive the same 4/3 second clip as the body rig.
// A compact vertex animation texture is sufficient at distance. Bake once at build time
// or locally in the editor after a recipe change. Runtime playback needs no source rigs.
import * as T from 'three';
const frames = 16;
export function bakeCrowd(actor) {
  if (actor.level !== 'mobile') throw Error('Expected a mobile actor');
  const meshes = [];
  actor.root.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  const count = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0);
  const indices = [],
    colors = new Uint8Array(count * 3),
    pixels = new Uint16Array(count * 4 * frames);
  const v = new T.Vector3(),
    c = new T.Color();
  for (let frame = 0; frame < frames; frame++) {
    actor.seek(frame / 12, 'Walk', true);
    let offset = 0;
    for (const mesh of meshes) {
      const g = mesh.geometry;
      if (!frame) {
        for (const i of g.index.array) indices.push(i + offset);
        for (const group of g.groups.length ? g.groups : [{ start: 0, count: g.index.count }]) {
          const mat = Array.isArray(mesh.material) ? mesh.material[group.materialIndex] : mesh.material;
          for (let k = group.start; k < group.start + group.count; k++) {
            const j = g.index.array[k];
            c.copy(mat.color);
            if (g.attributes.color) {
              v.fromBufferAttribute(g.attributes.color, j);
              c.r *= v.x;
              c.g *= v.y;
              c.b *= v.z;
            }
            colors.set(
              c.toArray().map((x) => Math.round(255 * Math.sqrt(Math.min(1, x)))),
              3 * (j + offset),
            );
          }
        }
      }
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
        const k = 4 * (offset + i + count * frame);
        pixels[k] = T.DataUtils.toHalfFloat(v.x);
        pixels[k + 1] = T.DataUtils.toHalfFloat(v.y);
        pixels[k + 2] = T.DataUtils.toHalfFloat(v.z);
      }
      offset += p.count;
    }
  }
  const ix = new Uint16Array(indices);
  // Three uint32s followed by little-endian half-floats, indices and RGB8.
  const blob = new Uint8Array(12 + pixels.byteLength + ix.byteLength + colors.byteLength);
  new Uint32Array(blob.buffer, 0, 3).set([1, count, ix.length]);
  blob.set(new Uint8Array(pixels.buffer), 12);
  blob.set(new Uint8Array(ix.buffer), 12 + pixels.byteLength);
  blob.set(colors, 12 + pixels.byteLength + ix.byteLength);
  return blob.buffer;
}
export function crowd(buffer, placements) {
  const [version, count, length] = new Uint32Array(buffer, 0, 3);
  if (version !== 1 || count > 4096 || buffer.byteLength !== 12 + 8 * count * frames + 2 * length + count * 3)
    throw Error('Invalid crowd asset');
  const pixels = new Uint16Array(buffer, 12, 4 * count * frames),
    ix = new Uint16Array(buffer, 12 + pixels.byteLength, length);
  const color = new Uint8Array(buffer, 12 + pixels.byteLength + ix.byteLength);
  const tex = new T.DataTexture(pixels, count, frames, T.RGBAFormat, T.HalfFloatType);
  tex.needsUpdate = true;
  const time = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { take: { value: tex }, seconds: time },
    side: T.DoubleSide,
    vertexShader: `
   uniform sampler2D take;
   uniform float seconds;
   attribute float phase;
   attribute vec3 tint;
   varying vec3 rgb;
   varying vec3 world;
   void main(){
    float f=mod(seconds*12.+phase*16.,16.);
    int i=int(f);
    vec3 p=mix(texelFetch(take,ivec2(gl_VertexID,i),0).xyz,texelFetch(take,ivec2(gl_VertexID,(i+1)%16),0).xyz,fract(f));
    vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);
    world=w.xyz;
    rgb=tint*tint;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
    fragmentShader: `
   varying vec3 rgb;
   varying vec3 world;
   void main(){
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    float light=.53+.68*max(0.,dot(n,normalize(vec3(-3.,5.,4.))));
    gl_FragColor=vec4(rgb*light,1.);
    #include <colorspace_fragment>
   }`,
  });
  const g = new T.InstancedBufferGeometry();
  g.setIndex(new T.BufferAttribute(ix, 1));
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * count), 3));
  g.setAttribute('tint', new T.BufferAttribute(color, 3, true));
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
    bytes: buffer.byteLength - 12 + 12 * count + 68 * placements.length,
    seek(t) {
      time.value = t;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
      g.dispose();
      material.dispose();
      tex.dispose();
    },
  };
}
