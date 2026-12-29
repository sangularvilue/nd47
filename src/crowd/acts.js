// What people do: which clips stand for an act, what is in the right hand, which picture of the card sheet comes closest, what must keep time.
// The clips are made by tools/people/clips.mjs. A clip named twice is seen twice as often. No three.js here.
export const HATS = true;
// Hats (src/people2/hats): about a quarter of the grown-ups in caps, a tenth in knitted ones, some children in caps. r: 0..1; -> 0 bare, 1 cap, 2 knit, or the third kind a figure has (KIND in build.js; about 6 % of everybody). Who has none of a kind has a head it does not fit (tools/hats/fit.js)
const NOCAP = /Female_Adult_0[1478]$|Male_Adult_(01|04|10|18)$|Delivery|Security/, NOKNIT = /Female_Adult_(0[1478]|12)$|Male_Adult_(01|04|06|10|18)$|Delivery|Security|Child/;
export function hatFor(A, r) { if (!HATS || !A.hats) return 0; if (/Male_Adult_17$/.test(A.name)) return 1; /* photographed in a cap: the new one covers it */ const f = A.sex === 'f', c = NOCAP.test(A.name) ? 0 : A.child ? 0.18 : f ? 0.22 : 0.38, k = NOKNIT.test(A.name) ? 0 : f ? 0.20 : 0.13; return r < c ? 1 : r < c + k ? 2 : r < c + k + 0.12 ? A.hats.third || 0 : 0; }
// whose hair does not stand a look from half a metre (seen side by side, front and back): not cast where a visitor comes close, at the Grotto, the tables, the chalk, in the queues
export const FAR_ONLY = /^(Male_Adult_(04|10)|Female_Adult_(04|05|07|09|12))$/;
// of these, the ones too weak even for somebody who walks past: big shells, a fair bun with dark hairs round the knot, a tail of loose strips
export const NOT_WALKING = /^(Male_Adult_04|Female_Adult_0[47])$/;
// for such places: this one if they will do, otherwise another of the pool; four in a row are never the same person twice as long as there are enough
export function closeCast() { const last = []; return (A, pool, i, no = FAR_ONLY) => { if (A.child || /Security/.test(A.name)) return A; const fit = pool.filter((a) => !no.test(a.name)), l = fit.filter((a) => !last.includes(a)), from = l.length ? l : fit; if (from.length && !from.includes(A)) A = from[i % from.length]; last.push(A); if (last.length > 3) last.shift(); return A; }; }
// how far a body is lifted (metres) so that it touches what it is on: in the grass, not on its tips; hands propped behind reach below the hips; short
// legs hang from a high seat, but a hip gives two centimetres first. tools/test_crowd.mjs measures the posed bodies against these
export const GRASS = -0.02, restOn = (clip, seat, s) => (/sit_ground_back$/.test(clip) ? 0.045 * s : seat == null ? 0 : Math.max(0, (seat || SEAT) - SEAT * s - 0.02));
export const ACTS = {
  // ---- on foot; everybody walks at the speed of their party, in the clip of the list that comes nearest to it
  walk: ['walk_neutral_01', 'walk_neutral_02', 'walk_neutral_04', 'walk_plain', 'walk_plain', 'walk_heavy', 'walk_pocketL', 'walk_pocketL', 'walk_pocketR', 'walk_pocketR', 'walk_strap', 'walk_strap', 'walk_fold', 'walk_stroll_01', 'walk_stroll_02', 'walk_cool_01', 'walk_brisk', 'walk_fast_01', 'walk_fast_03', 'walk_slow_02'],
  walkFast: ['walk_brisk', 'walk_fast_01', 'walk_fast_03', 'walk_neutral_03', 'walk_neutral_02'], walkOld: ['walk_old_01', 'walk_old_02', 'walk_behind'], walkPockets: ['walk_pockets'], walkGlad: ['walk_elated', 'walk_proud'],
  walkText: ['walk_text'], walkCall: ['walk_call'], walkWave: ['walk_wave'], walkTalkL: ['walk_talkL'], walkTalkR: ['walk_talkR'], walkHearL: ['walk_hearL'], walkHearR: ['walk_hearR'],
  walkHandL: ['walk_handL'], walkHandR: ['walk_handR'], walkKidL: ['walk_kidL'], walkKidR: ['walk_kidR'], walkCarry: ['walk_carry'], walkBox: ['walk_box'], walkBlanket: ['walk_box'], walkTote: ['walk_carry'], walkSkip: ['walk_skip'],
  // ---- staying
  idle: ['stand_pockets', 'stand_pockets2', 'stand_fold', 'stand_hip', 'stand_behind', 'stand_strap', 'idle_waiting_02', 'idle_touch_face_01'], still: ['stand_behind', 'stand_behind', 'idle_neutral_01', 'stand_pockets2'], wait: ['stand_pockets', 'stand_pockets2', 'stand_fold', 'stand_fold', 'stand_strap', 'stand_hip', 'idle_waiting_01', 'idle_waiting_02', 'idle_scratch_head_01'],
  talk: ['gestic_talk_relaxed_01', 'gestic_talk_neutral_01', 'gestic_talk_neutral_02', 'gestic_talk_excited_01', 'gestic_talk_cool', 'talk_pocket', 'talk_pocket', 'talk_hip', 'talk_hip'], listen: ['listen_fold', 'listen_fold', 'stand_pockets', 'stand_pockets2', 'stand_hip', 'stand_strap', 'stand_behind', 'gestic_listen_relaxed_01', 'gestic_laugh_low'], laugh: ['gestic_laugh_loud', 'gestic_laugh_low'],
  drink: ['drink_rest', 'drink_pocket', 'drink_pocket', 'drink_drinking'], phone: ['cell_phone_textmessage', 'phone_pocket', 'phone_pocket'], call: ['cell_phone_talk_01'], photo: ['take_picture'], wave: ['wave_01'],
  cheer: ['cheer_01', 'cheer_02', 'cheer_03', 'cheer_04', 'cheer_05', 'claphands_01', 'claphands_02'], clap: ['claphands_01', 'claphands_02'], eat: ['eat'], grill: ['grill'], serve: ['grill'], toss: ['toss'], bag: ['bag'], direct: ['direct'],
  // ---- seated: the seat is 0.43 m above the soles
  sit: ['sit_chair_idle_neutral_01', 'sit_chair_idle_relaxed_01', 'sit_chair_idle_neutral_02', 'sit_chair_idle_look_around', 'sit_chair_idle_waiting_01', 'sit_lean', 'sit_lean'], sitTalk: ['sit_talk'], sitDrink: ['sit_drink', 'sit_lean_drink'], sitEat: ['sit_eat'], sitText: ['sit_text'], sitClap: ['sit_clap'],
  ground: ['sit_ground', 'sit_ground_back'], // on a blanket
};
export const NAMES = Object.keys(ACTS), SEAT = 0.43, isWalk = (a) => /^walk/.test(a), isSit = (a) => /^sit/.test(a);
// right hand: 3 phone, 4 cup (tools/people/build.mjs), 10 cooler by its handle, 11 box before the chest, 12 tongs (held.js); left hand: 13 a plate
export const PROP = { phone: 3, call: 3, photo: 3, walkText: 3, walkCall: 3, sitText: 3, drink: 4, sitDrink: 4, walkCarry: 10, walkBox: 11, walkBlanket: 14, walkTote: 15, grill: 12, serve: 12, eat: 13, sitEat: 13 };
// pictures of the card sheet: 0 standing, 1 talking, 2 a hand up, 3 seated, 4 arms up, 5 clapping, 6 on the ground, 7 arms folded (by clip: poseFor), 8 and 9 eating from a plate on their feet and in a chair, 10 walking; 11 and 12, for a few bodies only, walking with something in the right hand (masses.js)
export const POSE = { ...Object.fromEntries(NAMES.map((n) => [n, isWalk(n) ? 10 : isSit(n) ? 3 : 0]).filter((e) => e[1])), talk: 1, laugh: 1, grill: 1, serve: 1, bag: 1, ground: 6, eat: 8, sitEat: 9, drink: 2, phone: 2, call: 2, photo: 2, wave: 4, toss: 2, direct: 4, cheer: 4, clap: 5 };
export const poseFor = (act, clip) => (/fold/.test(clip) && !isWalk(act) ? 7 : POSE[act] ?? 0);
export const SYNC = new Set(['toss', 'bag']); // played at the captured pace from a given moment, because a ball flies in between
// the clip of an act for this body: any, or for a walk one whose own speed is close to the speed asked for. u: 0..1
// strap: whether there is one to hold on to
export function clipFor(clips, act, speed, scale, u, strap = false) {
  let l = (ACTS[act] || ACTS.idle).filter((c) => clips[c] && (strap || !/_strap/.test(c))); if (!l.length) l = (isWalk(act) ? ACTS.walk : isSit(act) ? ACTS.sit : ACTS.idle).filter((c) => clips[c]); if (!l.length) l = ['idle_neutral_01', 'idle_look_around_01', 'gestic_listen_relaxed_01'].filter((c) => clips[c]); // children
  if (speed) { const off = (c) => Math.abs(Math.log(speed / (clips[c].speed * scale))), best = Math.min(...l.map(off)); l = l.filter((c) => off(c) < Math.max(0.16, best + 0.03)); }
  return l[Math.min(l.length - 1, (u * l.length) | 0)];
}
