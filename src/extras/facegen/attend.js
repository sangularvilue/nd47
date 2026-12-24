// Who looks at whom: the nearest companion's direction as four bits beside the face id (iLook.w, high half): 1-13 a direction, 14 eyes on the phone, 0 nobody.
// When a head turns there is decided in the shader (extras/faces.js), so nothing has to be written per frame.
export function attend(near, most = 96) {
  const n = Math.min(near.length, most); if (n < 2) return; for (let i = 0; i < n; i++) { const P = near[i]; if (P.act === 'phone') { P.att = 14; continue; } let b = 1.9 * 1.9, yaw = 9; const s = Math.sin(P.h), c = Math.cos(P.h);
    for (let j = 0; j < n; j++) { if (j === i) continue; const Q = near[j], dx = Q.x - P.x, dy = Q.y - P.y, d = dx * dx + dy * dy; if (d < b && d > 0.04) { const a = Math.atan2(dx * c + dy * s, dx * s - dy * c); if (Math.abs(a) < 1.95) { b = d; yaw = a; } } }
    P.att = yaw === 9 ? 0 : Math.max(1, Math.min(13, Math.round(yaw / 0.2) + 7)); }
}
