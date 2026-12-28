// Regenerate the directed reading from the measured licensed take.
// Run with node tools/character/direct-reading.mjs.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { checkPerformance, sample, smooth } from '../../src/character/performance.mjs';
import { readPack } from '../../src/character/recipe.mjs';

const evidence = new URL('../../docs/character/evidence/', import.meta.url);
const face = new URL('../../assets/character/face0.bin.gz', import.meta.url);
const { keys } = readPack(Uint8Array.from(gunzipSync(readFileSync(face))).buffer);
const measured = checkPerformance(JSON.parse(readFileSync(new URL('measured.json', evidence))), keys);
const reading = structuredClone(measured);

// World-space fixation relative to the film camera's established eyeline.
// Short transitions are saccades; the longer spans hold the thought.
const gaze = [
  [0, 0.141, 0.011],
  [0.75, 0.141, 0.011], [0.83, 0.179, 0.001],
  [1.50, 0.177, 0.001], [1.57, 0.142, 0.013],
  [2.17, 0.143, 0.010], [2.26, -0.012, -0.126],
  [2.63, -0.017, -0.130], [2.79, 0.108, -0.027],
  [2.92, 0.140, 0.005],
  [3.75, 0.139, 0.006], [3.83, 0.171, -0.009],
  // Notice the season on the /m/, then hold through the vowel.
  [4.54, 0.172, -0.009], [4.64, 0.111, 0.006],
  [4.99, 0.110, 0.006], [5.11, 0.047, -0.074],
  // Think through the pause. Find the listener after "Queen" begins.
  [5.34, 0.045, -0.077], [5.43, 0.128, -0.024],
  [5.51, 0.137, -0.012], [5.59, 0.154, 0.008],
  [6.22, 0.155, 0.007], [6.31, 0.192, 0.022],
  [6.64, 0.191, 0.022], [6.72, 0.165, -0.016],
  [7.65, 0.165, -0.016], [7.74, 0.130, 0.009],
  [8.71, 0.130, 0.009], [8.79, 0.159, 0.000],
  [9.33, 0.158, 0.000], [9.51, 0.079, -0.079],
  [9.71, 0.078, -0.079], [9.85, 0.135, -0.006],
  [10.83, 0.136, -0.004], [10.91, 0.097, -0.026],
  [11.40, 0.098, -0.026], [11.53, 0.141, 0.011],
  [12.43, 0.141, 0.011], [12.54, 0.198, 0.028],
  [13.19, 0.196, 0.027], [13.29, 0.155, -0.005],
  [14.28, 0.154, -0.005], [14.39, 0.112, -0.037],
  [15.01, 0.111, -0.037], [15.14, 0.146, 0.006],
  [16.23, 0.145, 0.007], [16.41, 0.141, 0.011],
  [measured.duration, 0.141, 0.011],
];

// Time, left inner lift, right inner lift, left outer lift, right outer
// lift, left knit, right knit. Speech gives the brows only a soft residual.
const brow = [
  [0, 0.016, 0.009, 0.024, 0.012, 0.014, 0.017],
  [0.53, 0.038, 0.015, 0.062, 0.024, 0.009, 0.015],
  [1.53, 0.014, 0.009, 0.021, 0.014, 0.027, 0.031],
  [2.20, 0.006, 0.010, 0.009, 0.016, 0.034, 0.043],
  [2.88, 0.027, 0.015, 0.049, 0.021, 0.011, 0.021],
  [3.43, 0.081, 0.034, 0.125, 0.047, 0.010, 0.022],
  [3.91, 0.014, 0.019, 0.026, 0.021, 0.038, 0.028],
  [4.38, 0.011, 0.010, 0.017, 0.013, 0.036, 0.025],
  [4.63, 0.035, 0.015, 0.055, 0.023, 0.017, 0.023],
  [4.82, 0.055, 0.025, 0.084, 0.036, 0.012, 0.021],
  [4.98, 0.024, 0.023, 0.039, 0.032, 0.020, 0.024],
  [5.18, 0.011, 0.015, 0.019, 0.024, 0.042, 0.033],
  [5.39, 0.011, 0.016, 0.015, 0.028, 0.044, 0.029],
  [5.59, 0.036, 0.056, 0.042, 0.093, 0.020, 0.012],
  [5.76, 0.032, 0.042, 0.044, 0.063, 0.020, 0.013],
  [6.22, 0.016, 0.015, 0.024, 0.020, 0.026, 0.022],
  [7.13, 0.027, 0.036, 0.053, 0.074, 0.022, 0.012],
  [8.14, 0.039, 0.028, 0.065, 0.039, 0.026, 0.018],
  [8.88, 0.018, 0.019, 0.018, 0.015, 0.064, 0.035],
  [9.23, 0.023, 0.018, 0.013, 0.014, 0.081, 0.065],
  [9.72, 0.018, 0.019, 0.017, 0.019, 0.048, 0.034],
  [10.27, 0.043, 0.020, 0.059, 0.031, 0.027, 0.029],
  [10.72, 0.016, 0.025, 0.026, 0.034, 0.036, 0.023],
  [11.35, 0.019, 0.029, 0.030, 0.039, 0.016, 0.021],
  [12.12, 0.015, 0.013, 0.027, 0.018, 0.022, 0.016],
  [12.70, 0.042, 0.043, 0.064, 0.076, 0.019, 0.013],
  [13.12, 0.046, 0.028, 0.079, 0.042, 0.016, 0.012],
  [13.60, 0.019, 0.015, 0.031, 0.024, 0.015, 0.019],
  [14.45, 0.025, 0.022, 0.037, 0.029, 0.026, 0.025],
  [15.70, 0.031, 0.016, 0.041, 0.022, 0.024, 0.026],
  [16.39, 0.016, 0.009, 0.024, 0.012, 0.014, 0.017],
  [measured.duration, 0.016, 0.009, 0.024, 0.012, 0.014, 0.017],
];

// Offset the head by a few degrees at most. The eyes lead the pose change.
// Time, yaw, pitch, roll.
const head = [
  [0, 0, 0, 0],
  [2.10, 0, 0, 0],
  [2.49, 0.018, -0.024, 0.013],
  [3.20, -0.018, 0.012, 0.009],
  [4.38, 0, 0.011, 0.012],
  [4.91, -0.012, -0.024, 0.020],
  [5.29, 0.026, -0.015, 0.014],
  [5.58, 0.021, 0.030, -0.018],
  [6.07, -0.013, 0.011, -0.007],
  [6.83, -0.011, 0.006, 0],
  [7.92, 0.020, 0.001, 0.010],
  [9.12, -0.006, -0.026, -0.008],
  [10.01, -0.015, 0.009, 0.003],
  [11.06, 0, 0.017, 0.011],
  [12.05, 0.012, -0.006, 0],
  [13.17, 0.019, 0.012, -0.008],
  [14.52, 0.011, -0.008, -0.004],
  [15.32, -0.015, 0.002, 0.007],
  [16.40, 0, 0, 0],
  [measured.duration, 0, 0, 0],
];

function at(cues, time) {
  const next = cues.findIndex(([t]) => t >= time);
  if (next <= 0) return cues[next === 0 ? 0 : cues.length - 1].slice(1);
  const [start, ...a] = cues[next - 1];
  const [end, ...b] = cues[next];
  const weight = smooth(start, end, time);
  return a.map((value, i) => value + weight * (b[i] - value));
}

const browChannels = ['browInnerUp_L', 'browInnerUp_R', 'browOuterUp_L', 'browOuterUp_R', 'browDown_L', 'browDown_R'];
const posed = [
  'neckYaw', 'neckPitch', 'neckRoll', 'gazeX', 'gazeY', ...browChannels,
  'eyeBlink_L', 'eyeBlink_R', 'eyeWide_L', 'eyeWide_R', 'eyeSquint_L', 'eyeSquint_R',
];
for (const channel of posed) reading.tracks[channel] = [];

// Include every 24 fps source frame and intermediate half-frames for the
// blinks. Explicit tracks override the procedural controls only up here.
const times = Array.from({ length: Math.ceil(measured.duration * 48) }, (_, frame) => frame / 48);
const round = (n) => +n.toFixed(6);
for (const time of [...times, measured.duration]) {
  const source = sample(measured, time);
  const [yaw, pitch, roll] = at(head, time);
  const [aimX, aimY] = at(gaze, time);
  const pose = {
    neckYaw: source.neckYaw + yaw,
    neckPitch: source.neckPitch + pitch,
    neckRoll: source.neckRoll + roll,
  };
  pose.gazeX = aimX - pose.neckYaw - source.torsoYaw;
  pose.gazeY = aimY + pose.neckPitch;

  const lifts = at(brow, time);
  for (const [i, channel] of browChannels.entries()) {
    pose[channel] = lifts[i] + 0.19 * source[channel];
  }
  const recognition = smooth(4.62, 4.78, time) * smooth(5.01, 4.91, time);
  const consideration =
    0.064 * smooth(5.19, 5.39, time) * smooth(5.67, 5.47, time) +
    0.034 * smooth(8.76, 9.12, time) * smooth(9.42, 9.22, time);
  const baselineLook = smooth(-0.038, -0.19, source.gazeY);
  const directedLook = smooth(-0.038, -0.19, pose.gazeY);
  for (const side of ['L', 'R']) {
    const blink = source['eyeBlink_' + side];
    // Protect the core of the original blinks, including the offset lids.
    const open = smooth(0.85, 0.20, blink);
    const left = side === 'L';
    const tuck = consideration * (left ? 1 : 0.68);
    const release = recognition * (left ? 0.036 : 0.022);
    pose['eyeBlink_' + side] = Math.min(1, Math.max(0,
      blink + open * (0.18 * (directedLook - baselineLook) + tuck - release),
    ));
    pose['eyeWide_' + side] = 0.36 * source['eyeWide_' + side] + open * release;
    pose['eyeSquint_' + side] = 0.76 * source['eyeSquint_' + side] + open * (0.44 * tuck - 1.25 * release);
  }

  for (const channel of posed) reading.tracks[channel].push([time, round(pose[channel])]);
}

checkPerformance(reading, keys);
for (const time of times) {
  const before = sample(measured, time);
  const after = sample(reading, time);
  for (const channel of Object.keys(before).filter((name) => !posed.includes(name))) {
    assert.equal(after[channel], before[channel], channel + ' at ' + time);
  }
  for (const side of ['L', 'R']) {
    const channel = 'eyeBlink_' + side;
    if (before[channel] >= 0.85) assert.ok(Math.abs(after[channel] - before[channel]) < 0.000001);
  }
}
const output = new URL('../../assets/character/audition-track.json', import.meta.url);
writeFileSync(output, JSON.stringify(reading) + '\n');
