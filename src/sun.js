// Where the sun stands. One place for the campus, the test pages and every offline bake (tools/light, tools/sky, tools/basilica).
// Saturday, October 24, 3:15 pm EDT at Notre Dame (41.70 N, 86.24 W): 31.4 degrees up, true bearing 210.8 (south-south-west).
// Baked for this sun: assets/gi (outdoor light), assets/tex/clouds.webp, assets/basilica light. Move it and run those three again.
export const SUN_AT = { alt: 31.4, az: 210.8 };
{ const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('sun')?.split(',').map(Number); if (q?.length === 2 && q.every(Number.isFinite)) [SUN_AT.alt, SUN_AT.az] = q; } // ?sun=17,235 to try another hour (the bakes stay)
// unit vector toward the sun in world axes (x east, y up, z south)
export function sunVector({ alt, az } = SUN_AT) { const e = alt * Math.PI / 180, a = az * Math.PI / 180; return [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)]; }
// strength and colour after the air it crosses (Kasten and Young air mass): lower means weaker and warmer
export function sunLight({ alt } = SUN_AT) { const m = 1 / (Math.sin(alt * Math.PI / 180) + 0.50572 * (alt + 6.07995) ** -1.6364); return { strength: 6 * Math.exp(0.09 * (3.4 - m)), color: [1, Math.exp(-0.0788 * m), Math.exp(-0.219 * m)] }; }
