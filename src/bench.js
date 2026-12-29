// ?bench : a speed test that runs by itself on a real computer and says what the time goes into. Loaded only with ?bench in the address.
// Same clock, same cameras, resolution held. Each place is first shown in full, then with one thing taken away; what that saves is what the thing costs.
// The result stays on this computer: a table with a button to copy it. It is kept after every step, so a lost graphics context or a closed tab loses nothing.
import * as THREE from 'three';

// What matters most, for a computer too slow for the whole list in the time: the lower the number, the longer it stays. A place always keeps its full picture.
const PLACE = { hero: 0, 'God Quad': 3, lakeside: 5, lots: 7 }, RANK = { full: 0, old: 1, js: 1, pixels: 1, shadows: 2, effects: 3, trees: 4, mirror: 4, people: 5, turf: 6, ao: 7, turn: 8 };
const STORE = 'nd47-bench', BUDGET = 84000, WARM = 400, key = (o) => (([].concat(o.material || [])[0]?.userData.key) || '').replace(/^\|/, '');
const within = (o, name) => { for (; o; o = o.parent) if (o.name === name) return true; return false; };
const VIEWS = { hero: [25, 1.8, -300, 25, 14, -60], 'God Quad': [0, 1.8, -200, 60, 12, -60], lakeside: [-420, 1.8, 60, -100, 15, -20], lots: [520, 6, -700, 440, 2, -600] };
const PLAN = { hero: 'full turn pixels shadows ao effects turf trees people js', 'God Quad': 'full pixels shadows effects turf trees people js', lakeside: 'full old pixels shadows trees mirror js', lots: 'full old pixels shadows people js' };
const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), at = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
const frame = () => new Promise((r) => requestAnimationFrame(r)), ms = (v, d = 1) => (v == null || !Number.isFinite(v) ? '-' : v.toFixed(d));

export async function runBench({ nd, perf, loop, clock, quality }) {
  const { renderer, scene, camera, governor, droneRot } = nd, post = nd.post, cull = perf.cull, gl = renderer.getContext(), T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), dbg = gl.getExtension('WEBGL_debug_renderer_info'), multi = gl.getExtension('WEBGL_multi_draw');
  let old = null; try { old = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* no storage: the table is still shown */ }
  const R = { state: 'running', when: new Date().toISOString(), info: {}, rows: [], draws: [], notes: [], doing: 'preparing' }, keep = () => { try { localStorage.setItem(STORE, JSON.stringify(R)); } catch (e) { /* as above */ } };
  if (old?.state === 'running' && old.rows?.length) R.earlier = `An earlier run (${old.when}) ended during "${old.doing}":\n` + text({ ...old, earlier: null });

  // ---- what is on the page
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:200;overflow:auto;color:#e8edf2;font:14px/1.5 system-ui,sans-serif'; const line = document.createElement('div'); line.style.cssText = 'position:absolute;left:16px;top:16px;padding:10px 14px;background:rgba(8,12,18,.85);border-radius:6px;white-space:pre-line'; box.append(line); document.body.append(box);
  let stopped = false, lost = false, over = false, hides = 0, until = Infinity; const step = (s, shown) => { R.doing = s; keep(); line.textContent = shown || 'Speed test: ' + s; }, late = () => performance.now() > until;
  const swallow = (e) => { if (over) return; if (e.type === 'keydown' && e.code === 'Escape') stopped = true; if (!e.metaKey && !e.ctrlKey) e.stopImmediatePropagation(); };
  for (const n of ['keydown', 'keyup', 'mousemove', 'mousedown', 'wheel', 'click', 'touchstart', 'touchmove']) addEventListener(n, swallow, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { hides++; });
  addEventListener('webglcontextlost', (e) => { e.preventDefault(); e.stopImmediatePropagation(); lost = true; if (!over) { R.notes.push(`The graphics card was reset during "${R.doing}". What was measured before that is below.`); finish('graphics reset'); } }, true); // before the game's own handler, which would reload the page

  // ---- a held picture
  governor.enabled = false; governor.level = 0; governor.k = 1; clock.getDelta = () => 1 / 60; renderer.info.autoReset = false;
  const ratio = Math.min(devicePixelRatio, quality === 'ultra' ? 1.5 : quality === 'high' ? 1.25 : 1), size = (r) => { renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); }, small = ratio > 1.01 ? 1 : ratio * 2 / 3;
  nd.setMode('drone'); document.getElementById('hud').style.display = 'none'; size(ratio); let turn = 0, yaw = 0, dry = false;
  const go = (v) => { camera.fov = 50; camera.updateProjectionMatrix(); nd.setView(v.slice(0, 3), v.slice(3, 6)); yaw = droneRot.yaw;
    const d = Math.hypot(v[3] - v[0], v[5] - v[2]) || 1; nd.player.x = v[0] - (v[3] - v[0]) / d; nd.player.y = v[2] - (v[5] - v[2]) / d; }; // the player stands just behind the lens: out of the picture, and people walk round it
  const hide = (test) => { const l = []; scene.traverse((o) => { if (o.layers.mask && (o.isMesh || o.isPoints || o.isLine) && test(o)) { l.push([o, o.layers.mask]); o.layers.mask = 0; } }); return () => { for (const [o, m] of l) o.layers.mask = m; }; };
  // passes off, and the last one left writes to the screen
  const without = (off) => { const P = post.composer.passes, was = P.map((p) => [p, p.enabled, p.renderToScreen]); P.forEach((p, i) => { if (off(p, i, P)) p.enabled = false; }); const on = P.filter((p) => p.enabled); for (const p of P) p.renderToScreen = p === on.at(-1); return () => { for (const [p, e, s] of was) { p.enabled = e; p.renderToScreen = s; } }; };
  const silence = () => { const none = () => {}, l = []; for (const [o, names] of [[gl, ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'clearBufferfv', 'blitFramebuffer']], [multi, ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL', 'multiDrawElementsInstancedWEBGL', 'multiDrawArraysInstancedWEBGL']]]) if (o) for (const n of names) if (o[n]) { l.push([o, n]); o[n] = none; } return () => { for (const [o, n] of l) delete o[n]; }; };
  let still = false; const CASES = {
    // the rules of src/instances.js off, as before they came in: here "saves" is below zero by what they win
    old: ['As before the first speed update', () => { const C = cull.rules, was = { ...C }, set = (on) => { Object.assign(C, on ? was : { speck: 0, sight: false, mirror: false }); for (const [o, B] of cull.inst.of) { const O = o.userData.instances; if (O.mirrorIndex) B.copies[B.copies.length - 1].geometry.setIndex(on ? O.mirrorIndex : o.geometry.index); } }; set(false); return () => set(true); }],
    full: ['Everything', () => () => {}],
    turn: ['Everything, camera turning', () => { turn = 1; return () => { turn = 0; droneRot.yaw = yaw; }; }],
    pixels: [`Pixel ratio ${small.toFixed(2)} instead of ${ratio.toFixed(2)}`, () => { size(small); return () => size(ratio); }],
    shadows: ['Shadow maps not redrawn', () => { const m = renderer.shadowMap; m.autoUpdate = false; m.needsUpdate = false; return () => { m.autoUpdate = true; for (const l of nd.csm.lights) l.shadow.needsUpdate = true; }; }],
    ao: ['No ambient occlusion', () => { const f = post.setAO; if (!post.ao) return null; post.setAO(false); post.setAO = () => {}; return () => { post.setAO = f; post.setAO(true); }; }],
    effects: ['No sun shafts, bloom, lens, smoothing', () => { const i = post.composer.passes.findIndex((p) => p.effects?.includes(post.atmo)); return without((p, k) => p === post.volume || (i > 0 && k > i)); }],
    turf: ['No turf', () => hide((o) => within(o, 'turf'))],
    trees: ['No trees and bushes', () => hide((o) => /^(leaf[MN]|bark|impostor|sway)/.test(key(o)))],
    people: ['No people', () => hide((o) => /^(crowd\d|crowdCard|fanCard|team)/.test(key(o)) || within(o, 'stadium-teams'))],
    mirror: ['Lake mirror not redrawn', () => { still = true; return () => { still = false; for (const M of cull.mirrors) M.seen = true; }; }],
    js: ['Nothing drawn (see: our code ms)', () => { dry = true; const f = silence(); return () => { dry = false; f(); }; }],
  };

  // ---- measuring
  const free = [], wait = []; let n0 = 0;
  const shoot = (k) => { // k whole frames of the game inside one frame of the display
    let q = null; if (T && wait.length < 6) { q = free.pop() || gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, q); }
    const t = performance.now(); for (let i = 0; i < k; i++) { n0++; if (turn) droneRot.yaw = yaw + 0.35 * Math.sin(n0 * 0.05); if (still) for (const M of cull.mirrors) { M.seen = false; M.wait = false; } loop(t); } const js = (performance.now() - t) / k;
    if (q) { gl.endQuery(T.TIME_ELAPSED_EXT); wait.push(q); } return js;
  };
  const timer = (out, k) => { while (wait.length && gl.getQueryParameter(wait[0], gl.QUERY_RESULT_AVAILABLE)) { const q = wait.shift(); if (!gl.getParameter(T.GPU_DISJOINT_EXT) && out) out.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 / k); free.push(q); } };
  async function sample(k, time, warm = WARM) {
    let begun = performance.now();
    for (;;) {
      const h = hides, F = [], J = [], G = [], W = []; let t0 = performance.now(), n = 0, was = t0, built = renderer.info.programs.length, quiet = t0;
      // until the time is up and nothing has been compiled or held a frame up for a while; never for long
      for (;;) { const now = performance.now(), d = now - was; was = now; if (n > 1) { W.push(d); const p = renderer.info.programs.length; if (p !== built || (W.length > 4 && d > 3 * at(W, 0.5))) { built = p; quiet = now; } } if (lost || stopped || late() || (now - t0 >= warm && (n >= 3 || now - t0 > 4000) && (now - quiet >= Math.min(warm, 300) || now - t0 > warm + (warm > WARM ? 5000 : 2000)))) break; await frame(); shoot(k); timer(null, k); n++; }
      renderer.info.reset(); let last = 0; t0 = 0; n = 0;
      while (!lost && !stopped && h === hides) { await frame(); const now = performance.now(); if (last) F.push((now - last) / k); else t0 = now; last = now; if (F.length && ((now - t0 >= time && F.length >= 4) || now - t0 > 6000 || late())) break; J.push(shoot(k)); n++; timer(G, k); }
      if (lost || stopped) return null; if (h !== hides) { while (document.hidden) await new Promise((r) => setTimeout(r, 300)); until += performance.now() - begun; begun = performance.now(); continue; } // the window was put away: once more
      if (T) { await frame(); await frame(); timer(G, k); } const I = renderer.info.render; return { frames: F.length * k, k, avg: mean(F), med: at(F, 0.5), p95: at(F, 0.95), js: mean(J), gpu: G.length ? mean(G.slice(1).length ? G.slice(1) : G) : null, draws: Math.round(I.calls / n / k), tris: I.triangles / n / k };
    }
  }

  // ---- how much is a draw call? 2000 tiny triangles three ways, each on its own small picture and waited for
  async function drawTest() {
    const N = 2000, rt = new THREE.WebGLRenderTarget(64, 64), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1), mat = new THREE.MeshBasicMaterial(), many = new THREE.Scene(), one = new THREE.Scene(), P = new Float32Array(N * 9), I = new Uint32Array(N * 3), px = new Uint8Array(4), counts = new Int32Array(N).fill(3), starts = new Int32Array(N); many.matrixWorldAutoUpdate = one.matrixWorldAutoUpdate = false;
    for (let i = 0; i < N; i++) { const x = (i % 50) / 25 - 1, y = Math.floor(i / 50) / 20 - 1, t = new Float32Array([x, y, 0, x + 0.03, y, 0, x, y + 0.03, 0]); P.set(t, i * 9); I.set([i * 3, i * 3 + 1, i * 3 + 2], i * 3); starts[i] = i * 12; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(t, 3)); g.setIndex([0, 1, 2]); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; many.add(m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setDrawRange(0, 3); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; one.add(m); const back = renderer.getRenderTarget();
    const ways = [['2000 meshes, one draw each', many, null], ['1 mesh, 2000 single draws', one, () => { for (let i = 0; i < N; i++) gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_INT, starts[i]); }]]; if (multi) ways.push(['1 mesh, 1 multi-draw of 2000', one, () => multi.multiDrawElementsWEBGL(gl.TRIANGLES, counts, 0, gl.UNSIGNED_INT, starts, 0, N)]); else R.notes.push('This browser has no multi-draw.');
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (const [name, sc, after] of ways) { m.onAfterRender = after || (() => {}); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.render(sc, cam); renderer.setRenderTarget(rt); sync(); let n = 0, js = 0; const t = performance.now(); do { const a = performance.now(); renderer.render(sc, cam); js += performance.now() - a; n++; } while (performance.now() - t < 500 && n < 400); sync(); R.draws.push({ name, total: (performance.now() - t) / n / (N / 1000), js: js / n / (N / 1000) }); renderer.setRenderTarget(back); await frame(); }
    for (const c of many.children) c.geometry.dispose(); g.dispose(); mat.dispose(); rt.dispose();
  }

  // ---- the run
  try {
    step('waiting for the last textures'); await Promise.race([perf.refined, new Promise((r) => setTimeout(r, 45000))]);
    step('the refresh rate of the display'); let begin = performance.now(); until = begin + BUDGET; const F = []; let a = 0; for (let i = 0; i < 50; i++) { await frame(); const b = performance.now(); if (i > 5) F.push(b - a); a = b; } const refresh = at(F, 0.5);
    Object.assign(R.info, { 'graphics card': dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'not told', browser: navigator.userAgent, quality, window: `${innerWidth} x ${innerHeight}`, 'screen pixels per point': devicePixelRatio, 'pixels drawn': `${gl.drawingBufferWidth} x ${gl.drawingBufferHeight}`, 'display refresh': `${ms(refresh)} ms (${Math.round(1000 / refresh)} Hz)`, 'graphics timer': T ? 'yes' : 'not in this browser, frame times only', 'processor threads': navigator.hardwareConcurrency }); keep();
    const jobs = Object.entries(PLAN).flatMap(([v, l]) => l.split(' ').map((c) => [v, c])); jobs.push(['hero', 'full']); const cut = []; let k = 1, view = null, cost = 0;
    // does this step still fit, with the more important ones that are to come, the last look at the first picture and the price of a draw?
    const fits = (j) => { if (!cost || j === jobs.length - 1) return true; const rank = ([v, c]) => PLACE[v] + RANK[c], mine = rank(jobs[j]), room = until - performance.now() - 3500 - cost, need = jobs.slice(j, -1).filter((o, i) => rank(o) < mine || (rank(o) === mine && i === 0)), moves = new Set(need.map((o) => o[0]).filter((v) => v !== view)).size + 1; // + 1: back to the first place
      return need.length * cost + moves * (cost * 1.5 + 1200) + (jobs[j][1] === 'full' ? 2 * cost : 0) <= room; }; // a place with nothing but its full picture tells nothing
    for (let j = 0; j < jobs.length && !stopped && !lost; j++) {
      const [v, c] = jobs[j], end = j === jobs.length - 1, [label, take] = CASES[c]; if (!fits(j) || late()) { cut.push(`${v}: ${label}`); continue; } const say = (s) => step(`${v}: ${s}`, `Speed test ${j + 1} of ${jobs.length}\n${v}: ${s}\nPlease leave this window in front and the mouse alone. Esc stops.`);
      if (v !== view) { view = v; say('getting ready'); go(VIEWS[v]); if (await sample(1, 300, R.rows.length ? 1200 : 4000) == null) break; // drawing the place builds and sends what it needs, and nothing else
        if (!R.rows.length) for (let i = 0, was = Infinity; i < 5 && !late(); i++) { const s = await sample(1, 500, 100); if (!s || s.avg > 0.87 * was) break; was = s.avg; } // the very first place: until it no longer gets faster by itself, or everything measured later would look like a saving
        const first = R.rows.find((r) => r.view === v); if (first) k = first.k; else for (k = 1; k < 16;) { const s = await sample(k, 300, 100); if (!s || s.avg * k > refresh * 2.2) break; k = Math.min(16, Math.max(k + 1, Math.ceil(k * 2.5 * refresh / (s.avg * k)))); } } // quicker than the display can show: several frames at once
      say(label); const undo = take(); if (!undo) continue; const moves = new Set(jobs.slice(j + 1, -1).map((o) => o[0]).filter((o) => o !== v)).size + 1, left = until - performance.now() - 3500 - moves * 2700, s = await sample(k, THREE.MathUtils.clamp(left / (jobs.length - j) - WARM - 100, 500, 2000)); if (s) cost = Math.max(WARM, 3 * s.avg * k) + Math.max(600, 5 * s.avg * k); if (s && window.__benchSee) { const t = performance.now(); await window.__benchSee(v, c, () => shoot(1)); until += performance.now() - t; begin += performance.now() - t; } undo(); if (!s) break; // the hook is for tools/bench.cjs
      R.rows.push({ view: v, name: end ? 'Everything, once more at the end' : label, c, end, capped: s.avg * k < refresh * 1.25, ...s }); keep();
    }
    if (!stopped && !lost && !late()) { step('the price of a draw call'); await drawTest(); }
    R.seconds = Math.round((performance.now() - begin) / 1000); if (cut.length) R.notes.push(`This computer needs long for a frame, so that some steps were left out to stay under a minute and a half: ${cut.join('; ')}.`);
    const a1 = R.rows.find((r) => r.view === 'hero' && r.c === 'full' && !r.end), b1 = R.rows.find((r) => r.end); if (a1 && b1) R.notes.push(`From start to end the same picture went from ${ms(a1.avg)} to ${ms(b1.avg)} ms (${b1.avg >= a1.avg ? '+' : ''}${ms((b1.avg / a1.avg - 1) * 100, 0)} %): ${b1.avg < a1.avg ? 'still warming up at the start, or other programs' : 'heat or other programs'}. "Saves" counts from the faster of the two.`);
    R.notes.push('The crowd walks on during the test, so that draws and times differ by a few per cent from step to step in any case.');
    if (R.rows.some((r) => r.capped)) R.notes.push('Rows with "<" ran as fast as the display allows; the true time is shorter.'); if (R.rows.some((r) => r.k > 1)) R.notes.push('Where "per refresh" is above 1, several whole frames were drawn for each refresh of the display so that differences show; all times are for one frame.');
    if (!lost) finish(stopped ? 'stopped by hand' : 'complete');
  } catch (e) { if (!lost && !over) { R.notes.push('Error: ' + e.message); finish('error'); } console.error(e); }

  // ---- the table
  function finish(state) {
    over = true; R.state = state; R.doing = ''; keep(); box.replaceChildren(); box.style.background = '#0c1117'; const el = (t, s, p = main) => { const e = document.createElement(t); if (s != null) e.textContent = s; p.append(e); return e; }, main = document.createElement('div'); main.style.cssText = 'max-width:980px;margin:0 auto;padding:24px'; box.append(main);
    el('h2', `Speed test: ${state}`); const b = el('button', 'Copy results'); b.style.cssText = 'font:inherit;padding:8px 16px;cursor:pointer'; const said = el('span', '  Nothing is sent anywhere.');
    b.onclick = async () => { const s = text(R); try { await navigator.clipboard.writeText(s); said.textContent = '  Copied.'; } catch (e) { const a = el('textarea', s); a.style.cssText = 'display:block;width:100%;height:200px;margin-top:12px'; a.select(); said.textContent = document.execCommand?.('copy') ? '  Copied.' : '  Please copy the text below by hand.'; } };
    const put = (rows) => { const t = el('table'); t.style.cssText = 'border-collapse:collapse;margin:16px 0;width:100%'; rows.forEach((r, i) => { const tr = el('tr', null, t); r.forEach((c, j) => { const d = el(i ? 'td' : 'th', c, tr); d.style.cssText = `padding:3px 8px;border-bottom:1px solid #2a333d;text-align:${j < 2 && rows[0].length > 5 || j < 1 ? 'left' : 'right'}`; }); }); };
    for (const n of R.notes) el('p', n); if (R.rows.length) put(table(R)); if (R.draws.length) put(drawTable(R)); put([['Computer', ''], ...Object.entries(R.info).map(([a, c]) => [a, String(c)])]);
  }
  window.__bench = R; return R;
}

function table(R) {
  const base = {}; for (const r of R.rows) if (r.c === 'full' && !(base[r.view]?.avg <= r.avg)) base[r.view] = r; // the first place is seen twice: the faster one counts, as the other was still warming up or already hot
  return [['Place', 'Shown', 'ms average', 'median', '95 %', 'saves ms', 'our code ms', 'graphics ms', 'draws', 'M triangles', 'per refresh'], ...R.rows.map((r) => [r.view, r.name, (r.capped ? '<' : '') + ms(r.avg), ms(r.med), ms(r.p95), r.c === 'full' || r.c === 'js' || !base[r.view] ? '' : ms(base[r.view].avg - r.avg), ms(r.js), ms(r.gpu), String(r.draws), ms(r.tris / 1e6, 2), String(r.k)])];
}
const drawTable = (R) => [['Price of 1000 draws', 'ms in all', 'ms our code'], ...R.draws.map((d) => [d.name, ms(d.total, 3), ms(d.js, 3)])];
const text = (R) => [`Speed test, ${R.when}, ${R.state}`, ...Object.entries(R.info).map(([a, b]) => `${a}: ${b}`), '', ...R.notes, '', ...table(R).map((r) => r.join('\t')), '', ...drawTable(R).map((r) => r.join('\t')), ...(R.earlier ? ['', R.earlier] : [])].join('\n');
