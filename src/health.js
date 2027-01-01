// What went wrong during this visit, in a few words for a report: faults that only one kind of phone has are seen nowhere else. Nothing leaves the browser unless somebody sends a report.
const faults = []; export const fault = (t) => { t = String(t).replace(/\s+/g, ' ').slice(0, 60); if (faults.length < 6 && !faults.includes(t)) faults.push(t); };
export function watch(renderer) {
  const error = console.error; renderer.debug.onShaderError = (gl, program, vs, fs) => { const log = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join(' ').trim(); fault('shader ' + (log || 'not linked')); error.call(console, 'THREE.WebGLProgram: Shader Error', log); };
  addEventListener('error', (e) => { if (e.message) fault(e.message); }); addEventListener('unhandledrejection', (e) => fault(e.reason?.message || e.reason));
}
export function health(extras) { const b = extras?.live?.find?.((e) => e.name === 'basilica'); return [b ? 'church ' + (b.ready() ? 'built' : b.busy() ? 'building ' + (b.stats.steps?.at(-1)?.[0] || '') : 'not built') + (b.root.visible ? ' seen' : '') : 'no church', b?.stats.fault, ...faults].filter(Boolean).join('; '); }
