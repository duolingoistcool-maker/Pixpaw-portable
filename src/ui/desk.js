// The pet on the desktop. Only the pet, its bubble and its text field catch
// the mouse, everything else goes through to the windows behind.
const recorder = new Recorder();
let cfg; let t; let chatId = 0; let mode = 'idle'; let sounds = []; let playing = false; let ended = true; let own = null;
let card = null; let cardTimer = 0; let hideTimer = 0; let handOn = false; let answer = ''; let dots = 0;

function apply(next) {
  cfg = next; t = I18n.make(cfg.uiLang); document.documentElement.lang = cfg.uiLang; Pet.set(cfg);
  $('body').ariaLabel = `${cfg.name}, ${t(cfg.species)}`;
  button($('mic'), 'mic', t('micButton')); $('mic').hidden = !(cfg.mic && cfg.micReady);
  $('hand').hidden = !cfg.hands; button($('hand'), 'hand', t('handOn')); setMode(mode);
}
const busy = () => pet.signal('desk-busy', !$('bar').hidden || !$('card').hidden || mode !== 'idle');
function setMode(next) {
  mode = next; Pet.mode(next === 'listen' || next === 'think' || next === 'talk' ? next : 'idle');
  const working = next !== 'idle'; button($('send'), working ? 'stop' : 'send', t(working ? 'stopTalk' : 'send'));
  $('hand').classList.toggle('on', handOn); $('hand').ariaPressed = String(handOn); $('input').placeholder = t(handOn ? 'handHint' : 'placeholder', { name: cfg.name }); busy();
}
/* ---- the bubble ---- */
function bubble(text, seconds) {
  clearTimeout(hideTimer); $('text').textContent = text || ''; $('bubble').hidden = !text && !$('lines').childElementCount; $('bubble').scrollTop = 1e6;
  if (seconds) hideTimer = setTimeout(clear, seconds * 1000);
}
function clear() { clearTimeout(hideTimer); $('lines').replaceChildren(); $('text').textContent = ''; $('bubble').hidden = true; }
const reading = () => Math.max(4, ($('text').textContent.length + $('lines').textContent.length) / 12);
function info(text, bad) { $('lines').append(el('p', { class: bad ? 'bad' : '' }, icon(bad ? 'bad' : 'info'), el('span', {}, text))); while ($('lines').childElementCount > 5) $('lines').firstChild.remove(); bubble(answer); }
function setBar(open) { $('bar').hidden = !open; if (open) { pet.signal('desk-focus'); $('input').focus(); } busy(); }

function hush() { chatId++; dots = 0; sounds = []; ended = true; player.stop(); answer = ''; clear(); showCard(null); setMode('idle'); }
function ask(text) {
  const byHand = handOn && cfg.hands; hush();
  handOn = false; setMode('think'); ended = false; bubble('…'); pet.call('chat', chatId, text, byHand);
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
  if (sounds.length) playSounds(); else if (id === chatId || ended) finished();
}
function finished() { setMode('idle'); if (!$('bubble').hidden) bubble(answer.trim(), reading()); }
pet.on('adopt', (id) => { hush(); chatId = id; ended = false; setMode('think'); });
pet.on('thinking', (on) => { if (ended) return; dots = on ? 1 : 0; if (mode !== 'talk') setMode('think'); });
pet.on('reply', (msg) => {
  if (typeof msg.id === 'string') { if (!own || own.id !== msg.id) { hush(); own = { id: msg.id, chat: chatId }; ended = false; } msg.id = own.chat; }
  if (msg.id !== chatId) return;
  if (msg.progress) { bubble(msg.progress); return; }
  if (msg.error) { hush(); info(t(msg.error), true); bubble('', 8); return; }
  if (msg.info) { if ($('text').textContent === '…') answer = ''; info(msg.info, msg.bad); return; }
  if (msg.delta) { answer += msg.delta; if (answer.trim()) bubble(answer.replace(/\*\*|`/g, '').trim()); return; }
  if (msg.wav) { sounds.push(msg.wav); playSounds(); return; }
  if (msg.end) { ended = true; if ($('text').textContent === '…') bubble(''); if (!playing) finished(); }
});

/* ---- cards: a permission, or a question during a task ---- */
function showCard(next) {
  clearTimeout(cardTimer); card = next; $('card').hidden = !next; busy(); if (!next) return;
  if ($('text').textContent === '…') bubble('');
  const b = (label, value, cls) => el('button', { type: 'button', class: cls || '', onclick: () => decide(value) }, label);
  if (next.kind === 'question') {
    $('card').className = 'solid question'; $('cardHead').textContent = next.title; $('cardList').replaceChildren(); $('own').hidden = next.options.length > 0; $('ownText').value = next.preset || '';
    $('cardButtons').replaceChildren(...next.options.map((o, i) => b(o, o, i ? '' : 'main')), b(t('cancel'), null, 'plain'));
    pet.signal('desk-focus'); if (!next.options.length) { $('ownText').focus(); $('ownText').select(); }
  } else {
    const items = next.items || [{ title: next.title, detail: next.detail }]; $('own').hidden = true;
    $('card').className = `solid${next.danger || next.kind ? ' danger' : next.personal ? ' personal' : ''}`;
    $('cardHead').textContent = items.length > 1 ? t('warnMany', { name: cfg.name, n: items.length }) : t('warnText', { name: cfg.name });
    $('cardList').replaceChildren(...items.map((i) => el('li', {}, i.title, i.detail && el('small', {}, i.detail), i.warning && el('small', { class: 'leak' }, i.warning))));
    $('cardButtons').replaceChildren(b(t('allow'), true, 'main'), b(t('deny'), false), !next.kind && !next.danger && !next.personal && b(t('always'), 'always', 'plain') || '');
  }
  cardTimer = setTimeout(() => decide(next.kind === 'question' ? null : false), 180000);
}
function decide(value) {
  if (!card) return;
  const { key, kind } = card;
  if (kind) { showCard(null); setMode('think'); pet.call('task-answer', key, value); return; } // the task goes on
  hush(); ended = false; setMode('think'); bubble('…'); pet.call('answer', chatId, key, Boolean(value), value === 'always');
}
$('own').onsubmit = (e) => { e.preventDefault(); const v = $('ownText').value.trim(); if (v) decide(v); };
pet.on('confirm', showCard);
pet.on('ask', (next) => { if (next || (card && card.kind)) showCard(next); });

/* ---- speaking and writing ---- */
async function listen() {
  if (recorder.cancel) { recorder.cancel(); return; }
  if (!cfg.mic || !cfg.micReady) { pet.signal('open-view', 'settings', 'mic'); return; }
  hush(); pet.signal('stop'); let result;
  try { result = await recorder.record({ id: cfg.micId, label: cfg.micLabel }, (rms) => { $('meter').firstElementChild.style.width = `${levelPercent(rms)}%`; }, () => { $('meter').hidden = false; $('mic').classList.add('on'); setMode('listen'); bubble(t('listening')); }); } catch { result = { problem: 'denied' }; }
  $('mic').classList.remove('on'); $('meter').hidden = true; clear();
  const fail = (kind, error) => { setMode('idle'); pet.signal('open-view', 'settings', 'mic', { kind, error }); };
  if (result.problem === 'cancelled') { setMode('idle'); return; }
  if (result.problem) { fail(result.problem); return; }
  setMode('think'); bubble('…'); const id = chatId;
  const heard = await pet.call('hear', result.wav).catch((err) => ({ error: err.message }));
  if (id !== chatId) return;
  if (heard.error) fail('failed', heard.error); else if (heard.text) ask(heard.text); else fail('nothing');
}
pet.on('talk-key', listen); $('mic').onclick = listen;
$('hand').onclick = () => { handOn = !handOn; setMode(mode); $('input').focus(); };
$('bar').onsubmit = (e) => { e.preventDefault(); const v = $('input').value.trim(); if (!v) { if (mode !== 'idle') { hush(); pet.signal('stop'); } return; } $('input').value = ''; ask(v); };
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (recorder.cancel) recorder.cancel(); else if (card) decide(card.kind === 'question' ? null : false); else if (mode !== 'idle') { hush(); pet.signal('stop'); } else setBar(false); });
const picture = (file) => { if (!file) return; const r = new FileReader(); r.onload = () => { const q = $('input').value.trim(); $('input').value = ''; hush(); setMode('think'); ended = false; bubble('…'); pet.call('picture', chatId, r.result, q); }; r.readAsDataURL(file); };
addEventListener('dragover', (e) => { e.preventDefault(); if ([...e.dataTransfer.types].includes('Files') && mode === 'idle') bubble(t('dropHint'), 2); });
addEventListener('drop', (e) => { e.preventDefault(); picture(e.dataTransfer.files[0]); });
addEventListener('paste', (e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); picture(f); } });

/* ---- mouse ---- */
let solid = false; let press = null;
function hit(e) { const over = Boolean(press) || Pet.onPet(e) || Boolean(e.target.closest && e.target.closest('.solid')); if (over !== solid) { solid = over; pet.signal('hit', solid); } }
addEventListener('mousemove', (e) => { if (!cfg) return; hit(e); if (press && !press.drag && Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) { press.drag = true; pet.signal('drag', true); } });
$('body').addEventListener('pointerdown', (e) => { if (e.button === 0 && Pet.onPet(e)) { press = { x: e.screenX, y: e.screenY }; $('body').setPointerCapture(e.pointerId); } });
const release = () => { if (!press) return; if (press.drag) pet.signal('drag', false); else { Pet.awake(); setBar($('bar').hidden); } press = null; };
$('body').addEventListener('pointerup', release); $('body').addEventListener('pointercancel', release); $('body').addEventListener('dblclick', () => Pet.pat());
document.addEventListener('mouseleave', () => { if (!press && solid) { solid = false; pet.signal('hit', false); } });
addEventListener('contextmenu', (e) => { e.preventDefault(); pet.signal('desk-menu'); });

pet.on('hush', hush); pet.on('state', apply); pet.on('feel', (w) => Pet.feel(w)); pet.on('trick', (n) => Pet.trick(n)); pet.on('walk', (d) => Pet.walk(d));
setInterval(() => { if (dots && $('card').hidden) { dots = dots % 3 + 1; if (!answer.trim()) bubble('.'.repeat(dots)); } }, 450);
pet.call('state').then(apply);
