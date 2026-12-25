// Who walks with whom. party(rnd) -> { speed, who: [{ act, side, back, child, sex }] }: side is metres to the right of the leftmost person, back
// metres behind the first. All go at one speed, each in their own step; hands are held where the clips hold them. No three.js here.
const HANDS = 0.66; // between two people hand in hand: clips.mjs puts the joined hands 0.33 m from either
export function party(rnd, { home = false } = {}) {
  const u = rnd(), any = (l) => l[(rnd() * l.length) | 0], j = (k) => (rnd() - 0.5) * k, sex = () => (rnd() < 0.5 ? 'm' : 'f');
  const solo = () => { const v = rnd(); return v < 0.56 ? 'walk' : v < 0.67 ? 'walkPockets' : v < 0.79 ? 'walkText' : v < 0.83 ? 'walkCall' : v < 0.89 ? 'walkFast' : v < 0.91 ? 'walkGlad' : v < 0.94 ? 'walkCarry' : v < 0.97 ? 'walkTote' : v < 0.985 ? 'walkBlanket' : 'walkBox'; };
  const pace = (a, b) => a + (b - a) * rnd(), at = (act, side = 0, back = 0, o = {}) => ({ act, side, back, ...o });
  if (u < 0.20) { const act = home && rnd() < 0.3 ? 'walkCarry' : solo(); return { speed: act === 'walkFast' ? pace(1.4, 1.65) : /Text|Carry|Box|Tote|Blanket/.test(act) ? pace(0.95, 1.15) : pace(1.12, 1.45), who: [at(act)] }; }
  if (u < 0.25) return { speed: pace(0.82, 0.95), who: rnd() < 0.5 ? [at('walkOld')] : [at('walkOld', 0, 0, { sex: 'm' }), at(rnd() < 0.5 ? 'walkHearL' : 'walkOld', 0.62 + j(0.08), j(0.3), { sex: 'f' })] };
  if (u < 0.34) { const s = rnd() < 0.5; return { speed: pace(0.95, 1.15), who: [at('walkHandR', 0, 0, { sex: s ? 'm' : 'f' }), at('walkHandL', HANDS, 0, { sex: s ? 'f' : 'm' })] }; }
  if (u < 0.50) { const s = rnd() < 0.5; return { speed: pace(1.0, 1.25), who: [at(s ? 'walkTalkR' : 'walkHearR'), at(s ? 'walkHearL' : 'walkTalkL', 0.66 + rnd() * 0.16, j(0.35))] }; }
  if (u < 0.58) return { speed: pace(1.1, 1.3), who: [at(solo()), at(solo(), 0.7 + rnd() * 0.25, j(0.7))] };
  if (u < 0.76) { // families: one child by the hand, perhaps another running along, a second grown-up
    const kid = { child: true }, left = rnd() < 0.5, who = left ? [at('walkKidR', 0, 0, kid), at('walkKidL', HANDS, 0)] : [at('walkKidR'), at('walkKidL', HANDS, 0, kid)];
    if (rnd() < 0.7) who.push(at(any(['walk', 'walkHearL', 'walkTote', 'walkBlanket', 'walkPockets']), HANDS + 0.72 + rnd() * 0.2, j(0.5)));
    if (rnd() < 0.4) who.push(at(rnd() < 0.5 ? 'walkSkip' : 'walk', 0.3 + rnd(), rnd() < 0.6 ? -1.3 - rnd() * 0.8 : 1.2 + rnd(), kid));
    return { speed: pace(0.85, 1.02), who };
  }
  // friends: two or three abreast, the next ones a step or two behind; somebody talks, the neighbour listens
  const n = u < 0.86 ? 3 : u < 0.94 ? 4 : 5 + ((rnd() * 3) | 0), who = [], glad = rnd() < 0.25, gap = 1.3 + rnd() * 0.4;
  for (let i = 0, row = 0; i < n; row++) {
    const m = Math.min(n - i, n === 4 ? 2 : rnd() < 0.55 ? 3 : 2), x0 = j(0.5) + (row ? 0.15 : 0);
    for (let k = 0; k < m; k++, i++) {
      const talk = m > 1 && k === row % 2, act = talk ? (k ? 'walkTalkL' : 'walkTalkR') : rnd() < 0.4 && m > 1 ? (k ? 'walkHearL' : 'walkHearR') : glad ? any(['walkGlad', 'walkWave', 'walk']) : solo();
      who.push(at(act, x0 + k * 0.76 + rnd() * 0.08, row * gap + j(0.4), { sex: rnd() < 0.8 ? undefined : sex() }));
    }
  }
  const lo = Math.min(...who.map((w) => w.side)); for (const w of who) w.side -= lo; return { speed: pace(0.98, 1.22), who };
}
