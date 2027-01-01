// Grows the trees beside the page: seconds of plain arithmetic that the page had to wait for. Without workers, or if anything goes wrong in here, the page grows them itself (growAhead gives null).
// Worker side: { three: address of three.js, list: [[index, share, sunY, small]] } -> one message a tree, its numbers handed over, not copied
import { use, growTree, VARIANTS } from './treecore.js';

const PARTS = ['wood0', 'trunk', 'wood1', 'leaf0', 'leaf1'];
function wrap(v) {
  const arrays = [], at = new Map(), take = (a) => { if (!a) return -1; let i = at.get(a); if (i === undefined) { at.set(a, i = arrays.length); arrays.push([a.array, a.itemSize, a.normalized, !!a.isFloat16BufferAttribute]); } return i; }, parts = {}, plain = {};
  for (const k of PARTS) { const g = v[k]; parts[k] = g && { index: take(g.index), at: Object.entries(g.attributes).map(([n, a]) => [n, take(a)]), data: g.userData }; }
  const V = VARIANTS[v.i]; for (const k in v) if (!(k in parts) && v[k] !== V[k]) plain[k] = v[k]; return { i: v.i, plain, parts, arrays };
}
if (typeof document === 'undefined') self.onmessage = async ({ data: { three, list } }) => { try { use(await import(three)); for (const [i, ...how] of list) { const m = wrap(growTree(VARIANTS[i], i, ...how)); postMessage(m, [...new Set(m.arrays.map((a) => a[0].buffer))]); } } catch (e) { postMessage({ fault: String(e) }); } };

// Page side. Returns tree(i) -> promise of what growTree would have given, or of null
export function growAhead(THREE, ids, share, sunY, small) {
  let w = null; const got = new Map(), ask = new Map(), give = (i, v) => { const f = ask.get(i); ask.delete(i); if (f) f(v); else got.set(i, v); }, stop = (why) => { if (why) console.warn('trees are grown here:', why); w?.terminate(); w = null; for (const i of ids) if (!got.has(i)) give(i, null); };
  const unwrap = ({ i, plain, parts, arrays }) => { const A = arrays.map(([a, n, norm, half]) => new (half ? THREE.Float16BufferAttribute : THREE.BufferAttribute)(a, n, norm)), v = { ...VARIANTS[i], ...plain }; for (const k in parts) { const p = parts[k]; if (!p) { v[k] = p; continue; } const g = new THREE.BufferGeometry(); for (const [n, j] of p.at) g.setAttribute(n, A[j]); if (p.index >= 0) g.setIndex(A[p.index]); g.userData = p.data; v[k] = g; } return v; };
  try {
    w = new Worker(new URL('./treework.js', import.meta.url), { type: 'module' }); let left = ids.length; w.onerror = (e) => stop(e.message || 'no worker'); w.onmessage = (e) => { if (e.data.fault) return stop(e.data.fault); give(e.data.i, unwrap(e.data)); if (!--left) stop(); };
    w.postMessage({ three: import.meta.resolve('three'), list: ids.map((i) => [i, share, sunY, small]) });
  } catch (e) { stop(String(e)); }
  return (i) => (got.has(i) ? Promise.resolve(got.get(i)) : new Promise((r) => { ask.set(i, r); }));
}
