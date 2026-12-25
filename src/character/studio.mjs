import { fields, labels, cast, styles, validate } from './recipe.mjs';
import { voiceURL, character, narration, pack } from './nd47.mjs';
import { checkPerformance } from './performance.mjs';
import { bakeCrowd } from './crowd.mjs';
import { createStage } from './stage.mjs';
const $ = (id) => document.getElementById(id),
  stage = createStage($('stage')),
  s = stage.state;
const audio = new Audio(voiceURL);
audio.loop = true;
audio.muted = true;
const testing = new URLSearchParams(location.search).has('test');
let r = { ...cast[0] },
  base = r,
  tab = 'Build',
  clip = null,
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
  for (const [k, spec] of Object.entries(fields[tab])) {
    const label = document.createElement('label'),
      row = document.createElement('div'),
      value = document.createElement('span');
    row.className = 'row';
    row.textContent = name(k);
    row.append(value);
    const list = Array.isArray(spec) && typeof spec[0] === 'string',
      control = document.createElement(list ? 'select' : 'input');
    if (list) for (const v of spec) control.add(new Option(v, v));
    else if (typeof spec === 'string') control.type = 'color';
    else {
      control.type = 'range';
      [control.min, control.max] = spec;
    }
    control.value = r[k];
    control.id = 'edit-' + k;
    control.setAttribute('aria-label', name(k));
    if (!list) value.textContent = control.value;
    let changing = false;
    control.oninput = () => {
      if (!changing) snapshot();
      changing = true;
      r = {
        ...r,
        ...(k === 'cut'
          ? styles[control.value]
          : { [k]: control.type === 'range' ? +control.value : control.value }),
      };
      if (!list) value.textContent = control.value;
      queue();
    };
    control.onchange = () => {
      changing = false;
      if (k === 'cut') controls();
      refresh();
    };
    label.append(row, control);
    $('controls').append(label);
  }
}
const fmt = (t) => Math.round(t).toLocaleString('en-US');
function sync() {
  $('tier').value = s.level;
  $('tier').hidden = s.view === 'Crowd';
  $('batch').hidden = s.view !== 'Crowd';
  $('light').hidden = $('front').hidden = s.view === 'Crowd';
  $('light').textContent = s.sun ? 'Direct sun' : 'Soft light';
  $('bench').hidden = s.view !== 'Crowd';
  $('audio').disabled = s.mode !== 'Talk' || s.view === 'Crowd' || !!clip;
  $('audio').textContent = audio.muted ? 'Muted' : 'Sound on';
  $('motion').options[0].textContent = clip ? 'Tracks' : 'Talk';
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
  clearTimeout(timer);
  timer = setTimeout(refresh, 110);
}
async function refresh(options = {}) {
  clearTimeout(timer);
  const id = ++revision;
  try {
    if ((await stage.load(r, options, clip)) && id === revision) {
      stage.render(cursor, true);
      sync();
      if (!testing) localStorage.setItem('character.v1', JSON.stringify(r));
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
      await action(JSON.parse(await file.text()), file.name);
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
async function performanceClip(data, title) {
  const selected = data ? checkPerformance(data, (await pack('face0')).keys) : null;
  clip = selected;
  pause();
  seek(0);
  $('time').max = (clip || (await narration())).duration;
  $('clip').textContent = title;
  await refresh({ mode: 'Talk', view: data?.targets ? 'Body' : 'Face', zoom: 1, yaw: 0 });
}
upload('trackFile', performanceClip);
const narrationTitle = $('clip').textContent;
$('speech').onclick = () => performanceClip(null, narrationTitle);
$('gesture').onclick = async () => {
  try {
    const track = await (await fetch(new URL('../../assets/character/reach.json', import.meta.url))).json();
    await performanceClip(track, 'Reach · timed left wrist target');
  } catch (e) {
    notify(e.message);
  }
};
for (const item of cast) {
  const b = button(item.name, () => replace({ ...item }, item));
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
  playing = false;
  audio.pause();
  $('play').textContent = 'Play';
}
function sound() {
  return !audio.muted && s.mode === 'Talk' && s.view !== 'Crowd' && !clip;
}
function seek(t) {
  cursor = t;
  stage.render(t, true);
  $('time').value = t;
  document.querySelector('time').textContent = t.toFixed(2);
}
function playback() {
  if (playing) {
    pause();
    return;
  }
  if (sound()) {
    audio.currentTime = cursor;
    audio.play().catch(() => {
      audio.muted = true;
      sync();
      notify('Audio playback unavailable');
    });
  }
  last = performance.now();
  playing = true;
  $('play').textContent = 'Pause';
}
$('time').oninput = (e) => {
  pause();
  seek(+e.target.value);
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
  s.yaw = 0;
  s.zoom = 1;
  seek(cursor);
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
    cursor = sound() ? audio.currentTime : (cursor + (now - last) * 0.001) % Number($('time').max);
    $('time').value = cursor;
    document.querySelector('time').textContent = cursor.toFixed(2);
    last = now;
  }
  if (!$('bench').disabled) stage.render(cursor);
  requestAnimationFrame(tick);
}
if (!testing)
  try {
    const stored = localStorage.getItem('character.v1');
    if (stored) base = r = validate(JSON.parse(stored));
  } catch {
    notify('Could not restore the last recipe');
  }
controls();
await refresh();
if (testing) window.test = { stage, recipe: () => r, seek, pause };
window.ready = true;
requestAnimationFrame(tick);
