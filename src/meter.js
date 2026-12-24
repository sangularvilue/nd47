// ?fps : a small readout for judging a real computer. Frame time and its slowest hundredth over the last four seconds, processor time of our
// own code, graphics time where the browser offers the timer (Chrome and Edge on most desktop cards), and what was drawn.
export function makeMeter(renderer, extra = () => '') {
  const gl = renderer.getContext(), T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), dbg = gl.getExtension('WEBGL_debug_renderer_info'), box = document.createElement('div'), N = 240, frame = new Float32Array(N), cpu = new Float32Array(N), free = [], wait = []; let k = 0, n = 0, last = 0, t0 = 0, gpu = 0, open = null, shown = 0;
  box.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;padding:6px 9px;background:rgba(8,12,18,.78);color:#dfe7ee;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre;border-radius:4px;pointer-events:none'; document.body.append(box); renderer.info.autoReset = false;
  const card = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)).slice(0, 60) : 'graphics card not told';
  return {
    begin() { const now = performance.now(); if (last) { frame[k] = now - last; n = Math.min(N, n + 1); } last = t0 = now; renderer.info.reset(); if (T && !open && wait.length < 4) { open = free.pop() || gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, open); } },
    end() {
      if (open) { gl.endQuery(T.TIME_ELAPSED_EXT); wait.push(open); open = null; } while (wait.length && gl.getQueryParameter(wait[0], gl.QUERY_RESULT_AVAILABLE)) { const q = wait.shift(); if (!gl.getParameter(T.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gpu += (ms - gpu) * (gpu ? 0.08 : 1); } free.push(q); }
      const now = performance.now(); cpu[k] = now - t0; k = (k + 1) % N; if (now - shown < 500 || n < 10) return; shown = now; const F = [...frame.subarray(0, n)].sort((a, b) => a - b), mean = F.reduce((a, b) => a + b, 0) / n, C = cpu.subarray(0, n).reduce((a, b) => a + b, 0) / n, I = renderer.info.render;
      box.textContent = `${(1000 / mean).toFixed(0)} fps   ${mean.toFixed(1)} ms   slowest 1%: ${F[Math.floor(n * 0.99)].toFixed(1)} ms\nour code ${C.toFixed(1)} ms   graphics ${T ? gpu.toFixed(1) + ' ms' : 'no timer in this browser'}\n${I.calls} draws   ${(I.triangles / 1e6).toFixed(1)} M triangles   ${gl.drawingBufferWidth} x ${gl.drawingBufferHeight}\n${extra()}\n${card}`;
    },
    get text() { return box.textContent; },
  };
}
