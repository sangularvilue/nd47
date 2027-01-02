// Keep the authored frame numbers in the asset. Runtime delivery uses seconds.
export function listenerTake(take, cue) {
  if (cue.version !== 1 || cue.source !== 'flow' || cue.fps !== 24 || !take.tracks.gazeX)
    throw Error('Expected a 24 fps Flow gaze layer');
  if (take.delivery.eyeAdjustments) throw Error('An adjustment layer already exists');
  const eyeAdjustments = cue.eyeAdjustments.map(([frame, ...values]) => [frame / cue.fps, ...values]);
  return { ...take, delivery: { ...take.delivery, eyeAdjustments } };
}
