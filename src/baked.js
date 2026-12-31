// A picture drawn once and only looked up afterwards needs its texture, not what it was drawn with. three keeps the multisample and depth buffers of a render target for as
// long as the target lives: for the two sheets of crowd cards that is several times the size of the cards themselves. Call this after the last drawing, with another target set.
// The textures stay as they are; the target can still be disposed of, or drawn into again (three then sets it up anew).
import { squeezeBake } from './astc.js';

export function settle(renderer, ...targets) {
  const gl = renderer.getContext();
  for (const t of targets) {
    if (renderer.getRenderTarget() === t || !renderer.properties.has?.(t)) continue; const p = renderer.properties.get(t);
    for (const f of [p.__webglFramebuffer, p.__webglMultisampledFramebuffer].flat(2)) if (f) gl.deleteFramebuffer(f); // first: a buffer lives on while something holds it
    for (const b of [p.__webglColorRenderbuffer, p.__webglDepthRenderbuffer, p.__webglDepthbuffer].flat()) if (b) gl.deleteRenderbuffer(b);
    renderer.properties.remove(t); for (const x of t.textures || [t.texture]) if (!x.userData.whole) squeezeBake(renderer, x);
  }
}
