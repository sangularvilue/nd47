// Procedural canvas textures. Everything is generated at load so the project ships no image assets.
import * as THREE from 'three';
import { facadeND, facadeHouse, facadeCommercial, facadeConcrete, facadeMetal, facadeLibrary, facadeStadium, facadeModern, facadeSash, facadeHall, facadePair, sidingPBR, woodPBR, roofPBR, leafCard, barkTex } from './pbr.js';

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
    facade: [facadeND(), facadeHouse(), facadeCommercial(), facadeConcrete(), facadeMetal(), facadeLibrary(), facadeStadium(), facadeModern(), facadeSash(), facadeHall(), null, facadePair()], siding: sidingPBR(), wood: woodPBR(),
    roof: Object.fromEntries(['slate', 'tile', 'copper', 'shingle', 'flat', 'lead'].map((k) => [k, roofPBR(k)])),
    leaf: leafCard(), bark: barkTex(),
    sign: signTex,
  };
}
