import { dentalReach } from './tongue.mjs';
import { warningLayer } from './warning.mjs';
import { inflectionLayer } from './inflection.mjs';
import { dictionLayer } from './diction.mjs';
import { attentionLayer } from './attention.mjs';
import { warmthLayer } from './warmth.mjs';

// Only for the two bundled, time-aligned performances. Store the result as
// ordinary human.v1 curves so playback needs neither this panel nor a mixer.
export const accents = [
  ['Befell', 80, 68, 99],
  ['May', 110, 100, 129],
  ['Guinevere', 135, 123, 150],
  ['Knights', 168, 155, 186],
  ['Warning', 217, 201, 236],
];

export function storyMixer(quiet, story) {
  const ranges = accents.map(() => []);
  const tracks = structuredClone(story.tracks);
  for (const [key, curve] of Object.entries(story.tracks)) {
    if (!/^(brow|eyeWide|eyeSquint|cheek)/.test(key)) continue;
    const source = quiet.tracks[key];
    if (!source || source.length !== curve.length) throw Error('Mismatched story control ' + key);
    tracks[key] = curve.map(([t, v], i) => {
      if (source[i][0] !== t) throw Error('Mismatched story time for ' + key);
      const result = [t, v];
      const original = source[i][1];
      if (original === v) return result;
      // The cheek release on May overlaps the next brow anticipation.
      const frame = t * 24;
      const group = accents.findIndex(([, , start, end], j) =>
        start <= frame && frame < end && !(j === 1 && key.startsWith('brow')));
      if (group < 0) throw Error('Unassigned story key ' + key + ' at ' + frame);
      ranges[group].push({ result, original, v });
      return result;
    });
  }
  let warmth = 0;
  let apply = tracks.incisorContact ? warmthLayer(tracks) : null;
  // Inflection begins after Look back ends. Both overlap word controls.
  let inflection = 0;
  let emphasize = tracks.incisorContact ? inflectionLayer(tracks) : null;
  let attention = 0;
  let direct = tracks.incisorContact ? attentionLayer(tracks) : null;
  // Diction edits the same upper lip as Smile. Rebase it after any smile edit.
  let diction = 0;
  let articulate = tracks.incisorContact ? dictionLayer(tracks) : null;
  // Both gestures append to the sparse jaw curve. Always add the closing
  // phrase last, including when another slider rebuilds the earlier keys.
  let warning = 0, response = 0, settle = 0, recovery = 0;
  let caution = tracks.incisorContact ? warningLayer(tracks) : null;
  function refreshWarning() {
    caution = warningLayer(tracks);
    caution(warning, response, settle, recovery);
  }
  function refreshDiction() {
    articulate = dictionLayer(tracks);
    articulate(diction);
    refreshWarning();
  }
  return {
    tracks,
    setTongue: caution && !story.tracks.tongueReach && (percent => {
      if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw RangeError('Invalid tongue reach');
      if (percent) tracks.tongueReach = dentalReach(story, percent / 100);
      else delete tracks.tongueReach;
    }),
    setWarning: caution && (percent => {
      caution(percent, response, settle, recovery);
      warning = percent;
    }),
    setResponse: caution && (percent => {
      caution(warning, percent, settle, recovery);
      response = percent;
    }),
    setLidFollow: caution && (percent => {
      caution(warning, response, percent, recovery);
      settle = percent;
    }),
    setRecovery: caution && (percent => {
      caution(warning, response, settle, percent);
      recovery = percent;
    }),
    setInflection: emphasize && (percent => {
      emphasize(percent);
      inflection = percent;
    }),
    setDiction: articulate && (percent => {
      if (!Number.isFinite(percent) || percent < 0 || percent > 150) throw RangeError('Invalid diction');
      caution(0);
      articulate(percent);
      diction = percent;
      refreshWarning();
    }),
    setAttention: direct && (percent => {
      direct(percent);
      attention = percent;
    }),
    setWarmth: apply && (percent => {
      if (!Number.isFinite(percent) || percent < 0 || percent > 150) throw RangeError('Invalid warmth');
      warmth = percent;
      caution(0);
      // Restore the independent stretch and jaw channels before rebasing.
      articulate(0);
      apply(warmth);
      refreshDiction();
    }),
    set(index, percent) {
      if (!ranges[index] || !Number.isFinite(percent) || percent < 0 || percent > 150)
        throw RangeError('Invalid story accent');
      // Unbake the layers before changing an overlapping word accent.
      caution?.(0);
      emphasize?.(0);
      articulate?.(0);
      direct?.(0);
      apply?.(0);
      for (const { result, original, v } of ranges[index]) {
        result[1] = percent === 100 ? v :
          Math.max(0, Math.min(1, original + (v - original) * percent / 100));
      }
      if (apply) {
        apply = warmthLayer(tracks);
        direct = attentionLayer(tracks);
        apply(warmth);
        direct(attention);
        emphasize = inflectionLayer(tracks);
        emphasize(inflection);
        refreshDiction();
      }
    },
  };
}
