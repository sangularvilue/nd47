import { smooth } from './performance.mjs';

// Retarget a smile to one actor without modifying the shared take. Positive
// bias favours the actor's left by releasing the right. No synthetic grin is
// introduced at rest, and a one-sided smile stays on its authored side.
export function smileResponse(values, restraint = 0, smileBias = 0) {
  if ((!restraint && !smileBias) || values.autoSeal === 1) return values;
  const posed = { ...values };
  for (const side of ['L', 'R']) {
    const suffix = '_' + side;
    const smile = values['mouthSmile' + suffix] || 0;
    if (smile <= 0) continue;
    const bias = Math.max(0, (side === 'R' ? smileBias : -smileBias) / 100);
    const release = 1 - (1 - restraint * 0.0086) * (1 - bias * 0.72);
    const weight = release * (1 - smooth(0, 1, values.autoSeal || 0));
    // Dampen only the portion of each action supported by a smile.
    // Independent cheek, lid and vowel shapes still have to read.
    function relax(key, share) {
      const id = key + suffix;
      if (values[id] > 0) posed[id] -= weight * Math.min(values[id], share * smile);
    }
    relax('mouthSmile', 1);
    relax('mouthDimple', 0.48);
    relax('mouthUpperUp', 0.49);
    // The cheek blend shapes also move the lower lid. Keep their support
    // through a closing blink without interrupting mouth articulation.
    const open = 1 - smooth(0.3, 0.88, values['eyeBlink' + suffix] || 0);
    relax('cheekRaiser', 0.82 * open);
    relax('cheekSquint', 0.68 * open);
    relax('eyeSquint', 0.34 * open);
  }
  return posed;
}
