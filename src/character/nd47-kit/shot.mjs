// An absolute clock lets the renderer, the contact audit and the film sampler seek in any order.
export function talkPose(R, height, seconds) {
  const start = R.move.start,
    walk = R.move.pal;
  const pose = {
    seconds: 2.92 + seconds - 1.8,
    t: seconds,
    x: 35,
    y: -296.5,
    body: 'st_a',
    talk: false,
    fade: 1,
    from: null,
    tFrom: 0,
  };
  if (seconds < 1.8) return pose;
  if (seconds < 6)
    return {
      ...pose,
      body: 'say_a',
      talk: true,
      t: seconds - 1.8,
      from: 'st_a',
      tFrom: seconds,
      fade: Math.min(1, (seconds - 1.8) / 0.45),
    };
  const elapsed = seconds - 6,
    duration = (start.n - 1) / start.fps;
  const f = Math.min(start.n - 1, elapsed * start.fps),
    k = Math.floor(f);
  const go = start.go[k] + ((start.go[k + 1] ?? start.go[k]) - start.go[k]) * (f - k);
  const t = Math.max(0, elapsed - duration);
  // Angle the walk away from the tripod. Keep the root in ND47 plan coordinates.
  const heading = 0.29,
    distance = height * (go + walk.speed * t);
  pose.x += Math.sin(heading) * distance;
  pose.y -= Math.cos(heading) * distance;
  const r = Math.min(elapsed / 0.65, 1);
  pose.heading = heading * r * r * (3 - 2 * r);
  if (elapsed < duration)
    return {
      ...pose,
      body: 'start',
      t: elapsed,
      from: 'say_a',
      tFrom: 4.2,
      fade: Math.min(1, elapsed / 0.4),
    };
  return { ...pose, body: 'pal', t, from: 'start', tFrom: duration, fade: Math.min(1, t / 0.16) };
}

// Correct translations only after the shared palette has evaluated the pose, before tState uploads.
// Coefficients are tenths of a millimetre in bind axes (X,Y,Z for each shoe).
export function applyPlants({ R, state, bones }, track, time) {
  if (!track || time < 0 || time * track.rate > track.keys.length - 1) return;
  const k = time * track.rate,
    i = Math.floor(k),
    f = k - i;
  const a = track.keys[i],
    b = track.keys[i + 1] || a;
  for (const [j, side] of ['_l', '_r'].entries()) {
    for (const name of ['foot', 'ball']) {
      const bone = R.at(name + side);
      if (bone < 0) throw Error('Missing foot joint ' + name + side);
      for (let c = 0; c < 3; c++) {
        const h = j * 3 + c;
        state[bones + bone * 12 + 3 + c * 4] += (a[h] + f * (b[h] - a[h])) * 1e-4;
      }
    }
  }
}
