// The film: one operator, one afternoon, eight takes. Heights are above the terrain datum (the ground lies between -4 and +2 m).
// Each building is flown past once: lake, up the main quad, Basilica and Dome, library, then south to the stadium. check.mjs measures clearances.
export const LENS = {
  fov: 45.8, // 24 mm equivalent on 16:9
  // a lively consumer profile: blue sky, clean contrast, strong but believable colour; a small lens hardly glows or flares
  exposure: 1.04, contrast: 1.52, saturation: 1.34, warm: 0.03, haze: 1.5, bloom: 0.22, flare: 0.12,
};
const DOME = [18, -8, 44], SPIRE = [-45, -72, 44], BOWL = [436, -508, 6];
export const SHOTS = {
  lake: { sec: 8, seed: 11, trees: [40, 170], keys: [
    { t: 0, at: [-478, -98, 1.5], look: [-60, -20, 14] }, { t: 4, at: [-441, -88, 3], look: [-50, -18, 16] }, { t: 8, at: [-403, -78, 9], look: [-40, -15, 20] }] },
  approach: { sec: 8, seed: 41, trees: [46, 170], keys: [
    { t: 0, at: [28.5, -273, 11], look: [20, -20, 25] }, { t: 4, at: [29, -253, 14], look: [20, -20, 26] }, { t: 8, at: [29, -231, 19], look: [20, -20, 28] }] },
  spire: { sec: 9, seed: 23, trees: [40, 170], cascades: [90, 320], keys: [
    { t: 0, at: [-196, -128, 40], look: [-52, -66, 42] }, { t: 4.5, at: [-150, -128, 45], look: [-34, -52, 43] }, { t: 9, at: [-104, -124, 49], look: [-6, -28, 43] }] },
  dome: { sec: 10, seed: 37, trees: [40, 170], cascades: [90, 320], keys: [
    { t: 0, at: [14, -104, 50], look: DOME }, { t: 3.3, at: [42, -101, 53], look: DOME }, { t: 6.6, at: [68, -89, 56], look: DOME }, { t: 10, at: [91, -69, 59], look: DOME }] },
  mural: { sec: 8, seed: 53, trees: [46, 170], keys: [
    { t: 0, at: [427, -256, 6.5], look: [424.5, -88, 20] }, { t: 4, at: [426, -226, 7.5], look: [424, -88, 22] }, { t: 8, at: [424.5, -194, 13], look: [423.5, -88, 27] }] },
  crowd: { sec: 8, traffic: true, seed: 67, trees: [46, 170], keys: [
    { t: 0, at: [424, -196, 10], look: [433, -380, 13] }, { t: 4, at: [426, -229, 9.5], look: [434, -380, 14] }, { t: 8, at: [428, -262, 11], look: [435, -380, 16] }] },
  lots: { sec: 8, traffic: true, seed: 79, trees: [46, 170], keys: [
    { t: 0, at: [578, -826, 8.5], look: [470, -668, 16] }, { t: 4, at: [556, -797, 8.5], look: [458, -660, 18] }, { t: 8, at: [531, -765, 12], look: [446, -655, 20] }] },
  bowl: { sec: 14, world: 48 /* a cheer runs round the stands at 54 s */, traffic: true, seed: 97, trees: [40, 170], cascades: [160, 420], keys: [
    { t: 0, at: [454, -790, 33], look: [438, -640, 34] }, { t: 3.5, at: [451, -775, 45], look: [437, -600, 28] },
    { t: 8.5, at: [446, -748, 69], look: [436, -520, 8] }, { t: 14, at: [441, -722, 94], look: [435, -490, 4] }] },
};
export const SECONDS = Object.values(SHOTS).reduce((s, q) => s + q.sec, 0);
