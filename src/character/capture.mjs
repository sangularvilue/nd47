// Numeric facial capture CSV. Convert once to portable human.v1 tracks.
// One row per sample. No filesystem, renderer or network dependencies.
import { checkPerformance, extraControls } from './performance.mjs';

const normalize = (key) => key.toLowerCase().replace(/[ _-]/g, '');
const split = (line) =>
  line.split(',').map((value) => {
    const s = value.trim();
    if (s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1).trim();
    if (s.includes('"')) throw Error('Expected numeric CSV columns');
    return s;
  });

function parseTime(value, format, fps) {
  if (format === 'seconds') return value ? Number(value) : NaN;
  // Non-drop timecode. With fractional frames, retain the sub-frame offset.
  const parts = /^(\d{1,2}):(\d{2}):(\d{2}):(\d{1,2}(?:\.\d+)?)$/.exec(value);
  if (!parts) return NaN;
  const [h, m, s, f] = parts.slice(1).map(Number);
  if (h >= 24 || m >= 60 || s >= 60 || f >= fps) return NaN;
  return h * 3600 + m * 60 + s + f / fps;
}

export function importCapture(csv, keys, fps = 60) {
  if (!Number.isInteger(fps) || fps < 1 || fps > 99) throw Error('Choose a whole capture frame rate');
  const lines = csv.trim().split(/\r?\n/);
  if (lines.length < 3) throw Error('Capture needs a header and at least two samples');
  const names = split(lines.shift());
  const columns = names.map(normalize);
  if (columns.includes('') || new Set(columns).size !== columns.length)
    throw Error('Missing or repeated column name');
  const timing = columns.indexOf('seconds') >= 0 ? columns.indexOf('seconds') : columns.indexOf('timecode');
  if (timing < 0) throw Error('Expected Seconds or Timecode in the CSV header');
  const used = new Set([timing]);
  const assignments = new Map();
  const channels = [...keys.filter((k) => !k.startsWith('id')), ...extraControls];
  for (const key of channels) {
    const name = normalize(key);
    const expanded = normalize(key.replace(/_L$/, 'Left').replace(/_R$/, 'Right'));
    const aliases = [name, expanded];
    if (/^(browInnerUp|cheekPuff)_/.test(key)) aliases.push(normalize(key.slice(0, -2)));
    const i = aliases.map((a) => columns.indexOf(a)).find((index) => index !== -1);
    if (i === undefined) continue;
    used.add(i);
    assignments.set(key, [i]);
  }
  // Use the angular controls when available. Only estimate from a complete
  // pair of normalized eye movements, respecting performer left and right.
  for (const [key, suffixes] of [
    ['gazeX', ['outleft', 'inleft', 'inright', 'outright']],
    ['gazeY', ['upleft', 'downleft', 'upright', 'downright']],
  ]) {
    if (assignments.has(key)) continue;
    const indices = suffixes.map((s) => columns.indexOf('eyelook' + s));
    if (indices.includes(-1)) continue;
    for (const i of indices) used.add(i);
    assignments.set(key, indices);
  }
  if (!assignments.size) throw Error('No supported face or head channels found');
  const tracks = Object.fromEntries([...assignments.keys()].map((k) => [k, []]));
  let start;
  let last = -1;
  const steps = [];
  for (const [row, line] of lines.entries()) {
    const fields = split(line);
    if (fields.length !== names.length) throw Error('Column count changed on row ' + (row + 2));
    const time = parseTime(fields[timing], columns[timing], fps);
    start ??= time;
    const t = time - start;
    if (!Number.isFinite(t) || t <= last || start < 0)
      throw Error('Invalid or unordered time on row ' + (row + 2));
    if (last >= 0) steps.push(t - last);
    last = t;
    for (const [key, indices] of assignments) {
      const values = indices.map((i) => (fields[i] ? Number(fields[i]) : NaN));
      if (values.some((v) => !Number.isFinite(v) || (indices.length === 4 && (v < 0 || v > 1))))
        throw Error('Invalid ' + key + ' on row ' + (row + 2));
      const [a, b, c, d] = values;
      const value = indices.length === 1 ? a : 0.225 * (a - b + c - d);
      tracks[key].push([t, value]);
    }
  }
  // Hold the last sample for one typical interval, including on irregular streams.
  steps.sort((a, b) => a - b);
  const duration = last + steps[Math.floor(steps.length / 2)];
  const clip = checkPerformance({ version: 1, rig: 'human.v1', duration, phones: [], tracks }, keys);
  return {
    clip,
    ignored: names.filter((_, i) => !used.has(i)),
    samples: lines.length,
    start,
  };
}
