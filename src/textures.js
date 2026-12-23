// Procedural canvas textures. Everything is generated at load so the project ships no image assets.
import * as THREE from 'three';
import { facadeND, facadeHouse, facadeCommercial, facadeConcrete, facadeMetal, facadeLibrary, facadeStadium, facadeModern, facadeSash, facadeHall, sidingPBR, woodPBR, roofPBR, leafCard, barkTex } from './pbr.js';

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const reseed = (s) => { seed = s; };

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
function noiseFill(g, w, h, base, amp, n = 4000, size = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = (rnd() - 0.5) * amp;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(rnd() * w, rnd() * h, size * (0.5 + rnd()), size * (0.5 + rnd()));
  }
}
function bricks(g, x0, y0, w, h, bw, bh, base, jitter, mortar) {
  g.fillStyle = mortar; g.fillRect(x0, y0, w, h);
  for (let y = 0, row = 0; y < h; y += bh, row++) {
    for (let x = row % 2 ? -bw / 2 : 0; x < w; x += bw) {
      const j = (rnd() - 0.5) * jitter;
      const [r, gg, b] = base;
      g.fillStyle = `rgb(${r + j * 255 | 0},${gg + j * 240 | 0},${b + j * 210 | 0})`;
      g.fillRect(x0 + x + 0.6, y0 + y + 0.6, bw - 1.2, bh - 1.2);
    }
  }
}

function fieldTex() {
  // Football field; canvas maps 0..1 across an area 140 m (length) x 70 m (width)
  const W = 2048, Hh = 1024; const [c, g] = canvas(W, Hh);
  const L = 140, Wd = 70, sx = W / L, sy = Hh / Wd;
  for (let i = 0; i < 28; i++) { g.fillStyle = i % 2 ? '#3f8a32' : '#46953a'; g.fillRect(i * W / 28, 0, W / 28 + 1, Hh); }
  const fx0 = (L - 109.7) / 2, fy0 = (Wd - 48.8) / 2;
  const X = (m) => (fx0 + m) * sx, Y = (m) => (fy0 + m) * sy;
  // end zones (navy) with gold text
  g.fillStyle = '#0c2340'; g.fillRect(X(0), Y(0), 9.14 * sx, 48.8 * sy); g.fillRect(X(100.58), Y(0), 9.14 * sx, 48.8 * sy);
  g.fillStyle = '#c99700'; g.font = `bold ${5.2 * sy}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, rot] of [[X(4.57), -Math.PI / 2], [X(105.15), Math.PI / 2]]) { g.save(); g.translate(x, Y(24.4)); g.rotate(rot); g.fillText('NOTRE DAME', 0, 0); g.restore(); }
  g.strokeStyle = '#f4f4ee'; g.lineWidth = 5;
  g.strokeRect(X(0), Y(0), 109.7 * sx, 48.8 * sy);
  g.fillStyle = '#f4f4ee';
  for (let yd = 0; yd <= 100; yd += 5) { const x = X(9.14 + yd * 0.9144); g.fillRect(x - 2, Y(0), 4, 48.8 * sy); }
  for (let yd = 1; yd < 100; yd++) { const x = X(9.14 + yd * 0.9144); for (const y of [0.3, 18.2, 29.9, 48.1]) g.fillRect(x - 1.5, Y(y), 3, 0.6 * sy); }
  g.font = `bold ${2 * sy}px Arial`;
  for (let yd = 10; yd <= 90; yd += 10) { const x = X(9.14 + yd * 0.9144), n = yd <= 50 ? yd : 100 - yd; g.fillText(String(n), x, Y(8)); g.save(); g.translate(x, Y(40.8)); g.rotate(Math.PI); g.fillText(String(n), 0, 0); g.restore(); }
  // midfield: interlocking monogram approximated with serif letters
  g.fillStyle = '#c99700'; g.font = `bold ${9 * sy}px Georgia, serif`; g.fillText('ND', X(54.85), Y(24.4));
  const t = tex(c, { repeat: false }); return t;
}
// Stadium crowd: tiny fans in navy / gold / green / white.
function crowdTex() {
  const W = 1024, Hh = 64; const [c, g] = canvas(W, Hh);
  g.fillStyle = '#2b2f36'; g.fillRect(0, 0, W, Hh);
  const cols = ['#0c2340', '#0c2340', '#1b3a66', '#c99700', '#d4af37', '#e8c547', '#00843d', '#1a9a4f', '#f2f2f2', '#dddddd', '#6b0f1a', '#1f1f1f', '#c8102e'];
  for (let y = 4; y < Hh; y += 14) for (let x = 0; x < W; x += 6 + rnd() * 2) {
    if (rnd() < 0.06) continue;
    g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fillRect(x, y + rnd() * 2, 5, 8);
    g.fillStyle = ['#f1c9a5', '#d9a47a', '#8d5a3b', '#e8b890'][(rnd() * 4) | 0]; g.fillRect(x + 1, y - 2 + rnd() * 2, 3, 3);
  }
  return tex(c);
}
function scoreboardTex() {
  const W = 1024, Hh = 512; const [c, g] = canvas(W, Hh);
  g.fillStyle = '#05070c'; g.fillRect(0, 0, W, Hh);
  const gr = g.createLinearGradient(0, 0, W, Hh); gr.addColorStop(0, '#0c2340'); gr.addColorStop(1, '#16386b');
  g.fillStyle = gr; g.fillRect(12, 12, W - 24, Hh - 24);
  g.fillStyle = '#c99700'; g.font = 'bold 120px Georgia, serif'; g.textAlign = 'center'; g.fillText('IRISH', W / 2, 180);
  g.fillStyle = '#ffffff'; g.font = 'bold 64px Arial'; g.fillText('HOME  0   —   VISITOR  0', W / 2, 300);
  g.font = '44px Arial'; g.fillStyle = '#e8c547'; g.fillText('KICKOFF 3:30 PM   •   1ST   15:00', W / 2, 400);
  return tex(c, { repeat: false });
}
function signTex(text, sub = '', bg = '#1d1d1d', fg = '#f5c518') {
  const W = 512, Hh = 256; const [c, g] = canvas(W, Hh);
  g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
  g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(10, 10, W - 20, Hh - 20);
  g.fillStyle = fg; g.textAlign = 'center'; g.font = 'bold 64px Arial'; g.fillText(text, W / 2, 120);
  g.font = 'bold 30px Arial'; g.fillStyle = '#ffffff'; g.fillText(sub, W / 2, 190);
  return tex(c, { repeat: false });
}

export function makeTextures() {
  reseed(4747);
  return {
    facade: [facadeND(), facadeHouse(), facadeCommercial(), facadeConcrete(), facadeMetal(), facadeLibrary(), facadeStadium(), facadeModern(), facadeSash(), facadeHall()], siding: sidingPBR(), wood: woodPBR(),
    roof: Object.fromEntries(['slate', 'tile', 'copper', 'shingle', 'flat', 'lead'].map((k) => [k, roofPBR(k)])),
    leaf: leafCard(), bark: barkTex(),
    field: fieldTex(),
    crowd: crowdTex(), scoreboard: scoreboardTex(),
    sign: signTex,
  };
}
