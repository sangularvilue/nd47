// What the lens does with the sun in frame: veiling glare, a starburst from the aperture blades, a short streak, a few faint coated-glass
// ghosts and the dust they light up. Everything scales with the visible share of the sun, so a branch or a passer-by puts it out.
import * as THREE from 'three';
import { Effect } from 'postprocessing';

function dirt() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 288); g.globalCompositeOperation = 'lighter';
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { const x = r() * 512, y = r() * 288, R = i < 26 ? 14 + r() * 26 : 1.2 + r() * r() * 9, a = i < 26 ? 0.05 + r() * 0.06 : 0.1 + r() * 0.35, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(255,255,255,${a * 0.7})`); q.addColorStop(0.72, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
  g.lineWidth = 0.7; for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(255,255,255,${0.04 + r() * 0.1})`; g.beginPath(); const x = r() * 512, y = r() * 288; g.moveTo(x, y); g.quadraticCurveTo(x + r() * 50 - 25, y + r() * 50 - 25, x + r() * 90 - 45, y + r() * 90 - 45); g.stroke(); }
  return new THREE.CanvasTexture(c);
}

export class LensEffect extends Effect {
  constructor(volume, sunRad) {
    super('LensEffect', `
      uniform sampler2D uOcc; uniform sampler2D uDirt; uniform vec2 uAt; uniform float uAmt; uniform float uAsp; uniform vec3 uRad;
      float disc(vec2 p, vec2 c, float r, float edge) { vec2 d = p - c; float a = atan(d.y, d.x), l = length(d) * (1.0 + 0.035 * cos(a * 7.0)); return (1.0 - smoothstep(r * (1.0 - edge), r, l)) * (0.55 + 0.45 * smoothstep(0.35 * r, r, l)); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        outputColor = inputColor; if (uAmt < 0.002) return;
        float o = texture2D(uOcc, vec2(0.5)).r * uAmt; if (o < 0.002) return;
        vec2 k = vec2(uAsp, 1.0), p = (uv - 0.5) * k, s = (uAt - 0.5) * k, d = p - s; float r = length(d), a = atan(d.y, d.x);
        float glare = 0.55 * exp(-r * 26.0) + 0.07 * exp(-r * 9.0) + 0.010 * exp(-r * 3.0);
        // 7-blade iris: 14 thin arms of uneven length
        float arm = pow(abs(cos(a * 7.0 + 0.35)), 90.0) * (0.55 + 0.45 * cos(a * 3.0 + 1.0)) + 0.35 * pow(abs(cos(a * 7.0 + 0.9)), 220.0);
        float star = arm * (0.40 * exp(-r * 13.0) + 0.050 * exp(-r * 4.0)) * smoothstep(0.004, 0.03, r);
        float streak = exp(-abs(d.y) * 260.0) * exp(-abs(d.x) * 5.5) * 0.09;
        vec3 c = uRad * (glare + star) + dot(uRad, vec3(0.33)) * streak * vec3(1.0, 0.86, 0.70);
        c += uRad * texture2D(uDirt, uv).r * (0.055 * exp(-r * 3.2) + 0.004);
        vec3 g = vec3(0.0); // ghosts sit on the line through the frame centre
        g += disc(p, -s * 0.42, 0.050, 0.10) * vec3(0.50, 0.62, 0.42) * 0.0062;
        g += disc(p, -s * 0.78, 0.115, 0.05) * vec3(0.72, 0.50, 0.34) * 0.0034;
        g += disc(p, -s * 1.22, 0.028, 0.18) * vec3(0.40, 0.58, 0.66) * 0.0075;
        g += disc(p,  s * 0.46, 0.022, 0.25) * vec3(0.80, 0.58, 0.40) * 0.0065;
        g += disc(p, -s * 1.70, 0.200, 0.04) * vec3(0.46, 0.44, 0.58) * 0.0020;
        c += 2.4 * g * dot(uRad, vec3(0.33)) * smoothstep(0.03, 0.22, length(s));
        outputColor.rgb += c * o;
      }`, { uniforms: new Map([['uOcc', new THREE.Uniform(volume.occ.texture)], ['uDirt', new THREE.Uniform(dirt())], ['uAt', new THREE.Uniform(volume.sunUv)], ['uAmt', new THREE.Uniform(0)], ['uAsp', new THREE.Uniform(1)], ['uRad', new THREE.Uniform(sunRad.clone())]]) });
    this.volume = volume;
  }
  update() { this.uniforms.get('uAmt').value = this.volume.sunOn; this.uniforms.get('uAsp').value = this.volume.cam.aspect; }
}
