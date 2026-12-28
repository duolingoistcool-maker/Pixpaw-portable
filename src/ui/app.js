// The window: pages, conversations and everything around the chat.
const recorder = new Recorder();
let cfg; let t; let view = 'chat';
let chatId = 0; let mode = 'idle'; let answerBox = null; let sounds = []; let playing = false; let ended = true;
let own = null; let card = null; let cardTimer = 0; let picture = null; let chatList = { list: [], current: null };

/* ---- pages ---- */
const PAGES = [['chat', 'viewChat', 'chat'], ['notes', 'viewNotes', 'notes'], ['commands', 'viewCommands', 'commands']];
function show(next, ...args) {
  if (Settings.busy()) next = 'settings';
  if (view === 'settings' && next !== 'settings') Settings.close();
  view = next;
  document.body.classList.toggle('first', Settings.busy());
  for (const id of ['chat', 'notes', 'commands', 'settings']) $(id).hidden = id !== view;
  drawSide();
  if (view === 'settings') Settings.open(...args); else if (view === 'notes') openDesk(); else if (view === 'commands') drawCommands(); else $('input').focus();
}

function drawSide() {
  button($('new'), 'chat', t('newChat')); $('new').append(t('newChat'));
  $('pages').replaceChildren(...PAGES.map(([id, text, name]) => el('button', { class: `page${view === id ? ' on' : ''}`, 'aria-current': view === id ? 'page' : null, onclick: () => show(id) }, icon(name), t(text))));
  $('toSettings').className = `page${view === 'settings' ? ' on' : ''}`; $('toSettings').replaceChildren(icon('gear'), t('settings'));
  $('recentHead').textContent = t('recent'); $('recentHead').hidden = !chatList.list.length;
  const top = $('recent').scrollTop;
  $('recent').replaceChildren(...chatList.list.map((c) => el('li', { class: c.id === chatList.current ? 'on' : '' },
    el('button', { title: c.title, onclick: () => openChat(c.id) }, c.title),
    el('button', { class: 'x', title: t('deleteChat'), 'aria-label': `${t('deleteChat')}: ${c.title}`, onclick: async () => { const here = c.id === chatList.current; await pet.call('chat-remove', c.id); if (here) fill([]); } }, icon('x')))));
  $('recent').scrollTop = top;
}

/* ---- the conversation ---- */
// Bold, code and code blocks. Everything goes in as text, never as HTML.
function rich(box, text) {
  const out = [];
  text.split(/```(?:\w*\n)?/).forEach((part, i) => {
    if (i % 2) { out.push(el('pre', {}, part.replace(/\n$/, ''))); return; }
    for (const m of part.matchAll(/`([^`\n]+)`|\*\*([^*\n]+)\*\*|((?:(?!`[^`\n]+`|\*\*[^*\n]+\*\*)[\s\S])+)/g)) out.push(m[1] ? el('code', {}, m[1]) : m[2] ? el('b', {}, m[2]) : m[3]);
  });
  box.replaceChildren(...out);
}
const log = $('log');
const atEnd = () => log.scrollHeight - log.scrollTop - log.clientHeight < 90;
function add(node) { const stay = atEnd(); log.append(node); setEmpty(false); if (stay) log.scrollTop = 1e7; return node; }
function setEmpty(yes) { $('chat').classList.toggle('empty', yes); Pet.size(yes); }
function bubble(role, text, { image, hidden } = {}) {
  const words = el('div', { class: 'words' }); rich(words, text);
  const box = el('article', { class: `msg ${role}${hidden ? ' hidden-text' : ''}`, 'aria-label': role === 'user' ? t('you') : cfg.name }, image && el('img', { src: image, alt: t('aPicture') }), words);
  box.words = words; box.raw = text;
  if (role === 'pet') box.append(el('button', { class: 'copy plain', onclick: async (e) => { const b = e.currentTarget; await navigator.clipboard.writeText(box.raw.trim()).catch(() => {}); b.textContent = t('copiedShort'); setTimeout(() => { b.textContent = t('copy'); }, 1500); } }, t('copy')));
  return add(box);
}
// "i Opened Chrome"
const infoLine = (text, bad) => add(el('p', { class: `info${bad ? ' bad' : ''}` }, icon(bad ? 'bad' : 'info'), el('span', {}, text)));
function fill(messages) {
  log.replaceChildren(); answerBox = null;
  for (const m of messages) if (m.role === 'info') infoLine(m.text, m.bad); else bubble(m.role === 'user' ? 'user' : 'pet', m.text, m);
  setEmpty(!messages.length); log.scrollTop = 1e7;
}
async function openChat(id) { hush(); fill(await pet.call('chat-open', id)); show('chat'); }
async function newChat() { hush(); await pet.call('chat-new'); fill([]); show('chat'); }

function setMode(next) {
  mode = next; Pet.mode(next);
  const busy = next !== 'idle';
  button($('send'), busy ? 'stop' : 'send', t(busy ? 'stopTalk' : 'send'));
}
function status(text) {
  let line = $('status');
  if (!text) { if (line) line.remove(); return; }
  if (!line) line = add(el('p', { id: 'status', role: 'status' }));
  line.textContent = text; log.append(line); log.scrollTop = 1e7;
}
function hush() {
  chatId++; sounds = []; ended = true; player.stop(); answerBox = null; status(''); setMode('idle'); showCard(null);
}
function stop() { hush(); pet.signal('stop'); }

function ask(text, image) {
  hush();
  bubble('user', text || t('aPicture'), { image });
  setMode('think'); ended = false; status(t('thinking', { name: cfg.name }));
  if (image) pet.call('picture', chatId, image, text); else pet.call('chat', chatId, text);
}

async function playSounds() {
  if (playing) return;
  playing = true; const id = chatId;
  while (id === chatId) {
    const wav = sounds.shift();
    if (!wav) { if (ended) break; await new Promise((r) => setTimeout(r, 40)); continue; }
    if (cfg.muted) continue;
    setMode('talk'); await player.play(wav, { pitch: cfg.pitch, volume: cfg.volume }).catch(() => {});
  }
  playing = false;
  // A newer answer may have started, or even ended, while the old sound was fading out.
  if (sounds.length) playSounds(); else if (id === chatId || ended) setMode('idle');
}

pet.on('reply', (msg) => {
  // A reminder starts an answer on its own.
  if (typeof msg.id === 'string') {
    if (!own || own.id !== msg.id) { hush(); own = { id: msg.id, chat: chatId }; ended = false; }
    msg.id = own.chat;
  }
  if (msg.id !== chatId) return;
  if (msg.progress) { status(msg.progress); return; }
  if (msg.error) { hush(); infoLine(t(msg.error), true); return; }
  if (msg.info) { status(''); answerBox = null; infoLine(msg.info, msg.bad); return; }
  if (msg.delta) {
    if (!answerBox && !msg.delta.trim()) return;
    status(''); const stay = atEnd();
    if (!answerBox) answerBox = bubble('pet', '');
    answerBox.raw += msg.delta; rich(answerBox.words, answerBox.raw.trim()); if (stay) log.scrollTop = 1e7;
    return;
  }
  if (msg.wav) { sounds.push(msg.wav); playSounds(); return; }
  if (msg.written) { status(''); return; }
  if (msg.end) { ended = true; if (!playing) setMode('idle'); }
});

/* ---- the permission card ---- */
function showCard(next) {
  clearTimeout(cardTimer); card = next;
  $('card').hidden = !next; $('bar').hidden = Boolean(next);
  if (!next) return;
  if (view !== 'chat') show('chat');
  setEmpty(false); $('card').className = next.danger ? 'danger' : next.personal ? 'personal' : '';
  const many = next.items.length > 1;
  $('cardHead').textContent = `${next.personal && !next.danger ? `${t('personalHead')}: ` : ''}${many ? t('warnMany', { name: cfg.name, n: next.items.length }) : t('warnText', { name: cfg.name })}`;
  $('cardList').className = many ? 'many' : '';
  $('cardList').replaceChildren(...next.items.map((i) => el('li', {}, i.title, i.detail && el('small', {}, i.detail), i.warning && el('small', { class: 'leak' }, i.warning))));
  $('always').hidden = next.danger || next.personal;
  log.scrollTop = 1e7; $('allow').focus();
  cardTimer = setTimeout(() => decide(false), 120000);
}
function decide(yes, always) {
  if (!card) return;
  const { key } = card;
  hush(); ended = false; setMode('think');
  pet.call('answer', chatId, key, yes, always);
}
$('allow').onclick = () => decide(true);
$('deny').onclick = () => decide(false);
$('always').onclick = () => decide(true, true);
pet.on('confirm', showCard);

/* ---- writing ---- */
const input = $('input');
const grow = () => { input.style.height = 'auto'; input.style.height = `${Math.min(150, input.scrollHeight)}px`; };
input.oninput = grow;
input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } };
function submit() {
  const text = input.value.trim();
  if (!text && !picture) return;
  const image = picture; setPicture(null); input.value = ''; grow(); ask(text, image);
}
$('bar').onsubmit = (e) => { e.preventDefault(); if (mode !== 'idle' && !input.value.trim()) stop(); else submit(); };

/* ---- pictures: choose, drop or paste them ---- */
function setPicture(url, name = '') {
  picture = url; $('attached').hidden = !url;
  if (url) { $('attached').querySelector('img').src = url; $('attached').querySelector('span').textContent = name || t('aPicture'); input.focus(); }
}
function readPicture(file) {
  if (!file) return;
  const reader = new FileReader(); reader.onload = () => { if (view !== 'chat') show('chat'); setPicture(reader.result, file.name); }; reader.readAsDataURL(file);
}
$('attached').querySelector('button').onclick = () => setPicture(null);
$('attach').onclick = () => $('file').click();
$('file').onchange = (e) => { readPicture(e.target.files[0]); e.target.value = ''; };
let dropTimer = 0;
addEventListener('dragover', (e) => { e.preventDefault(); if (!cfg.ready || ![...e.dataTransfer.types].includes('Files')) return; if (view !== 'chat') show('chat'); $('drop').hidden = false; clearTimeout(dropTimer); dropTimer = setTimeout(() => { $('drop').hidden = true; }, 250); });
addEventListener('drop', (e) => { e.preventDefault(); $('drop').hidden = true; if (cfg.ready) readPicture(e.dataTransfer.files[0]); });
addEventListener('paste', (e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f && cfg.ready && view === 'chat') { e.preventDefault(); readPicture(f); } });

/* ---- speaking ---- */
function deaf(kind, error) { setMode('idle'); status(''); show('settings', 'mic', { kind, error }); }
async function listen() {
  if (recorder.cancel) { recorder.cancel(); return; }
  if (!cfg.mic || !cfg.micReady) { show('settings', 'mic'); return; }
  stop(); if (view !== 'chat') show('chat');
  let result;
  try {
    // "I am listening" only appears once the microphone is on, or the first word is lost.
    result = await recorder.record({ id: cfg.micId, label: cfg.micLabel }, (rms) => { $('meter').firstElementChild.style.width = `${levelPercent(rms)}%`; }, () => { $('meter').hidden = false; $('mic').classList.add('on'); input.placeholder = t('listening'); setMode('listen'); });
  } catch { result = { problem: 'denied' }; }
  $('mic').classList.remove('on'); $('meter').hidden = true; input.placeholder = t('placeholder', { name: cfg.name });
  if (result.problem === 'cancelled') { setMode('idle'); return; }
  if (result.problem) { deaf(result.problem); return; }
  setMode('think'); status(t('understanding'));
  const id = chatId;
  const heard = await pet.call('hear', result.wav).catch((err) => ({ error: err.message }));
  if (id !== chatId) return;
  if (heard.error) deaf('failed', heard.error); else if (heard.text) ask(heard.text); else deaf('nothing');
}
$('mic').onclick = listen;
pet.on('talk-key', listen);
$('sound').onclick = () => { if (!cfg.muted) player.stop(); pet.call('save', { muted: !cfg.muted }); };
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (recorder.cancel) recorder.cancel(); else if (card) decide(false); else if (mode !== 'idle') stop(); });

/* ---- notes, reminders, memory ---- */
let desk = null; let deskTimer = 0;
const when = (at) => { const d = new Date(at); const l = cfg.uiLang === 'de' ? 'de-DE' : 'en-GB'; const time = d.toLocaleTimeString(l, { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString(l, { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`; };
async function openDesk() { desk = await pet.call('desk'); drawDesk(); }
function drawDesk() {
  const drop = (kind, i, value, label) => el('button', { class: 'x', title: t('remove'), 'aria-label': `${t('remove')}: ${label}`, onclick: async () => { desk = await pet.call('desk-remove', kind, i, value); drawDesk(); } }, icon('x'));
  const list = (kind, rows, empty) => (rows.length ? el('ul', { class: 'rows' }, ...rows.map(([text, value, extra], i) => el('li', {}, extra && el('time', {}, extra), el('span', {}, text), drop(kind, i, value, text)))) : el('p', { class: 'hint' }, empty));
  const form = (kind, holder, more) => el('form', { class: 'add', onsubmit: async (e) => { e.preventDefault(); const f = e.target; desk = await pet.call('desk-add', kind, f.text.value, f.minutes && f.minutes.value); drawDesk(); $('notes').querySelector(`[data-add="${kind}"]`).focus(); } }, el('input', { type: 'text', name: 'text', maxlength: 500, placeholder: holder, 'aria-label': holder, 'data-add': kind }), more, el('button', {}, t('add')));
  $('notes').replaceChildren(el('div', { class: 'inner' }, el('h1', {}, t('notesPage')),
    el('h2', {}, t('reminders')), form('reminder', t('remindMe'), el('label', { class: 'mins' }, t('inTime'), el('input', { type: 'number', name: 'minutes', min: 1, max: 525600, value: 10 }), t('minutes'))),
    list('reminder', desk.reminders.map((r) => [r.text || 'Timer', r.at, when(r.at)]), t('noTimers')),
    el('h2', {}, t('notesHead')), form('note', t('newNote')), list('note', desk.notes.map((n) => [n, n]), t('noNotes')),
    el('h2', {}, t('memoryHead', { name: cfg.name })), form('fact', t('newFact')), list('fact', desk.facts.map((f) => [f, f]), t('noFacts'))));
}
pet.on('desk', () => { if (view !== 'notes') return; clearTimeout(deskTimer); deskTimer = setTimeout(openDesk, 50); });

/* ---- commands ---- */
let commands = null;
async function drawCommands() {
  if (!commands) commands = await pet.call('commands');
  $('commands').replaceChildren(el('div', { class: 'inner' }, el('h1', {}, t('cmdHead', { name: cfg.name })), el('p', { class: 'hint' }, t('cmdHint')),
    ...Object.entries(t('groups')).flatMap(([g, title]) => [el('h2', {}, title), el('div', { class: 'chips' }, ...commands.filter((c) => c.group === g).map((c) => el('button', { onclick: () => use(c.ex[cfg.uiLang]) }, c.ex[cfg.uiLang])))])));
}
// Puts the words into the text field. Nothing happens before the user sends them.
function use(text) { show('chat'); input.value = text; grow(); input.focus(); input.select(); }

/* ---- everything that depends on the settings ---- */
function drawChat() {
  $('body').ariaLabel = `${cfg.name}, ${t(cfg.species)}`;
  input.placeholder = t('placeholder', { name: cfg.name }); input.ariaLabel = input.placeholder;
  button($('attach'), 'picture', t('addPicture')); button($('mic'), 'mic', t('micButton')); button($('sound'), cfg.muted ? 'quiet' : 'loud', t(cfg.muted ? 'unmute' : 'mute'));
  $('sound').hidden = !cfg.voice; $('sound').ariaPressed = String(cfg.muted);
  setMode(mode);
  $('allow').textContent = t('allow'); $('deny').textContent = t('deny'); $('always').textContent = t('always');
  $('attached').querySelector('button').textContent = t('remove'); $('drop').textContent = t('dropHint');
  $('hello').textContent = t('hello', { name: cfg.name });
  $('ideas').replaceChildren(...t('ideas').split('|').map((s) => el('button', { onclick: () => use(s) }, s)));
  $('notice').hidden = !cfg.oldVoice || Boolean(cfg.voice);
  $('notice').replaceChildren(el('span', {}, t('nowEnglish')), el('button', { onclick: () => show('settings', 'voice') }, t('chooseVoice')), el('button', { onclick: () => pet.call('save', { voice: cfg.oldVoice }) }, t('keepVoice')), el('button', { class: 'plain', onclick: () => pet.call('save', { oldVoice: null }) }, t('noVoice')));
  const c = $('mark').getContext('2d'); c.clearRect(0, 0, 64, 60); Sprites.paint(c, Sprites.draw(cfg.species, cfg, {}), 2);
}
function apply(next) {
  const was = cfg; cfg = next; t = I18n.make(cfg.uiLang); document.documentElement.lang = cfg.uiLang;
  Pet.set(cfg); drawChat(); drawSide();
  if (was && was.uiLang !== cfg.uiLang) { if (view === 'notes') openDesk(); if (view === 'commands') drawCommands(); }
  // The setup has just finished: Settings shows it and then opens the chat.
}
$('new').onclick = newChat; $('toSettings').onclick = () => show('settings');
pet.on('hush', hush);
pet.on('state', apply);
pet.on('feel', (what) => Pet.feel(what));
pet.on('trick', (name) => Pet.trick(name));
pet.on('view', (next, ...args) => show(next, ...args));
pet.on('chats', (next) => { const gone = chatList.current && !next.current; chatList = next; drawSide(); if (gone && $('log').childElementCount) fill([]); });

Promise.all([pet.call('state'), pet.call('chats')]).then(async ([s, c]) => {
  chatList = c; apply(s); await Settings.start(s);
  if (chatList.current) fill(await pet.call('chat-open', chatList.current));
  show('chat'); pet.signal('loaded');
});
