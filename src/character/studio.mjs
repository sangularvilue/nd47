import { withContour } from './contour.mjs';
import { fields, schema, labels, cast, styles, validate, stageOf, changeStage } from './recipe.mjs';
import { voiceURL, character, narration, recital, filmTake, pack } from './nd47.mjs';
import { importCapture } from './capture.mjs';
import { checkPerformance, eyeOffset } from './performance.mjs';
import { bakeCrowd } from './crowd.mjs';
import { accents, storyMixer } from './story.mjs';
import { createStage } from './stage.mjs';
const $ = (id) => document.getElementById(id),
  stage = createStage($('stage')),
  s = stage.state;
const audio = new Audio(voiceURL);
audio.loop = true;
audio.muted = true;
const query = new URLSearchParams(location.search);
const testing = query.has('test');
const flow = query.get('take') === 'flow';
const story = flow || query.get('take') === 'story';
if (flow) s.level = 'film';
const quiet = story || query.get('take') === 'quiet';
const ages = query.get('take') === 'ages' || (quiet && query.get('cast') === 'ages');
s.filmAngle = quiet;
const mature = quiet || query.get('take') === 'mature';
const audition = ages || mature || query.get('take') === 'audition';
const choices = audition
  ? (await (await fetch(ages ? './assets/character/ages.json' : './assets/character/audition.json')).json()).map(validate)
  : cast;
// Keep the matched portrait study separate from the published cast recipes.
if (flow && !ages && query.get('variant') === 'soren-late') {
  const late = validate(await (await fetch('./assets/character/soren-late.json')).json());
  const slot = choices.findIndex(actor => actor.identity === late.identity);
  if (slot < 0) throw Error('Missing Soren in the audition cast');
  choices[slot] = late;
}
if (audition && query.get('contour') === '1')
  for (const actor of choices) Object.assign(actor, withContour(actor));
if (mature && !ages) for (const actor of choices) actor.maturity = 1;
// Match the sustained reading rendered before the optional orbital response.
if (flow && query.get('eyeSmile') === '0') for (const actor of choices) actor.eyeSmile = 0;
const queryOffsets = ['crownBreak', 'frontLayers', 'lidWeight', 'lashFan', 'dentalShade', 'crownRound', 'recession', 'speechTension', 'lipFullness', 'restraint', 'smileBias', 'cornerSupport', 'weathering'];
for (const key of queryOffsets) {
  const [min, max] = schema[key];
  const value = Number(query.get(key));
  if (audition && query.has(key) && Number.isInteger(value) && value >= min && value <= max)
    for (const actor of choices) {
      if (key === 'weathering' && stageOf(actor).youth) continue;
      actor[key] = value;
    }
}
const initial = choices.find((item) => item.name === query.get('actor')) || choices[0];
let reference = null,
  referenceRequest = 0;
let r = { ...initial },
  base = r,
  tab = ages || mature ? (initial.growth === 'Adult' ? 'Skin' : 'Build') : audition ? 'Face' : 'Build',
  clip = null,
  reading = true,
  history = [],
  playing = false,
  last = 0,
  cursor = 0,
  toast,
  revision = 0;
const name = (k) =>
  labels[k] || k.replace(/[A-Z]/g, (x) => ' ' + x.toLowerCase()).replace(/^./, (x) => x.toUpperCase());
function notify(text) {
  $('status').textContent = text;
  clearTimeout(toast);
  toast = setTimeout(() => ($('status').textContent = ''), 4200);
}
function button(text, fn) {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = fn;
  return b;
}
function snapshot() {
  history.push({ r, base });
  if (history.length > 80) history.shift();
  $('undo').disabled = false;
}
function controls() {
  $('name').value = r.name;
  $('undo').disabled = !history.length;
  for (const b of $('cast').children) b.classList.toggle('active', b.textContent === base.name);
  for (const b of $('tabs').children) b.classList.toggle('active', b.textContent === tab);
  $('controls').replaceChildren();
  for (const [k, field] of Object.entries(fields[tab])) {
    const stage = stageOf(r);
    if (stage.youth && ['beard', 'bust', 'bustShape', 'gray', 'age', 'maturity', 'weathering'].includes(k)) continue;
    const spec = k === 'height' || k === 'weight' ? stage[k] : field;
    const label = document.createElement('label'),
      row = document.createElement('div'),
      value = document.createElement('span');
    row.className = 'row';
    row.textContent = name(k);
    if (k === 'frontLayers') row.textContent += ' (>20 cm)';
    if (k === 'crownBreak') row.textContent += ' (long waves)';
    row.append(value);
    const list = Array.isArray(spec) && typeof spec[0] === 'string',
      control = document.createElement(list ? 'select' : 'input');
    if (list) for (const v of spec) control.add(new Option(v, v));
    else if (typeof spec === 'string') control.type = 'color';
    else {
      control.type = 'range';
      [control.min, control.max] = spec;
      if (k === 'maturity') control.step = '0.01';
    }
    control.value = r[k];
    control.id = 'edit-' + k;
    control.setAttribute('aria-label', name(k));
    const showValue = () => {
      if (list) return;
      if (k === 'smileBias') {
        const bias = Number(control.value);
        const side = bias > 0 ? 'Actor left' : bias < 0 ? 'Actor right' : 'Neutral';
        value.textContent = side + ' · ' + control.value;
        control.setAttribute('aria-valuetext', side + ', ' + control.value);
      } else value.textContent = control.value;
    };
    showValue();
    let changing = false;
    control.oninput = () => {
      if (!changing) snapshot();
      changing = true;
      r =
        k === 'growth'
          ? changeStage(r, control.value)
          : {
              ...r,
              ...(k === 'cut'
                ? styles[control.value]
                : { [k]: control.type === 'range' ? +control.value : control.value }),
            };
      showValue();
      queue();
    };
    control.onchange = () => {
      changing = false;
      if (k === 'cut' || k === 'growth') controls();
      refresh();
    };
    label.append(row, control);
    $('controls').append(label);
  }
}
const fmt = (t) => Math.round(t).toLocaleString('en-US');
function sync() {
  $('sheet').disabled = s.view === 'Crowd';
  $('tier').value = s.level;
  $('tier').hidden = s.view === 'Crowd';
  $('batch').hidden = s.view !== 'Crowd';
  $('light').hidden = $('front').hidden = s.view === 'Crowd';
  $('filmAngle').hidden = s.view !== 'Face';
  $('filmAngle').setAttribute('aria-pressed', String(s.filmAngle));
  $('light').textContent = s.sun ? 'Direct sun' : 'Soft light';
  $('bench').hidden = s.view !== 'Crowd';
  const talking = s.mode === 'Talk' && s.view !== 'Crowd';
  $('eyePanel').hidden = !talking || !clip?.delivery;
  $('referenceMount').hidden = !talking || !reference?.videoWidth;
  $('audio').disabled = !talking || (!reading && !reference);
  $('audio').textContent = audio.muted ? 'Muted' : 'Sound on';
  $('motion').options[0].textContent = reading ? 'Talk' : 'Tracks';
  $('motion').options[0].value = 'Talk';
  $('motion').value = s.view === 'Crowd' ? 'Walk' : s.mode;
  $('motion').disabled = s.view === 'Crowd';
  for (const b of $('views').children) b.classList.toggle('active', s.view === b.textContent);
  const { triangles } = stage.stats();
  $('meta').textContent =
    (s.view === 'Crowd' ? s.count + ' walkers · ' : s.level === 'film' ? 'WebGL · ' : '') +
    fmt(triangles) +
    ' tris';
}
let timer;
function queue() {
  $('sheet').disabled = true;
  clearTimeout(timer);
  timer = setTimeout(refresh, 110);
}
async function refresh(options = {}) {
  $('sheet').disabled = true;
  clearTimeout(timer);
  const id = ++revision;
  try {
    if ((await stage.load(r, options, clip)) && id === revision) {
      stage.render(cursor, true);
      sync();
      if (!testing && !audition) localStorage.setItem('character.v1', JSON.stringify(r));
    }
  } catch (e) {
    notify(e.message);
    console.error(e);
  }
}
function replace(next, baseline = base) {
  snapshot();
  r = next;
  base = baseline;
  controls();
  refresh();
}
function save(data, file, type = 'application/json') {
  const link = document.createElement('a');
  link.download = file;
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function undo() {
  if (!history.length) return;
  ({ r, base } = history.pop());
  controls();
  refresh();
}
$('undo').onclick = undo;
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && e.target !== $('name')) {
    e.preventDefault();
    undo();
  }
});
$('reset').onclick = () => replace({ ...base });
$('copy').onclick = () => {
  const copy = { ...r, name: r.name.slice(0, 58) + ' copy' };
  replace(copy, copy);
};
$('name').onchange = (e) => {
  const name = e.target.value.trim();
  if (name) replace({ ...r, name });
  else controls();
};
$('save').onclick = () => save(JSON.stringify(validate(r), null, 2) + '\n', r.name + '.json');
$('sheet').onclick = () => {
  pause();
  const file = r.name + '-' + s.level + '-' + s.time.toFixed(3) + 's.png';
  try {
    stage.headSheet().toBlob(blob => {
      if (blob) save(blob, file, 'image/png');
      else notify('Could not encode head sheet');
    });
  } catch (error) {
    notify(error.message);
  }
};
$('vat').onclick = async () => {
  const model = await character(r, 'mobile');
  save(bakeCrowd(model), r.name + '.vat', 'application/octet-stream');
  model.dispose();
};
function upload(id, action) {
  $(id).onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (id === 'trackFile' && /\.csv$/i.test(file.name)) {
        const { clip, samples, ignored } = importCapture(
          text,
          (await pack('face0')).keys,
          +$('captureRate').value,
        );
        await action(clip, file.name);
        $('captureInfo').hidden = false;
        $('captureInfo').textContent =
          samples +
          ' samples · ' +
          Object.keys(clip.tracks).length +
          ' channels' +
          (ignored.length ? ' · Skipped ' + ignored.join(', ') : '');
      } else await action(JSON.parse(text), file.name);
    } catch (error) {
      notify(error.message);
    }
    e.target.value = '';
  };
}
$('load').onclick = () => $('file').click();
upload('file', (raw) => {
  const loaded = validate(raw);
  replace(loaded, loaded);
});
$('import').onclick = () => $('trackFile').click();
let accentValues;
const expressionValues = { warmth: 0, attention: 0, diction: 0, inflection: 0, warning: 0, response: 0, settle: 0, recovery: 0, tongue: 0 };
function accentPanel(mixer) {
  $('accents').hidden = !mixer;
  $('smileHint').hidden = !mixer?.setWarmth;
  $('accentRows').replaceChildren();
  $('resetAccents').onclick = null;
  accentValues = null;
  for (const key of Object.keys(expressionValues)) expressionValues[key] = 0;
  if (!mixer) return;
  const values = query.get('accents')?.split(',').map(Number);
  accentValues = values?.length === accents.length &&
    values.every(n => Number.isInteger(n) && n >= 0 && n <= 150) ? values : accents.map(() => 100);
  const resets = [];
  let reopening;
  function addSlider(label, frame, description, initial, reset, change) {
    const row = document.createElement('div');
    const at = button(label, () => { pause(); seek(frame / 24); });
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.max = '150';
    slider.setAttribute('aria-label', description);
    const value = document.createElement('output');
    const set = n => {
      change(n);
      slider.value = n;
      value.textContent = n + '%';
    };
    set(initial);
    resets.push(() => set(reset));
    slider.oninput = () => {
      set(+slider.value);
      stage.render(cursor, true);
    };
    row.append(at, slider, value);
    $('accentRows').append(row);
    return slider;
  }
  accents.forEach(([word, frame], i) => {
    addSlider(word, frame, word + ' accent', accentValues[i], 100, n => {
      mixer.set(i, n);
      accentValues[i] = n;
    });
  });
  for (const [key, label, frame, update] of [
    ['warmth', 'Smile', 136, mixer.setWarmth],
    ['tongue', 'TH reach', 106, mixer.setTongue],
    ['diction', 'Upper lip', 135, mixer.setDiction],
    ['attention', 'Look back', 128, mixer.setAttention],
    ['inflection', 'Eye emphasis', 165, mixer.setInflection],
    ['warning', 'Concern', 217, mixer.setWarning],
    ['settle', 'Lid follow', 198, mixer.setLidFollow],
    ['recovery', 'Slower reopening', 200, mixer.setRecovery],
    ['response', 'Brow and cheek', 217, mixer.setResponse],
  ]) {
    if (!update) continue;
    const n = Number(query.get(key));
    const initial = Number.isInteger(n) && n >= 0 && n <= (key === 'tongue' ? 100 : 150) ? n : 0;
    const cue = key === 'tongue' ? 'month' : key === 'settle' || key === 'recovery' ? 'glance' :
      key === 'warning' || key === 'response' ? 'Warning' :
      key === 'inflection' ? 'Knights' : 'Queen Guinevere';
    const control = addSlider(label, frame, label + ' on ' + cue, initial, 0, value => {
      update(value);
      expressionValues[key] = value;
      if (key === 'settle' && reopening) reopening.disabled = !value;
    });
    if (key === 'tongue') control.max = '100';
    if (key === 'recovery') {
      reopening = control;
      reopening.disabled = !expressionValues.settle;
      reopening.title = 'Raise Lid follow to change how long the lids take to reopen.';
    }
  }
  $('resetAccents').onclick = () => {
    resets.forEach(reset => reset());
    stage.render(cursor, true);
  };
}
async function performanceClip(data, title, mixer = null) {
  const selected = data ? checkPerformance(data, (await pack('face0')).keys) : null;
  const original = await narration();
  clearReference();
  $('captureInfo').hidden = true;
  // Only the built-in recording (including a saved copy of the pitch take)
  // can use the local voice. Imported filenames are never fetched.
  reading =
    !selected ||
    (selected.audio === original.audio &&
      selected.duration === original.duration &&
      selected.text === original.text);
  // Per-take edits must leave the cached pitch preset unchanged.
  clip = selected?.delivery ? { ...selected, delivery: { ...selected.delivery } } : selected;
  eyeHistory.length = 0;
  eyeDrag = null;
  $('eyePanel').hidden = !clip?.delivery;
  accentPanel(mixer);
  $('takeMix').hidden = clip?.delivery?.articulationMix === undefined;
  $('articulation').value = Math.round(100 * (clip?.delivery?.articulationMix ?? 1));
  $('articulationValue').value = $('articulation').value + '%';
  $('phraseControl').hidden = !clip?.delivery?.inflection;
  for (const key of ['phrasing', 'restraint']) {
    $(key).value = Math.round(100 * (clip?.delivery?.[key] || 0));
    $(key === 'phrasing' ? 'phraseValue' : 'restraintValue').value = $(key).value + '%';
  }
  pause();
  seek(0);
  $('time').max = (clip || original).duration;
  $('clip').textContent = title;
  await refresh({ mode: 'Talk', view: data?.targets ? 'Body' : 'Face', zoom: 1, yaw: 0 });
}
$('articulation').oninput = () => {
  if (clip?.delivery?.articulationMix === undefined) return;
  clip.delivery.articulationMix = +$('articulation').value / 100;
  $('articulationValue').value = $('articulation').value + '%';
  stage.render(cursor, true);
};
for (const key of ['phrasing', 'restraint']) {
  $(key).oninput = () => {
    if (!clip?.delivery?.inflection) return;
    const value = +$(key).value;
    if (value) clip.delivery[key] = value / 100;
    else delete clip.delivery[key];
    $(key === 'phrasing' ? 'phraseValue' : 'restraintValue').value = value + '%';
    stage.render(cursor, true);
  };
}
// The sparse correction layer belongs to the performance, independent of
// character history. Each drag replaces one row and preserves exact times.
const eyeHistory = [];
const eyeSliders = ['eyeHorizontal', 'eyeVertical', 'eyeRelax'];
const eyeUnits = [180 / Math.PI, 180 / Math.PI, 100];
let eyeDrag = null;
function eyeLayer() {
  return clip.tracks.gazeX || clip.tracks.gazeY || clip.delivery.eyeAdjustments ? 'eyeAdjustments' : 'eyeKeys';
}
function eyeState() {
  const keys = clip.delivery[eyeLayer()] || [];
  const index = keys.findIndex(([t]) => Math.abs(t - cursor) <= 0.00051);
  const t = keys[index]?.[0] ?? Math.min(cursor, clip.duration * (1 - Number.EPSILON));
  return { keys, index, t };
}
function showEyes() {
  if (!clip?.delivery || !$('eyePanel').open) return;
  const { keys, index, t } = eyeState();
  const values = eyeOffset(keys, t);
  eyeSliders.forEach((id, i) => {
    $(id).value = values[i] * eyeUnits[i];
    $(id + 'Value').value = $(id).value + (i === 2 ? '%' : '°');
  });
  $('eyeCount').textContent = index < 0 ? keys.length + ' keys' : 'Key ' + (index + 1) + ' of ' + keys.length;
  $('eyeRemove').disabled = index < 0;
  $('eyeAdd').disabled = index >= 0;
  $('eyeUndo').disabled = !eyeHistory.length;
  $('eyePrev').disabled = !keys.some(([at]) => at < t);
  $('eyeNext').disabled = !keys.some(([at]) => at > t);
}
function setEyes(keys) {
  if (keys.length) clip.delivery[eyeLayer()] = keys;
  else delete clip.delivery[eyeLayer()];
  stage.render(cursor, true);
  showEyes();
}
function editEyes(id, value) {
  pause();
  const { keys, t } = eyeState();
  if (!id || eyeDrag !== id) {
    eyeHistory.push({ keys, t });
    if (eyeHistory.length > 80) eyeHistory.shift();
  }
  eyeDrag = id;
  const next = keys.filter(([at]) => at !== t);
  if (id !== 'remove') {
    const values = eyeOffset(keys, t);
    const i = eyeSliders.indexOf(id);
    if (i >= 0) values[i] = value / eyeUnits[i];
    next.push([t, ...values]);
    next.sort((a, b) => a[0] - b[0]);
  }
  setEyes(next);
  if (id === 'remove') eyeDrag = null;
}
$('eyePanel').ontoggle = showEyes;
for (const id of eyeSliders) {
  $(id).oninput = () => editEyes(id, +$(id).value);
  $(id).onchange = () => (eyeDrag = null);
}
$('eyeAdd').onclick = () => editEyes(null);
$('eyeRemove').onclick = () => editEyes('remove');
$('eyeUndo').onclick = () => {
  pause();
  const { keys, t } = eyeHistory.pop();
  seek(t);
  setEyes(keys);
};
for (const direction of ['eyePrev', 'eyeNext']) {
  $(direction).onclick = () => {
    pause();
    const { keys, t } = eyeState();
    const row = direction === 'eyePrev' ? keys.findLast(([at]) => at < t) : keys.find(([at]) => at > t);
    if (row) seek(row[0]);
  };
}
upload('trackFile', performanceClip);
$('saveTracks').onclick = async () => {
  save(JSON.stringify(clip || (await narration())) + '\n', r.name + '-performance.json');
};
function clearReference() {
  referenceRequest++;
  pause();
  if (reference) {
    URL.revokeObjectURL(reference.src);
    reference.remove();
    reference = null;
  }
  $('offset').value = '0';
  $('referenceMount').hidden = $('referenceControls').hidden = $('detach').hidden = true;
  $('referenceName').textContent = '';
}
$('attach').onclick = () => $('referenceFile').click();
$('detach').onclick = () => {
  clearReference();
  sync();
};
$('referenceFile').onchange = async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  const job = ++referenceRequest;
  const media = document.createElement('video');
  media.playsInline = true;
  media.preload = 'auto';
  media.setAttribute('aria-label', 'Local reference');
  try {
    await new Promise((resolve, reject) => {
      media.onloadedmetadata = resolve;
      media.onerror = () => reject(Error('Could not decode reference media'));
      media.src = URL.createObjectURL(file);
    });
    if (!Number.isFinite(media.duration) || media.duration <= 0) throw Error('Missing media duration');
    if (job !== referenceRequest) return;
    clearReference();
    reference = media;
    reference.muted = audio.muted;
    reference.onended = pause;
    $('referenceMount').replaceChildren(reference);
    $('detach').hidden = $('referenceControls').hidden = false;
    $('referenceName').textContent = file.name + ' · ' + media.duration.toFixed(3) + ' s';
    $('offset').max = Math.max(0, media.duration - 0.001);
    s.mode = 'Talk';
    if (s.view === 'Crowd') await refresh({ view: 'Face' });
    sync();
    seek(0);
  } catch (e) {
    if (job === referenceRequest) notify(e.message);
  } finally {
    if (media !== reference) URL.revokeObjectURL(media.src);
  }
};
$('offset').onchange = () => {
  pause();
  $('offset').value = Math.max(0, Math.min(+$('offset').max, +$('offset').value));
  seek(cursor);
};
for (const [id, direction] of [
  ['next', 1],
  ['previous', -1],
]) {
  $(id).onclick = () => {
    pause();
    const rate = +$('captureRate').value;
    seek(Math.max(0, Math.min(+$('time').max - 0.0001, (Math.round(cursor * rate) + direction) / rate)));
  };
}
const narrationTitle = $('clip').textContent;
$('speech').onclick = () => performanceClip(null, narrationTitle);
$('recital').onclick = async () => {
  try {
    await performanceClip(
      await recital(),
      'The Adventure of the Cart · pitch and vowel study · estimated motion',
    );
    seek(50 / 24);
  } catch (e) {
    notify(e.message);
  }
};
async function openFilm(frame = 133, measured = false) {
  try {
    const source = await filmTake();
    const selected = measured ? { ...source, delivery: { ...source.delivery, restraint: 0.85 } } : source;
    await performanceClip(
      selected,
      measured ? 'Measured · restrained smile' : 'Settled · estimated motion with edited gaze',
    );
    seek(frame / 24);
    $('eyePanel').closest('.edit > details').open = true;
    $('eyePanel').open = true;
    showEyes();
    const panel = document.querySelector('.edit');
    panel.scrollTop +=
      $('phraseControl').getBoundingClientRect().top - panel.getBoundingClientRect().top - 12;
  } catch (e) {
    notify(e.message);
  }
}
$('filmTake').onclick = () => openFilm();
$('gesture').onclick = async () => {
  try {
    const track = await (await fetch(new URL('../../assets/character/reach.json', import.meta.url))).json();
    await performanceClip(track, 'Reach · timed left wrist target');
  } catch (e) {
    notify(e.message);
  }
};
if (audition) {
  $('switchCast').href = './character.html';
  $('switchCast').textContent = 'Saved actor';
  const other = document.createElement('a');
  other.id = 'otherCast';
  other.textContent = ages || mature ? 'Adults' : 'Age range';
  other.href = ages || mature ? '?take=audition' : '?take=ages';
  if (quiet) {
    other.textContent = ages ? 'Older adults' : 'Age range';
    other.title = 'Load the other presets at the same frame. Save edits first.';
    const destination = () => {
      const next = new URLSearchParams({ take: accentValues ? (flow ? 'flow' : 'story') : 'quiet', actor: base.name,
        frame: Math.floor(cursor * 24 + 1e-6), mix: $('articulation').value });
      if (accentValues) next.set('accents', accentValues.join(','));
      for (const [key, value] of Object.entries(expressionValues)) if (value) next.set(key, value);
      if (flow && query.get('eyeSmile') === '0') next.set('eyeSmile', '0');
      for (const key of queryOffsets)
        if (query.has(key)) next.set(key, query.get(key));
      if (query.get('contour') === '1') next.set('contour', '1');
      if (!ages) next.set('cast', 'ages');
      if (testing) next.set('test', '1');
      other.href = '?' + next;
    };
    for (const event of ['focus', 'pointerenter', 'click']) other.addEventListener(event, destination);
    destination();
  }
  $('switchCast').after(other);
}
$('cast').classList.toggle('fleet', choices.length > 3);
for (const item of choices) {
  const b = button(item.name, () => {
    if (ages && ['Build', 'Skin'].includes(tab)) tab = item.growth === 'Adult' ? 'Skin' : 'Build';
    replace({ ...item }, item);
  });
  if (ages || mature) b.title = item.growth === 'Adult'
    ? 'Facial ageing strength ' + item.maturity
    : item.growth + ' growth preset';
  b.style.setProperty('--tone', item.tone);
  $('cast').append(b);
}
for (const key of Object.keys(fields))
  $('tabs').append(
    button(key, () => {
      tab = key;
      controls();
      document.querySelector('.edit').scrollTop = 0;
    }),
  );
function pause() {
  const source = playing && clockMedia();
  playing = false;
  audio.pause();
  reference?.pause();
  // The media clock can advance between the last rendered frame and pause.
  // Present the exact paused position even when drawing is slower than playback.
  if (source) {
    const at = source.currentTime - (reference ? Number($('offset').value) : 0);
    seek(Math.max(0, Math.min(+$('time').max - 0.0001, at)));
  }
  $('play').textContent = 'Play';
  showEyes();
}
function clockMedia() {
  if (s.mode !== 'Talk' || s.view === 'Crowd') return null;
  return reference || (reading && !audio.muted ? audio : null);
}
function seek(t) {
  cursor = t;
  showEyes();
  if (reference && clockMedia() === reference) {
    const target = Math.min(reference.duration, t + Number($('offset').value));
    if (Math.abs(reference.currentTime - target) > 0.00001) reference.currentTime = target;
  }
  stage.render(t, true);
  $('time').value = t;
  document.querySelector('time').textContent = t.toFixed(2);
}
function playback() {
  if (playing) {
    pause();
    return;
  }
  const media = clockMedia();
  if (media) {
    const start = reference ? Number($('offset').value) : 0;
    if (cursor + start >= media.duration - 0.001 || cursor >= +$('time').max - 0.001) seek(0);
    media.currentTime = cursor + start;
    media.muted = audio.muted;
    media.play().catch((error) => {
      if (error.name === 'AbortError') return;
      pause();
      notify('Media playback unavailable');
    });
  }
  last = performance.now();
  playing = true;
  $('play').textContent = 'Pause';
}
$('time').oninput = (e) => {
  const time = +e.target.value;
  pause();
  seek(time);
};
$('play').onclick = playback;
$('audio').onclick = () => {
  const resume = playing;
  pause();
  audio.muted = !audio.muted;
  sync();
  if (resume) playback();
};
$('motion').onchange = (e) => {
  pause();
  s.mode = e.target.value;
  seek(0);
  sync();
};
$('batch').onchange = (e) => refresh({ impostors: e.target.value === 'atlas' });
$('tier').onchange = (e) => refresh({ level: e.target.value });
for (const b of $('views').children)
  b.onclick = () => {
    pause();
    refresh({ view: b.textContent, zoom: 1, yaw: 0 });
  };
$('light').onclick = () => {
  s.sun = !s.sun;
  seek(cursor);
  sync();
};
$('front').onclick = () => {
  s.filmAngle = false;
  s.yaw = 0;
  s.zoom = 1;
  seek(cursor);
  sync();
};
$('filmAngle').onclick = () => {
  s.filmAngle = !s.filmAngle;
  s.yaw = 0;
  s.zoom = 1;
  seek(cursor);
  sync();
};
$('bench').onclick = async () => {
  pause();
  $('bench').disabled = true;
  try {
    const m = await stage.benchmark();
    notify(m.instances + ' walkers · median ' + m.p50.toFixed(1) + ' ms · p95 ' + m.p95.toFixed(1) + ' ms');
    console.table(m);
  } finally {
    $('bench').disabled = false;
    seek(cursor);
  }
};
function tick(now) {
  if (playing) {
    const media = clockMedia();
    const end = Number($('time').max);
    cursor = media
      ? Math.max(0, media.currentTime - (reference ? +$('offset').value : 0))
      : (cursor + (now - last) * 0.001) % end;
    if (reference && media && cursor >= end) {
      pause();
      seek(Math.max(0, end - 0.0001));
    }
    showEyes();
    $('time').value = cursor;
    document.querySelector('time').textContent = cursor.toFixed(2);
    last = now;
  }
  if (!$('bench').disabled) stage.render(cursor);
  requestAnimationFrame(tick);
}
if (!testing && !audition)
  try {
    const stored = localStorage.getItem('character.v1');
    if (stored) base = r = validate(JSON.parse(stored));
  } catch {
    notify('Could not restore the last recipe');
  }
controls();
if (audition) {
  let take = await (await fetch(quiet ? './assets/character/quiet-track.json' : './assets/character/audition-track.json')).json();
  const listener = flow && query.get('gaze') === 'listener';
  let mixer;
  if (story) {
    const performance = await (await fetch(flow ? './assets/character/flow-track.json' : './assets/character/story-track.json')).json();
    mixer = storyMixer(take, performance);
    take = { ...performance, tracks: mixer.tracks };
    if (listener) {
      const { listenerTake } = await import('./listener.mjs');
      const cue = await (await fetch('./assets/character/listener.json')).json();
      take = listenerTake(take, cue);
    }
  }
  if (quiet && /^(100|[1-9]?[0-9])$/.test(query.get('mix')))
    take.delivery.articulationMix = Number(query.get('mix')) / 100;
  await performanceClip(take, flow ? 'Flow · estimated timing' : story ? 'Story · estimated timing' :
    quiet ? 'Quiet delivery · estimated timing' : 'Cast study · same reading · Save JSON to keep edits', mixer);
  if (story) {
    $('accents').closest('details').open = true;
    const panel = document.querySelector('.edit');
    panel.scrollTop += $('accents').getBoundingClientRect().top - panel.getBoundingClientRect().top - 12;
  }
  const frame = Number(query.get('frame') ?? 115);
  seek(Number.isInteger(frame) && frame >= 0 && frame < take.duration * 24 ? frame / 24 : 115 / 24);
  if (listener) {
    $('eyePanel').closest('.edit > details').open = true;
    $('eyePanel').open = true;
    showEyes();
    $('eyePanel').scrollIntoView({ block: 'center' });
  }
} else if (['settled', 'measured'].includes(query.get('take'))) {
  const measured = query.get('take') === 'measured';
  const frame = Number(query.get('frame'));
  await openFilm(
    Number.isInteger(frame) && frame >= 50 && frame <= 235 ? frame : measured ? 115 : 133,
    measured,
  );
  if (!stage.actor) await refresh();
} else await refresh();
const editField = query.get('edit');
const editTab = editField && Object.keys(fields).find(key => Object.hasOwn(fields[key], editField));
if (editTab) {
  tab = editTab;
  controls();
  $('edit-' + editField)?.scrollIntoView({ block: 'center' });
}
if (query.get('angle') === 'nape' && s.view === 'Face') {
  s.yaw = 2.0;
  s.nape = true;
  s.zoom = 1.18;
  stage.render(s.time, true);
}
if (testing) window.test = { stage, recipe: () => r, seek, pause };
window.ready = true;
requestAnimationFrame(tick);
