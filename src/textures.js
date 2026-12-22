// Procedural canvas textures. Everything is generated at load so the project ships no image assets.
import * as THREE from 'three';
import { facadeND, facadeHouse, facadeCommercial, facadeConcrete, facadeMetal, facadeLibrary, facadeStadium, facadeModern, facadeSash, sidingPBR, woodPBR, roofPBR, leafCard, barkTex } from './pbr.js';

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

// ---- Ground
function groundTex(kind) {
  const S = 512;
  const [c, g] = canvas(S);
  const P = {
    lawn: ['#5a7a34', 0.22], grass: ['#5f8436', 0.2], wood: ['#4d4a2c', 0.35], meadow: ['#7b8446', 0.3],
    residential: ['#607c3a', 0.25], farm: ['#6f6a3e', 0.3], cemetery: ['#5a7a38', 0.2], base: ['#5d7836', 0.26],
  }[kind] || ['#5d7836', 0.25];
  noiseFill(g, S, S, P[0], P[1], 26000, 2.5);
  // clumps
  for (let i = 0; i < 180; i++) {
    const x = rnd() * S, y = rnd() * S, r = 10 + rnd() * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = rnd() < 0.5;
    gr.addColorStop(0, dark ? 'rgba(30,40,10,0.10)' : 'rgba(200,190,90,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  if (kind === 'wood' || kind === 'lawn' || kind === 'grass' || kind === 'base') {
    // fallen autumn leaves
    const n = kind === 'wood' ? 5000 : 700;
    for (let i = 0; i < n; i++) { const hue = 15 + rnd() * 35; g.fillStyle = `hsla(${hue},70%,${35 + rnd() * 20}%,${0.5 + rnd() * 0.4})`; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 3, 2 + rnd() * 2); }
  }
  return tex(c);
}
function asphaltTex() {
  const S = 512; const [c, g] = canvas(S);
  noiseFill(g, S, S, '#4a4b4d', 0.16, 30000, 1.5);
  for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(20,20,20,0.35)'; g.lineWidth = 1.5; g.beginPath(); let x = rnd() * S, y = rnd() * S; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
  return tex(c);
}
function concreteTex() {
  const S = 512; const [c, g] = canvas(S);
  noiseFill(g, S, S, '#aba497', 0.12, 18000, 1.5);
  g.fillStyle = 'rgba(70,60,50,0.28)';
  for (let x = 0; x < S; x += 128) g.fillRect(x, 0, 2, S);
  for (let y = 0; y < S; y += 128) g.fillRect(0, y, S, 2);
  return tex(c);
}
function parkingTex() {
  // 1 tile = 20 m x 20 m; stalls 2.7 m wide
  const S = 512; const [c, g] = canvas(S);
  noiseFill(g, S, S, '#505154', 0.14, 30000, 1.5);
  const m = S / 20;
  g.fillStyle = 'rgba(235,235,225,0.75)';
  for (let x = 0; x < 20; x += 2.7) { g.fillRect(x * m, 1 * m, 3, 5.2 * m); g.fillRect(x * m, 13.6 * m, 3, 5.2 * m); }
  return tex(c);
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
function pitchTex() {
  const S = 512; const [c, g] = canvas(S);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#4a8c36' : '#529a3c'; g.fillRect(i * S / 8, 0, S / 8, S); }
  noiseFill(g, S, S, 'rgba(0,0,0,0)', 0.08, 8000, 2);
  return tex(c);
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
// "Word of Life" mosaic (134 ft tall, south face of the library tower) — a stylised homage, not a copy.
function muralTex() {
  const W = 1024, Hh = 2048; const [c, g] = canvas(W, Hh), pick = (a) => a[(rnd() * a.length) | 0];
  const poly = (f, ...p) => { g.fillStyle = f; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  // field: angular shards of tan, rust and slate running outward from the risen figure
  g.fillStyle = '#9a7c58'; g.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 1500; i++) { const x = rnd() * W, y = rnd() * Hh, a = Math.atan2(y - 420, x - 512) + (rnd() - 0.5) * 0.5, l = 40 + rnd() * 110, w = 8 + rnd() * 26, dx = Math.cos(a), dy = Math.sin(a); poly(pick(['#b98f63', '#a88256', '#c7a779', '#8a6648', '#d1b88c', '#7b5a44', '#98714b', '#6f7b80', '#b0a184']), [x, y], [x + dx * l - dy * w, y + dy * l + dx * w], [x + dx * l * 1.3, y + dy * l * 1.3], [x + dx * l * 0.6 + dy * w, y + dy * l * 0.6 - dx * w]); }
  // the cross behind Him and the rings of light
  poly('#6b4a35', [482, 0], [548, 0], [556, 1080], [474, 1080]); poly('#6b4a35', [90, 330], [934, 330], [934, 392], [90, 392]);
  for (const [r, col] of [[330, '#d9c08e'], [285, '#c3a067'], [236, '#e2cf9f'], [180, '#d0ab63']]) { g.strokeStyle = col; g.lineWidth = 17; g.setLineDash([58, 9, 26, 9]); g.beginPath(); g.arc(512, 330, r, 0, 7); g.stroke(); } g.setLineDash([]);
  // the assembly: robed figures in overlapping rows, each with a shaded side, a book or scroll, and a nimbus
  const robe = [['#80503f', '#5f3a2d'], ['#56646f', '#414d57'], ['#6b7056', '#50543f'], ['#6a5a66', '#50434d'], ['#927b4c', '#6f5d3a'], ['#a9987a', '#82745b'], ['#6d5644', '#4f3e31'], ['#4a6a6c', '#334b4d']];
  for (let row = 0; row < 7; row++) {
    const n = 9 + row, y = 840 + row * 168, s = 1.1 - row * 0.02;
    for (let i = 0; i < n; i++) {
      const x = ((i + (row % 2 ? 0.1 : 0.55)) / n) * W + (rnd() - 0.5) * 16, yy = y + Math.abs(i - (n - 1) / 2) * (row < 3 ? -14 : -4) + rnd() * 18; if (row < 1 && Math.abs(x - 512) < 175) continue;
      const [a, b2] = pick(robe), w = 40 * s, h = 235, skin = pick(['#d2a67c', '#b98a62', '#c79a70', '#8f6447']);
      poly(a, [x - w * 0.55, yy + 42], [x + w * 0.55, yy + 42], [x + w * 1.05, yy + 110], [x + w * 0.95, yy + h], [x - w * 0.95, yy + h], [x - w * 1.05, yy + 110]); poly(b2, [x + 4, yy + 42], [x + w * 0.55, yy + 42], [x + w * 1.05, yy + 110], [x + w * 0.95, yy + h], [x + 14, yy + h]);
      for (let f = -2; f <= 2; f++) { g.strokeStyle = f % 2 ? b2 : '#d8c9a4'; g.lineWidth = f % 2 ? 4 : 2; g.beginPath(); g.moveTo(x + f * 9, yy + 66); g.lineTo(x + f * 15, yy + h); g.stroke(); }
      g.strokeStyle = '#d9b75a'; g.lineWidth = 5; g.beginPath(); g.arc(x, yy + 20, 27, 0, 7); g.stroke(); g.fillStyle = skin; g.beginPath(); g.ellipse(x, yy + 22, 14, 19, 0, 0, 7); g.fill(); g.fillStyle = pick(['#3b2a20', '#55402e', '#8a8377', '#241c17']); g.beginPath(); g.ellipse(x, yy + 11, 16, 11, 0, Math.PI, 0); g.fill(); if (rnd() < 0.55) { g.beginPath(); g.ellipse(x, yy + 36, 11, 9, 0, 0, Math.PI); g.fill(); }
      if (rnd() < 0.5) { poly('#e4d6b2', [x - 20, yy + 92], [x + 10, yy + 86], [x + 14, yy + 124], [x - 16, yy + 130]); g.fillStyle = skin; g.beginPath(); g.arc(x + 13, yy + 112, 8, 0, 7); g.fill(); }
    }
  }
  // Christ the Teacher, arms raised
  const RB = '#eadfc4', SH = '#c4b48f', DK = '#9d8a66';
  poly(RB, [440, 300], [584, 300], [606, 520], [650, 1090], [374, 1090], [418, 520]); poly(SH, [530, 300], [584, 300], [606, 520], [650, 1090], [560, 1090]);
  poly(RB, [446, 312], [470, 420], [352, 318], [252, 172], [262, 118], [318, 150], [372, 232]); poly(SH, [470, 420], [352, 318], [252, 172], [296, 236], [362, 300]);
  poly(RB, [578, 312], [554, 420], [672, 318], [772, 172], [762, 118], [706, 150], [652, 232]); poly(SH, [554, 420], [672, 318], [772, 172], [728, 236], [662, 300]);
  for (const f of [-92, -58, -26, 8, 42, 78, 108]) { g.strokeStyle = f % 4 ? DK : '#f5eddb'; g.lineWidth = 6; g.beginPath(); g.moveTo(512 + f * 0.45, 400); g.quadraticCurveTo(512 + f * 0.8, 700, 512 + f * 1.15, 1088); g.stroke(); }
  poly('#a8472f', [444, 306], [500, 300], [560, 560], [586, 1000], [530, 1010], [506, 600]); 
  for (const s of [-1, 1]) { g.fillStyle = '#cf9f74'; g.beginPath(); g.ellipse(512 + s * 252, 98, 22, 38, s * 0.25, 0, 7); g.fill(); for (let k = -2; k <= 2; k++) { g.strokeStyle = '#cf9f74'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(512 + s * 254 + k * 8, 78); g.lineTo(512 + s * 258 + k * 13, 30 + Math.abs(k) * 8); g.stroke(); } }
  g.fillStyle = '#e3c063'; g.beginPath(); g.arc(512, 212, 92, 0, 7); g.fill(); g.strokeStyle = '#b8913c'; g.lineWidth = 7; g.stroke();
  g.fillStyle = '#4a3023'; g.beginPath(); g.ellipse(512, 214, 46, 66, 0, 0, 7); g.fill(); g.fillRect(470, 220, 84, 74); g.fillStyle = '#d3a57a'; g.beginPath(); g.ellipse(512, 220, 33, 50, 0, 0, 7); g.fill(); g.fillStyle = '#b98860'; g.beginPath(); g.ellipse(528, 224, 17, 46, 0, 0, 7); g.fill();
  g.fillStyle = '#4a3023'; g.beginPath(); g.ellipse(512, 262, 28, 26, 0, 0, Math.PI); g.fill(); g.fillRect(488, 208, 16, 5); g.fillRect(520, 208, 16, 5); g.fillRect(500, 250, 24, 5);
  // cut into granite: irregular stones about 15 cm across, thin joints, and the seams of the hung panels
  const img = g.getImageData(0, 0, W, Hh), d = img.data, src = new Uint8ClampedArray(d);
  for (let y = 0; y < Hh; y += 6) for (let x = 0, k = 0; x < W; k++) {
    const w = 5 + ((rnd() * 7) | 0), ii = (Math.min(Hh - 1, y + 3) * W + Math.min(W - 1, x + (w >> 1))) * 4, j = (rnd() - 0.5) * 34, warm = (rnd() - 0.5) * 10;
    for (let yy = 0; yy < 6 && y + yy < Hh; yy++) for (let xx = 0; xx < w && x + xx < W; xx++) { const q = ((y + yy) * W + x + xx) * 4, e = xx === w - 1 || yy === 5 ? 0.72 : 1; d[q] = (src[ii] + j + warm) * e; d[q + 1] = (src[ii + 1] + j) * e; d[q + 2] = (src[ii + 2] + j - warm) * e; }
    x += w;
  }
  g.putImageData(img, 0, 0); g.fillStyle = 'rgba(40,32,26,0.5)'; for (let y = 0; y < Hh; y += 114) g.fillRect(0, y, W, 2); for (let x = 0; x < W; x += 170) g.fillRect(x, 0, 2, Hh);
  return tex(c, { repeat: false });
}
function waterNormals() {
  const S = 256; const [c, g] = canvas(S);
  const h = new Float32Array(S * S);
  for (let o = 0; o < 5; o++) {
    const f = 2 ** (o + 1), a = 1 / (o + 1);
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2, v = (y / S) * Math.PI * 2;
      h[y * S + x] += a * (Math.sin(u * f + ph[0] + Math.sin(v * f + ph[1])) + Math.sin(v * f * 1 + ph[2] + Math.cos(u * f + ph[3])));
    }
  }
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x - 1 + S) % S)], dy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x];
    const n = new THREE.Vector3(-dx * 0.6, -dy * 0.6, 1).normalize();
    const k = (y * S + x) * 4;
    img.data[k] = (n.x * 0.5 + 0.5) * 255; img.data[k + 1] = (n.y * 0.5 + 0.5) * 255; img.data[k + 2] = (n.z * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, { srgb: false });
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
    facade: [facadeND(), facadeHouse(), facadeCommercial(), facadeConcrete(), facadeMetal(), facadeLibrary(), facadeStadium(), facadeModern(), facadeSash()], siding: sidingPBR(), wood: woodPBR(),
    roof: Object.fromEntries(['slate', 'tile', 'copper', 'shingle', 'flat', 'lead'].map((k) => [k, roofPBR(k)])),
    leaf: leafCard(), bark: barkTex(),
    ground: Object.fromEntries(['base', 'lawn', 'grass', 'wood', 'meadow', 'residential', 'farm', 'cemetery'].map((k) => [k, groundTex(k)])),
    asphalt: asphaltTex(), concrete: concreteTex(), parking: parkingTex(), field: fieldTex(), pitch: pitchTex(),
    crowd: crowdTex(), mural: muralTex(), waterNormals: waterNormals(), scoreboard: scoreboardTex(),
    sign: signTex,
  };
}
