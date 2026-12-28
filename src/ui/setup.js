// The settings. On the first start they are the setup as well: five steps and
// then the downloads.
const Settings = (() => {
const NAMES = { cat: 'Mochi', dog: 'Biscuit', hamster: 'Peanut', bunny: 'Clover', fox: 'Ruby', penguin: 'Pingo', frog: 'Pickle' };
const OLD_NAMES = ['Bolle', 'Krümel', 'Flocke', 'Quaki'];
let cfg; let t; let step = 0; let voices = null; let voicesError = false; let hw = null; let models = []; let lang = null;
let why = null; let meterStream = null; let testing = false; let heard = ''; let mics = null;
const FIRST = ['pet', 'look', 'voice', 'mic', 'brain'];
const ALL = ['pet', 'look', 'character', 'voice', 'mic', 'brain', 'general', 'about', 'remove'];
let setup = false; let active = false; // setup: the first start, until the chat opens
const steps = () => (setup ? FIRST : ALL);
const at = (name) => steps()[step] === name;
let sounding = null; const loading = new Map(); let jobs = null; let finished = false; let extraVoice = null;

const save = async (patch) => { Object.assign(cfg, patch); $('tag').textContent = cfg.name; cfg = await pet.call('save', patch); };
const ownName = () => !cfg.name || [...Object.values(NAMES), ...OLD_NAMES].includes(cfg.name);

/* ---- step 1 ---- */
function petView() {
  const look = { coat: cfg.coat, color: cfg.color, pattern: cfg.pattern, patternColor: cfg.patternColor };
  const pets = el('div', { class: 'pets' }, ...Sprites.SPECIES.map((sp) => {
    const c = el('canvas', { width: Sprites.W * 2, height: Sprites.H * 2 });
    Sprites.paint(c.getContext('2d'), Sprites.draw(sp, sp === cfg.species ? look : { coat: 0, pattern: 'natural' }), 2);
    return el('button', { class: sp === cfg.species ? 'on' : '', 'aria-pressed': String(sp === cfg.species), onclick: async () => {
      await save({ species: sp, coat: 0, color: null, ...(ownName() ? { name: NAMES[sp] } : {}) }); render();
    } }, c, t(sp));
  }));
  return [
    el('h1', {}, t('petHead')), pets,
    el('div', { class: 'field' }, el('label', { for: 'name' }, t('name')), el('input', { id: 'name', type: 'text', maxlength: 24, value: cfg.name, oninput: (e) => { const v = e.target.value.trim(); if (v) save({ name: v }); } })),
  ];
}

/* ---- looks ---- */
function lookView() {
  const look = { coat: cfg.coat, color: cfg.color, pattern: cfg.pattern, patternColor: cfg.patternColor };
  const coats = el('div', { class: 'coats' }, ...Sprites.COATS[cfg.species].map((c, i) => el('button', {
    class: !cfg.color && cfg.coat === i ? 'on' : '', style: `background: linear-gradient(135deg, ${c.b} 55%, ${c.a} 55%)`, 'aria-label': `${t('coat')} ${i + 1}`,
    onclick: async () => { await save({ coat: i, color: null }); render(); },
  })), el('label', { class: cfg.color ? 'on' : '' }, el('input', { type: 'color', value: cfg.color || '#8f7ae0', oninput: (e) => save({ color: e.target.value }), onchange: render }), t('ownColor')));
  const patterns = el('div', { class: 'looks' }, ...Sprites.PATTERNS.map((p) => {
    const c = el('canvas', { width: Sprites.W * 2, height: Sprites.H * 2 });
    Sprites.paint(c.getContext('2d'), Sprites.draw(cfg.species, { ...look, pattern: p }), 2);
    return el('button', { class: cfg.pattern === p ? 'on' : '', 'aria-pressed': String(cfg.pattern === p), onclick: async () => { await save({ pattern: p }); render(); } }, c, t('patterns')[p]);
  }));
  const patternColor = el('div', { class: 'coats' }, el('button', { class: cfg.patternColor ? '' : 'on', style: 'width:auto;padding:0 12px', onclick: async () => { await save({ patternColor: null }); render(); } }, t('auto')),
    el('label', { class: cfg.patternColor ? 'on' : '' }, el('input', { type: 'color', value: cfg.patternColor || '#7a4a2e', oninput: (e) => save({ patternColor: e.target.value }), onchange: render }), t('ownColor')));
  return [
    el('h1', {}, t('lookHead', { name: cfg.name })),
    patterns,
    el('div', { class: 'field' }, el('span', {}, t('coat')), coats),
    el('div', { class: 'field' }, el('span', {}, t('patternColor')), patternColor),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: cfg.follow, onchange: (e) => save({ follow: e.target.checked }) }), el('div', {}, t('follow'))),
  ];
}

/* ---- step 2 ---- */
async function sound(id, get) {
  const was = sounding; sounding = null; player.stop();
  if (was === id) { render(); return; }
  sounding = id; render();
  try {
    const data = await get();
    if (data && sounding === id) await player.play(data, { pitch: cfg.pitch, volume: cfg.volume });
  } catch (err) { $('note').textContent = plainError(err); }
  if (sounding === id) { sounding = null; render(); }
}

async function getVoice(v) {
  loading.set(v.key, 0); render();
  try {
    cfg = await pet.call('voice-get', v.key);
    if (!cfg.voice) await save({ voice: v.key });
  } catch (err) { extraVoice = plainError(err); }
  loading.delete(v.key); render();
}
pet.on('voice-progress', ({ key, done, total }) => {
  loading.set(key, done / total);
  const bar = document.querySelector(`[data-voice="${key}"] i`);
  if (bar) bar.style.width = `${100 * done / total}%`;
});

function voiceRow(v) {
  const has = cfg.installed.includes(v.key); const used = cfg.voice === v.key;
  let action;
  if (loading.has(v.key)) action = el('div', { class: 'bar', 'data-voice': v.key }, el('i', { style: `width:${100 * loading.get(v.key)}%` }));
  else if (used && has) action = el('span', { class: 'used' }, t('inUse'));
  else if (has) action = el('button', { onclick: async () => { await save({ voice: v.key }); render(); } }, t('use'));
  else action = el('button', { onclick: () => getVoice(v) }, t('get'));
  return el('li', { class: used && has ? 'on' : '' },
    el('button', { onclick: () => sound(v.key, () => pet.call('sample', v.key)) }, sounding === v.key ? t('stop') : t('listen')),
    el('div', { class: 'who' }, el('b', {}, v.name), el('span', {}, `${t('quality')[v.quality] || v.quality}, ${v.sizeMB} MB`)),
    has && !used && el('button', { class: 'small', onclick: async () => { cfg = await pet.call('voice-remove', v.key); render(); } }, t('remove')),
    action);
}

function voiceView() {
  const head = [el('h1', {}, t('voiceHead', { name: cfg.name })), el('p', { class: 'hint' }, t('voiceHint', { name: cfg.name }))];
  if (voicesError) return [...head, el('p', { style: 'margin:18px 0 10px' }, t('voicesFail')), el('button', { onclick: loadVoices }, t('retry'))];
  if (!voices) return [...head, el('p', { style: 'margin-top:18px' }, t('loading'))];
  const langs = [...new Map(voices.map((v) => [v.lang, v])).values()].sort((a, b) => a.langNative.localeCompare(b.langNative));
  if (!lang) lang = cfg.voice ? cfg.voice.split('-')[0] : cfg.uiLang === 'de' ? 'de_DE' : 'en_US';
  const region = (v) => new Intl.DisplayNames([cfg.uiLang], { type: 'region' }).of(v.lang.split('_')[1]) || v.country;
  const order = ['medium', 'high', 'low', 'x_low'];
  const list = voices.filter((v) => v.lang === lang).sort((a, b) => order.indexOf(a.quality) - order.indexOf(b.quality) || a.name.localeCompare(b.name));
  const slider = (key, from, to, a, b) => el('div', { class: 'field' }, el('label', { for: key }, t(key)), el('div', { class: 'slide' }, a, el('input', { id: key, type: 'range', min: from, max: to, step: 0.05, value: cfg[key], onchange: (e) => save({ [key]: Number(e.target.value) }) }), b));
  const test = cfg.voice && cfg.installed.includes(cfg.voice) && el('button', { onclick: () => sound('test', () => pet.call('say', cfg.voice, I18n.make(cfg.voice.slice(0, 2))('sample', { name: cfg.name }))) }, sounding === 'test' ? t('stop') : t('tryOut'));
  const pitch = slider('pitch', 0.8, 1.6, t('deep'), t('high'));
  if (test) pitch.lastChild.append(test);
  return [
    ...head,
    el('div', { class: 'field', style: 'margin-top:16px' }, el('label', { for: 'vl' }, t('language')), el('select', { id: 'vl', onchange: (e) => { lang = e.target.value; render(); } }, ...langs.map((v) => el('option', { value: v.lang, selected: v.lang === lang }, `${v.langNative} (${region(v)})`)))),
    el('ul', { class: 'voices' }, ...list.map(voiceRow)),
    pitch, slider('volume', 0, 1, '', ''),
  ];
}
async function loadVoices() {
  voicesError = false; render();
  try { voices = await pet.call('voices'); } catch { voicesError = true; }
  render();
}

/* ---- microphone ---- */
function stopMeter() { if (meterStream) { meterStream.getTracks().forEach((x) => x.stop()); meterStream.ctx.close(); } meterStream = null; }
async function startMeter() {
  stopMeter();
  try {
    const stream = await openMicrophone({ id: cfg.micId, label: cfg.micLabel });
    if (!at('mic') || jobs || !active) { stream.getTracks().forEach((x) => x.stop()); return; }
    meterStream = stream;
    const actx = new AudioContext(); const an = actx.createAnalyser(); an.fftSize = 1024; stream.ctx = actx;
    actx.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(1024); let shown = 0;
    const tick = () => {
      if (meterStream !== stream) return;
      an.getFloatTimeDomainData(buf);
      shown = Math.max(levelPercent(Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length)), shown - 3);
      const bar = document.querySelector('.level i'); if (bar) bar.style.width = `${shown}%`;
      requestAnimationFrame(tick);
    };
    tick();
  } catch { why = { kind: 'denied' }; }
  mics = await microphones().catch(() => []); // names are only visible once access is granted
  render();
}
async function testMic() {
  if (testing) return;
  testing = true; heard = t('micTesting'); why = null; render();
  const rec = new Recorder();
  const got = await rec.record({ id: cfg.micId, label: cfg.micLabel }).catch(() => ({ problem: 'denied' }));
  if (got.problem) why = { kind: got.problem };
  else {
    heard = t('loading'); render();
    const r = await pet.call('hear', got.wav);
    if (r.error) why = { kind: 'failed', error: r.error }; else if (!r.text) why = { kind: 'nothing' }; else heard = t('micHeard', { text: r.text });
  }
  if (why) heard = '';
  testing = false; render();
}
function micView() {
  const denied = why && ['denied', 'silent'].includes(why.kind);
  return [
    el('h1', {}, t('micHead', { name: cfg.name })),
    why && t('micWhy')[why.kind] && el('p', { class: 'why', role: 'alert' }, t('micWhy')[why.kind].replace('{name}', cfg.name).replace('{error}', () => why.error || '')),
    el('div', { class: 'field', style: 'margin-top:16px' }, el('label', { for: 'md' }, t('micChoose')), mics && !mics.length ? el('span', {}, t('noMics')) : el('select', { id: 'md', style: 'max-width:420px', onchange: async (e) => {
      const d = (mics || []).find((m) => m.deviceId === e.target.value); why = null; heard = '';
      await save({ micId: d ? d.deviceId : null, micLabel: d ? d.label : null }); startMeter();
    } }, el('option', { value: '' }, t('micDefault')), ...(mics || []).map((m) => el('option', { value: m.deviceId, selected: cfg.micId === m.deviceId || (Boolean(cfg.micLabel) && cfg.micLabel === m.label) }, m.label || m.deviceId.slice(0, 8))))),
    el('div', { class: 'field' }, el('label', { for: 'hl' }, t('hearLang')), el('select', { id: 'hl', onchange: (e) => save({ hearLang: e.target.value }) }, ...[['both', 'hearBoth'], ['de', 'hearDe'], ['en', 'hearEn']].map(([v, k]) => el('option', { value: v, selected: cfg.hearLang === v }, t(k))))),
    el('div', { class: 'field' }, el('span', {}, t('micLevel')), el('div', { class: 'level' }, el('i'))),
    cfg.micReady && el('div', { class: 'field' }, el('button', { disabled: testing, onclick: testMic }, t('micTest')), el('p', { class: 'heard', style: 'margin:0' }, heard)),
    cfg.hearing && el('p', { class: 'hint' }, t('hearLoading')),
    !cfg.micReady && cfg.ready && el('p', { class: 'why' }, t('micMissing')),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: cfg.mic, onchange: (e) => save({ mic: e.target.checked }) }), el('div', {}, t('mic'), el('small', {}, t('micHint')))),
    denied && el('p', { style: 'margin-top:16px' }, el('button', { onclick: () => pet.call('mic-privacy') }, t('micPrivacy'))),
  ].filter(Boolean);
}

/* ---- character ---- */
const check = (key, label, hint, vars = { name: cfg.name }) => el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: cfg[key], onchange: (e) => save({ [key]: e.target.checked }) }), el('div', {}, t(label, vars), hint && el('small', {}, t(hint, vars))));
function characterView() {
  const name = { name: cfg.name }; const words = t('traits');
  const toggle = (id) => async () => { const on = cfg.traitsNow.includes(id); const next = on ? cfg.traitsNow.filter((x) => x !== id) : [...cfg.traitsNow, id].slice(-3); if (next.length) { await save({ traits: next }); render(); } };
  const favourite = (key) => el('div', { class: 'field' }, el('label', { for: `fav-${key}` }, t('favs')[key]), el('input', { id: `fav-${key}`, type: 'text', maxlength: 60, value: cfg.favourites[key] || '', placeholder: cfg.favouritesNow[key], onchange: (e) => save({ favourites: { ...cfg.favourites, [key]: e.target.value.trim() } }) }));
  const addRule = async (text) => { const v = text.replace(/\s+/g, ' ').trim().slice(0, 200); if (v) { await save({ rules: [...cfg.rules.filter((x) => x !== v), v].slice(-20) }); render(); } };
  const ideas = t('ruleIdeas').split('|').filter((x) => !cfg.rules.includes(x));
  return [el('h1', {}, t('characterHead', name)),
    el('h2', { style: 'margin-top:16px' }, t('rulesHead', name)), el('p', { class: 'hint', style: 'margin-bottom:10px' }, t('rulesHint', name)),
    cfg.rules.length > 0 && el('ul', { class: 'rows', style: 'margin-bottom:12px' }, ...cfg.rules.map((x) => el('li', {}, el('span', {}, x), el('button', { class: 'x', title: t('remove'), 'aria-label': `${t('remove')}: ${x}`, onclick: async () => { await save({ rules: cfg.rules.filter((y) => y !== x) }); render(); } }, icon('x'))))),
    el('form', { class: 'add', onsubmit: async (e) => { e.preventDefault(); const f = e.target.text; const v = f.value; f.value = ''; await addRule(v); $('rule').focus(); } }, el('input', { id: 'rule', type: 'text', name: 'text', maxlength: 200, placeholder: t('ruleNew'), 'aria-label': t('ruleNew') }), el('button', {}, t('add'))),
    ideas.length > 0 && el('div', { class: 'chips' }, ...ideas.map((x) => el('button', { onclick: () => addRule(x) }, x))),
    el('h2', {}, t('traitsHead')), el('p', { class: 'hint', style: 'margin-bottom:10px' }, t('traitsHint')),
    el('div', { class: 'chips' }, ...Object.keys(words).map((id) => el('button', { class: cfg.traitsNow.includes(id) ? 'on' : '', 'aria-pressed': String(cfg.traitsNow.includes(id)), onclick: toggle(id) }, words[id]))),
    el('h2', {}, t('favsHead', name)), ...['music', 'food', 'colour', 'hobby'].map(favourite),
    el('h2', {}, t('actHead')), el('p', { class: 'hint' }, t('actHint', name)),
    el('h2', {}, t('memoryHead', name)), el('p', {}, el('button', { onclick: () => show('notes') }, t('memoryOpen'))),
  ].filter(Boolean);
}

/* ---- general ---- */
let wipe = false;
function generalView() {
  const name = { name: cfg.name };
  return [el('h1', {}, t('stepGeneral')),
    el('div', { class: 'field', style: 'margin-top:16px' }, el('label', { for: 'ui' }, t('language')), el('select', { id: 'ui', onchange: (e) => setLanguage(e.target.value) }, ...[['en', 'English'], ['de', 'Deutsch']].map(([v, n]) => el('option', { value: v, selected: cfg.uiLang === v }, n)))),
    cfg.hands && el('h2', {}, t('handsHead')), cfg.hands && el('p', { class: 'hint' }, t('handsText', name)),
    el('h2', {}, t('safetyHead')), check('guard', 'guard', 'guardHint', name), check('trust', 'trust', 'trustHint', name),
    el('h2', {}, t('chatsHead')), check('keepChats', 'keepChats', 'keepChatsHint'),
    el('p', { style: 'margin-top:12px' }, wipe ? el('span', { class: 'pair', style: 'margin:0' }, el('button', { class: 'red', id: 'wipeYes', onclick: async () => { wipe = false; await pet.call('chats-clear'); extraVoice = t('chatsGone'); render(); } }, t('chatsWipeYes')), el('button', { onclick: () => { wipe = false; render(); } }, t('cancel'))) : el('button', { id: 'wipe', onclick: () => { wipe = true; render(); } }, t('chatsWipe'))),
    el('h2', {}, t('startHead')), check('autostart', 'autostart'), check('walk', 'walk', 'walkHint', name), check('talkKey', 'talkKey', 'talkKeyHint', { hot: `${cfg.mac ? 'Control' : cfg.uiLang === 'de' ? 'Strg' : 'Ctrl'}+${cfg.uiLang === 'de' ? 'Umschalt+Leertaste' : 'Shift+Space'}` }),
  ].filter(Boolean);
}

/* ---- about ---- */
let update = null; // 'wait', 'fail' or { latest, newer }
function aboutView() {
  const line = !update ? '' : update === 'wait' ? t('loading') : update === 'fail' ? t('updateFail') : update.newer ? t('updateFound', { v: update.latest }) : t('upToDate', { v: cfg.version });
  const go = (page) => () => pet.call('open-page', page);
  return [el('h1', {}, `Pixpaw ${cfg.version}`), el('p', { class: 'hint' }, t('aboutText')),
    el('div', { class: 'pair', style: 'margin-top:20px;align-items:center' }, el('button', { id: 'update', disabled: update === 'wait', onclick: async () => { update = 'wait'; render(); update = await pet.call('update').catch(() => 'fail'); render(); } }, t('updateCheck')), el('span', { role: 'status' }, line), update && update.newer && el('button', { class: 'main', onclick: go('release') }, t('updateOpen'))),
    el('p', { class: 'hint', style: 'margin-top:8px' }, t('updateText')),
    el('h2', {}, t('noScreenHead')), el('p', { class: 'hint' }, t('noScreenText')),
    el('div', { class: 'pair', style: 'margin-top:24px' }, el('button', { onclick: () => pet.call('legal') }, t('legal')), el('button', { onclick: () => pet.call('open-data') }, t('removeFolder')), el('button', { onclick: go('issues') }, t('report')), el('button', { onclick: go('code') }, t('sourceCode'))),
  ];
}

/* ---- removing everything ---- */
let gone = null; // { info, ollama, pictures, sure, error }
function removeView() {
  if (!gone) { gone = {}; pet.call('uninstall-info').then((info) => { gone = { info, ollama: info.ours && !info.others.length, pictures: info.pictures }; render(); }); }
  const { info } = gone; const head = el('h1', {}, t('removeHead'));
  if (!info) return [head];
  if (gone.bye) return [head, el('p', { class: 'hint' }, t('removing'))];
  const box = (key, label, hint) => el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: gone[key], onchange: (e) => { gone[key] = e.target.checked; gone.sure = false; render(); } }), el('div', {}, t(label), hint && el('small', {}, hint)));
  return [head, el('p', { class: 'hint' }, t('removeText', { name: cfg.name, models: info.mine.join(', ') || '–' })),
    box('ollama', 'removeOllama', `${t(info.ours ? 'removeOurs' : 'removeOther')}${info.others.length ? ` ${t('removeMore', { list: info.others.slice(0, 6).join(', ') + (info.others.length > 6 ? ' …' : '') })}` : ''}`),
    info.pictures && box('pictures', 'removePictures'),
    !info.possible ? el('p', { class: 'why' }, t('removeMissing')) : gone.sure
      ? el('div', { class: 'why', role: 'alert' }, el('p', {}, t('removeSure', { name: cfg.name })), el('div', { class: 'pair' }, el('button', { onclick: () => { gone.sure = false; render(); } }, t('removeNo')), el('button', { id: 'reallyRemove', class: 'red', onclick: () => { gone.bye = true; render(); pet.call('uninstall', { ollama: gone.ollama, pictures: gone.pictures }).catch((e) => { gone.bye = false; gone.error = plainError(e); render(); }); } }, t('removeYes'))))
      : el('p', { style: 'margin:20px 0' }, el('button', { id: 'removeAll', class: 'red', onclick: () => { gone.sure = true; render(); } }, t('removeGo'))),
    gone.error && el('p', { class: 'why' }, gone.error),
    el('p', { class: 'hint' }, t('removeFile')), el('p', { style: 'margin-top:10px' }, el('button', { onclick: () => pet.call('open-data') }, t('removeFolder')))].filter(Boolean);
}

/* ---- brain ---- */
const choice = (key, label, options) => el('div', { class: 'field' }, el('label', { for: key }, t(label)), el('select', { id: key, onchange: (e) => save({ [key]: typeof options[0][0] === 'number' ? Number(e.target.value) : e.target.value }) }, ...options.map(([v, k]) => el('option', { value: v, selected: cfg[key] === v }, t(k)))));
let taskBrain = null;
function brainView() {
  if (!hw) return [el('h1', {}, t('brainHead')), el('p', { class: 'hint' }, t('searching'))];
  const gb = (n) => (n < 1 ? `${Math.round(n * 1000)} MB` : `${n.toFixed(1).replace('.', cfg.uiLang === 'de' ? ',' : '.')} GB`);
  const others = models.filter((m) => !hw.picks.some((p) => p.id === m));
  return [
    el('h1', {}, t('brainHead')),
    el('p', { class: 'gpu' }, hw.onGpu ? t('gpuFound', { gpu: hw.gpu.name, vram: Math.round(hw.gpu.vramGB) }) : t('gpuNone', { name: cfg.name })),
    el('div', { class: 'brains' }, ...hw.picks.map((p) => el('button', { class: cfg.model === p.id ? 'on' : '', 'aria-pressed': String(cfg.model === p.id), onclick: async () => { await save({ model: p.id }); render(); } },
      el('div', {}, el('b', {}, t(p.kind)), p.kind === 'fastest' && el('em', {}, t('recommended'))), el('code', {}, `${p.id}  ${gb(p.sizeGB)}`), el('span', {}, t(p.kind + 'Text'))))),
    others.length > 0 && el('div', { class: 'field', style: 'grid-template-columns:auto 1fr' }, el('label', { for: 'om' }, t('installedModel')), el('select', { id: 'om', onchange: async (e) => { await save({ model: e.target.value || hw.picks[0].id }); render(); } },
      el('option', { value: '' }, t('none')), ...others.map((m) => el('option', { value: m, selected: cfg.model === m }, m)))),
    ...(setup || !cfg.hands ? [] : [el('h2', {}, t('taskModel')), el('div', { class: 'pair', style: 'align-items:center' }, el('span', {}, (taskBrain && taskBrain.now) || t('taskModelNone')),
      taskBrain && taskBrain.now !== taskBrain.best.id && el('button', { id: 'taskGet', disabled: taskBrain.busy, onclick: async () => { taskBrain.busy = true; render(); try { await pet.call('task-model-get'); } catch (err) { extraVoice = plainError(err); } taskBrain = await pet.call('task-model'); render(); } }, taskBrain.busy ? taskBrain.busy === true ? t('working') : taskBrain.busy : t('taskModelGet', { v: taskBrain.best.id, gb: taskBrain.best.sizeGB })))]),
    ...(setup ? [] : [el('h2', {}, t('answersHead')),
      choice('answers', 'answersLength', [['short', 'lenShort'], ['normal', 'lenNormal'], ['long', 'lenLong']]),
      el('div', { class: 'field' }, el('label', { for: 'creative' }, t('creative')), el('div', { class: 'slide' }, t('creativeLow'), el('input', { id: 'creative', type: 'range', min: 0.1, max: 1.2, step: 0.1, value: cfg.creative, onchange: (e) => save({ creative: Number(e.target.value) }) }), t('creativeHigh'))),
      choice('memory', 'memoryLength', [[12, 'memShort'], [24, 'memNormal'], [48, 'memLong']]),
      el('p', { class: 'hint' }, t('memoryHint', { name: cfg.name }))]),
  ].filter(Boolean);
}

/* ---- installing ---- */
function jobRow(id) {
  const j = jobs[id];
  const pct = j.total ? Math.floor(100 * j.done / j.total) : 0;
  const words = { wait: t('wait'), ok: id === 'test' && j.speed ? t('speed', { n: j.speed }) : t('ready'), fail: t('failed'), run: !j.total ? t('working') : pct < 100 ? `${pct} %` : t('installing') };
  const label = t({ engine: 'jobEngine', voice: 'jobVoice', mic: 'jobMic', ollama: 'jobOllama', model: 'jobModel', test: 'jobTest' }[id], { model: cfg.model });
  return el('li', { class: j.status }, el('span', {}, label), j.status === 'run' && j.total ? el('div', { class: 'bar' }, el('i', { style: `width:${pct}%` })) : el('span'), el('span', { class: 'say' }, words[j.status]), j.message && el('p', { class: 'why' }, j.message));
}
function jobView() {
  return [
    el('h1', {}, finished ? t('allDone', { name: cfg.name }) : t('title')),
    finished && el('p', { class: 'hint' }, cfg.micReady && cfg.mic && cfg.hotkey ? t('allDoneText', { name: cfg.name, hot: cfg.hotkey }) : t('allDoneTextNoMic', { name: cfg.name })),
    el('ul', { class: 'jobs' }, ...Object.keys(jobs).map(jobRow)),
  ].filter(Boolean);
}
pet.on('job', ({ job, ...rest }) => {
  if (job === 'task') { if (taskBrain) { taskBrain.busy = `${Math.floor(100 * rest.done / rest.total)} %`; if ($('taskGet')) $('taskGet').textContent = taskBrain.busy; } return; }
  if (jobs && jobs[job]) { jobs[job] = rest; render(); } });

async function finish() {
  stopMeter(); jobs = {}; finished = false;
  for (const id of [cfg.voice && 'engine', cfg.voice && 'voice', cfg.mic && 'mic', 'ollama', 'model', 'test']) if (id) jobs[id] = { status: 'wait' };
  render();
  finished = await pet.call('finish', { model: cfg.model, voice: cfg.voice, mic: cfg.mic });
  cfg = await pet.call('state');
  if (finished) before = { model: cfg.model };
  render();
}

/* ---- frame ---- */
const VIEWS = { pet: petView, look: lookView, character: characterView, voice: voiceView, mic: micView, brain: brainView, general: generalView, about: aboutView, remove: removeView };
const LABELS = { pet: 'stepPet', look: 'stepLook', character: 'stepCharacter', voice: 'stepVoice', mic: 'stepMic', brain: 'stepBrain', general: 'stepGeneral', about: 'stepAbout', remove: 'stepRemove' };
function render() {
  if (!active) return;
  const view = $('view'); const top = view.scrollTop;
  const focus = document.activeElement && document.activeElement.id;
  $('tag').textContent = cfg.name;
  $('lang').textContent = cfg.uiLang === 'de' ? 'English' : 'Deutsch';
  $('tabs').replaceChildren(...steps().map((id, i) => el('button', { id: `tab-${id}`, role: 'tab', 'aria-selected': String(step === i), class: step === i ? 'on' : '', disabled: Boolean(jobs), onclick: () => go(i) }, t(LABELS[id]))));
  view.replaceChildren(...(jobs ? jobView() : VIEWS[steps()[step]]()));
  view.scrollTop = top;
  if (focus && $(focus)) $(focus).focus();
  const failed = jobs && Object.values(jobs).some((j) => j.status === 'fail');
  const missing = !setup && !jobs && !nothingToInstall();
  $('back').textContent = t('back'); $('back').hidden = jobs ? !failed : !setup || step === 0;
  $('next').hidden = jobs ? !failed && !finished : !setup && !missing;
  $('next').disabled = !jobs && setup && at('brain') && !hw;
  $('next').textContent = jobs ? t(finished ? 'close' : 'retry') : !setup ? t('install') : !at('brain') ? t('next') : t('go', { name: cfg.name });
  $('note').textContent = jobs ? '' : extraVoice || (missing ? t('installHint') : setup && at('brain') && !cfg.voice ? t('needVoice', { name: cfg.name }) : '');
  document.querySelector('#settings footer').classList.toggle('none', $('next').hidden && $('back').hidden && !$('note').textContent);
}
function go(i) {
  if (steps()[i] !== 'mic') { stopMeter(); why = null; }
  step = i; extraVoice = null; wipe = false; $('view').scrollTop = 0; render();
  if (at('mic')) startMeter();
  if (at('voice') && !voices) loadVoices();
  if (at('brain') && !setup && cfg.hands && !(taskBrain && taskBrain.busy)) pet.call('task-model').then((x) => { taskBrain = x; render(); }).catch(() => {});
  if (at('brain') && !hw) Promise.all([pet.call('hardware'), pet.call('models').catch(() => [])]).then(async ([h, m]) => {
    hw = h; models = m;
    if (!cfg.model) await save({ model: hw.picks[0].id });
    render();
  });
}
$('back').onclick = () => { if (jobs) { jobs = null; render(); } else go(step - 1); };
$('next').onclick = () => { if (jobs && finished) { jobs = null; finished = false; setup = false; step = 0; show('chat'); window.close(); } else if (jobs || !setup || at('brain')) finish(); else go(step + 1); };
let before = {};
const nothingToInstall = () => cfg.model === before.model && (!cfg.mic || cfg.micReady) && (!cfg.voice || cfg.installed.includes(cfg.voice));
async function setLanguage(next) { cfg.uiLang = next; t = I18n.make(next); if (!cfg.voice) lang = null; await save({ ui: next }); render(); }
$('lang').onclick = () => setLanguage(cfg.uiLang === 'de' ? 'en' : 'de');
pet.on('state', (s) => { if (cfg) { cfg = s; t = I18n.make(cfg.uiLang); if (active && !jobs && !['INPUT', 'SELECT'].includes(document.activeElement.tagName)) render(); } });

const ctx = $('setupPet').getContext('2d');
function frame(now) {
  requestAnimationFrame(frame);
  if (!active || !setup || document.hidden) return;
  const loud = player.loudness();
  const state = { hy: Math.sin(now / 760) > 0.2 ? 1 : 0, blink: now % 3700 < 130, mouth: loud > 0.09 ? 2 : loud > 0.02 ? 1 : 0 };
  if (finished) { state.happy = state.blink = now % 2400 < 900; }
  ctx.clearRect(0, 0, 238, 224); Sprites.paint(ctx, Sprites.draw(cfg.species, cfg, state), 7);
}

return {
  async start(s) { cfg = s; setup = !s.ready; before = { model: s.model }; t = I18n.make(cfg.uiLang); if (!cfg.name) await save({ name: NAMES[cfg.species] }); requestAnimationFrame(frame); },
  busy: () => setup,
  open(tab, reason) { active = true; if (jobs) { render(); return; } why = reason || null; heard = ''; gone = null; go(tab ? Math.max(0, steps().indexOf(tab)) : Math.min(step, steps().length - 1)); },
  close() { active = false; stopMeter(); sounding = null; player.stop(); if (jobs && !Object.values(jobs).some((j) => j.status === 'run')) jobs = null; },
};
})();
