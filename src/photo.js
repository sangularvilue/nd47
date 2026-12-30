// Photo mode: the world holds still, the camera is free. The panel sets the lens and the tilt; Save writes a PNG without the interface.
const $ = (id) => document.getElementById(id);
export class PhotoMode {
  constructor({ camera, renderer, onExit, render, resize, place, credit, lite, lens }) {
    Object.assign(this, { camera, renderer, render, resize, place, credit, lite, lens }); this.fov = 50; this.roll = 0; this.blur = 0; this.n = 0; this.busy = false;
    $('phFov').addEventListener('input', (e) => { this.fov = +e.target.value; this.show(); });
    $('phRoll').addEventListener('input', (e) => { this.roll = +e.target.value; this.show(); });
    if (lite) $('phBlur').parentElement.remove(); else $('phBlur').addEventListener('input', (e) => this.soften(+e.target.value));
    if (lite) $('phSave').textContent = 'Save photo';
    $('phSave').addEventListener('click', () => (this.ready ? this.share() : this.save())); $('phHide').addEventListener('click', () => this.clean(true)); $('phExit').addEventListener('click', onExit);
    // with the interface hidden, a tap or click that is not a drag brings it back
    let d = null; const el = renderer.domElement;
    el.addEventListener('pointerdown', (e) => { d = e.isPrimary ? [e.clientX, e.clientY] : [1e9, 0]; }); el.addEventListener('pointercancel', () => { d = null; });
    el.addEventListener('pointerup', (e) => { if (e.isPrimary && d && this.hidden && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < (lite ? 12 : 6)) this.clean(false); if (e.isPrimary) d = null; });
  }
  get hidden() { return document.body.classList.contains('clean'); }
  show() { $('phFov').value = this.fov; $('phRoll').value = this.roll; $('phFovV').textContent = Math.round(this.fov) + '°'; $('phRollV').textContent = this.roll + '°'; }
  soften(v) { this.blur = v; if (this.lite) return; $('phBlur').value = v; $('phBlurV').textContent = v || 'off'; this.lens(v)?.catch?.((e) => console.warn('photo lens', e)); }
  clean(on) { document.body.classList.toggle('clean', on); if (on) document.activeElement?.blur(); this.onClean?.(on); }
  enter() { this.forget(); this.back = this.fov = this.camera.fov; this.roll = 0; $('phMsg').textContent = ''; this.clean(false); this.show(); }
  leave() { this.clean(false); if (this.blur) this.soften(0); }
  zoom(d) { this.fov = Math.min(100, Math.max(12, this.fov * Math.exp(d * 0.0008))); this.show(); }
  key(code) { if (code === 'KeyH') this.clean(!this.hidden); else if (code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') this.save(); }
  forget() { if (this.ready) { this.ready = null; $('phSave').textContent = 'Save photo'; } }
  // phones: the share sheet has "Save Image". It opens only shortly after a touch; when the picture took longer, the button asks for one more
  async share() {
    const { file, w, h } = this.ready;
    try { await navigator.share({ files: [file] }); this.forget(); $('phMsg').textContent = `Shared ${w} × ${h}`; } catch (e) {
      if (e.name === 'AbortError') { this.forget(); $('phMsg').textContent = ''; } else if (e.name === 'NotAllowedError' && !this.asked) { this.asked = true; $('phSave').textContent = 'Share or keep it'; $('phMsg').textContent = 'The photo is ready. Tap once more, then choose Save Image.'; }
      else { this.forget(); this.download(file, file.name); $('phMsg').textContent = `Saved ${w} × ${h}`; }
    }
  }
  download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
  async save() {
    if (this.busy) return; this.busy = true; $('phMsg').textContent = 'Saving…'; $('phSave').disabled = true;
    await new Promise((r) => setTimeout(r, 30));
    const r = this.renderer, el = r.domElement, old = r.getPixelRatio(); let up = false;
    try {
      // a sharper frame than the screen's, up to 2160 lines, where there is memory for it
      const want = this.lite ? old : Math.min(4, Math.max(old, Math.min(2160 / innerHeight, 3840 / innerWidth))); up = want > old * 1.05;
      if (up) { r.setPixelRatio(want); this.resize(); }
      this.render(); if (up) this.render(); // the second pass gives temporal effects a settled history
      const c = document.createElement('canvas'); c.width = el.width; c.height = el.height; const g = c.getContext('2d', { alpha: false }); g.drawImage(el, 0, 0);
      const by = this.credit(); if (by) { const s = Math.round(c.height / 60); g.font = `${s}px sans-serif`; g.textAlign = 'right'; g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = s / 3; g.fillText(by, c.width - s, c.height - s); }
      if (up) { r.setPixelRatio(old); this.resize(); up = false; }
      const blob = await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('the browser returned no image'))), 'image/png'));
      const name = `game-day-${(this.place() || 'notre-dame').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${++this.n}.png`;
      this.last = { name, size: blob.size, width: c.width, height: c.height };
      const sh = $('shutter'); sh.classList.add('on'); setTimeout(() => sh.classList.remove('on'), 60);
      const file = this.lite && navigator.canShare ? new File([blob], name, { type: 'image/png' }) : null;
      if (file && navigator.canShare({ files: [file] })) { this.ready = { file, w: c.width, h: c.height }; this.asked = false; await this.share(); }
      else { this.download(blob, name); $('phMsg').textContent = `Saved ${c.width} × ${c.height}`; }
    } catch (e) { console.warn('photo', e); $('phMsg').textContent = 'Could not save: ' + e.message; if (up) { r.setPixelRatio(old); this.resize(); } }
    $('phSave').disabled = false; this.busy = false;
  }
}
