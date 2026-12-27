const $ = (id) => document.getElementById(id);
const canvas = $('body'); const ctx = canvas.getContext('2d'); const fx = $('fx').getContext('2d');
const player = new Player(); const recorder = new Recorder();

let cfg; let t; let pixels = [];
let mode = 'idle'; // idle, listen, think, talk
let chatId = 0; let queue = []; let playing = false; let ended = true; let hideTimer = 0;
let hearts = []; let happyUntil = 0; let lastUse = Date.now(); let blinkAt = 0; let tailAt = 0;
let own = null; let card = null; let cardTimer = 0; let look = { x: 0, y: 0 }; let anim = null; let nextAnim = 0; let napUntil = 0;

function apply(next) {
  cfg = next; t = I18n.make(cfg.uiLang);
  canvas.width = Sprites.W * cfg.scale; canvas.height = Sprites.H * cfg.scale;
  // What is left of the window above the pet.
  document.body.style.setProperty('--room', $('card').hidden ? '190px' : '70px');
  $('input').placeholder = t('placeholder', { name: cfg.name });
  $('mic').hidden = !(cfg.mic && cfg.micReady);
  $('mic').title = t('micButton'); $('mic').ariaLabel = t('micButton'); $('send').title = t('send'); $('send').ariaLabel = t('send');
  $('allow').textContent = t('allow'); $('deny').textContent = t('deny'); $('always').textContent = t('always');
  for (const b of $('tools').children) { b.title = t(b.dataset.tip); b.ariaLabel = b.title; }
}

function say(text, seconds) {
  clearTimeout(hideTimer);
  $('bubble').hidden = !text; $('text').textContent = text || '';
  $('text').scrollTop = 1e6;
  if (seconds) hideTimer = setTimeout(() => { $('bubble').hidden = true; }, seconds * 1000);
}

function setBar(open) {
  $('bar').hidden = !open; $('tools').hidden = !open;
  if (open) { pet.signal('typing'); $('input').focus(); }
}

/* ---- conversation ---- */
function hush() {
  chatId++; queue = []; ended = true; player.stop(); mode = 'idle'; showCard(null);
}

/* ---- the permission card ---- */
function showCard(next) {
  clearTimeout(cardTimer); card = next;
  $('card').hidden = !next;
  document.body.style.setProperty('--room', next ? '70px' : '190px');
  if (!next) return;
  $('card').className = `solid${next.danger ? ' danger' : next.personal ? ' personal' : ''}`;
  const many = next.items.length > 1;
  $('cardHead').textContent = `${next.personal && !next.danger ? t('personalHead') : t('warn')}: ${many ? t('warnMany', { name: cfg.name, n: next.items.length }) : t('warnText', { name: cfg.name })}`;
  $('cardList').className = many ? 'many' : '';
  $('cardList').replaceChildren(...next.items.map((i) => { const li = document.createElement('li'); li.textContent = i.title; if (i.detail) { const d = document.createElement('small'); d.textContent = i.detail; li.append(d); } if (i.warning) { const d = document.createElement('small'); d.className = 'leak'; d.textContent = i.warning; li.append(d); } return li; }));
  $('always').hidden = next.danger || next.personal;
  cardTimer = setTimeout(() => decide(false), 60000);
}
function decide(yes, always) {
  if (!card) return;
  const { key } = card;
  hush(); say(''); ended = false; lastUse = Date.now();
  if (yes) startAnim('nod');
  pet.call('answer', chatId, key, yes, always);
}
$('allow').onclick = () => decide(true);
$('deny').onclick = () => decide(false);
$('always').onclick = () => decide(true, true);
pet.on('confirm', showCard);

function ask(text) {
  hush();
  mode = 'think'; ended = false; lastUse = Date.now(); napUntil = 0;
  say(t('thinking'));
  pet.call('chat', chatId, text);
}

const readingTime = (text) => Math.max(2.5, text.length / 14);

async function playQueue() {
  if (playing) return;
  playing = true;
  const id = chatId; let shown = '';
  while (id === chatId) {
    const part = queue.shift();
    if (!part) {
      if (ended) break;
      await new Promise((r) => setTimeout(r, 30));
      continue;
    }
    mode = 'talk'; shown = shown ? shown + ' ' + part.text : part.text;
    say(shown);
    if (part.wav && !cfg.muted) await player.play(part.wav, { pitch: cfg.pitch, volume: cfg.volume }).catch(() => {});
    else await new Promise((r) => setTimeout(r, readingTime(part.text) * 500));
  }
  playing = false;
  if (id === chatId) { mode = 'idle'; lastUse = Date.now(); if (shown) say(shown, readingTime(shown)); } else if (queue.length) playQueue();
}

pet.on('reply', (msg) => {
  // The pet can also start on its own, for example when a timer ends.
  if (typeof msg.id === 'string') {
    if (!own || own.id !== msg.id) { hush(); own = { id: msg.id, chat: chatId }; ended = false; }
    msg.id = own.chat;
  }
  if (msg.id !== chatId) return;
  if (msg.progress) { mode = 'load'; say(msg.progress); return; }
  if (msg.error) { hush(); say(t(msg.error), 6); return; }
  if (msg.end) { ended = true; if (!playing) { mode = 'idle'; if (!queue.length) say(''); } return; }
  queue.push(msg); playQueue();
});

// If hearing fails, the microphone page opens by itself and says why.
function deaf(kind, error) {
  mode = 'idle'; say(t(kind === 'denied' ? 'noMic' : 'nothing'), 6);
  pet.signal('open-settings', 'mic', { kind, error });
}
async function listen() {
  if (recorder.cancel) { recorder.cancel(); return; }
  if (!cfg.mic || !cfg.micReady) { pet.signal('open-settings', 'mic'); return; }
  hush(); pet.signal('stop');
  // "I am listening" only appears once the microphone is on, or the first word is lost.
  lastUse = Date.now(); napUntil = 0; say('…');
  let result;
  try {
    result = await recorder.record({ id: cfg.micId, label: cfg.micLabel }, (rms) => { $('meter').firstChild.style.width = `${levelPercent(rms)}%`; }, () => { $('meter').hidden = false; $('mic').classList.add('on'); mode = 'listen'; say(t('listening')); });
  } catch { result = { problem: 'denied' }; }
  $('mic').classList.remove('on'); $('meter').hidden = true;
  if (result.problem === 'cancelled') { mode = 'idle'; say(''); return; }
  if (result.problem) { deaf(result.problem); return; }
  mode = 'think'; say(t('thinking'));
  const id = chatId;
  const heard = await pet.call('hear', result.wav).catch((err) => ({ error: err.message }));
  if (id !== chatId) return;
  if (heard.error) deaf('failed', heard.error); else if (heard.text) ask(heard.text); else deaf('nothing');
}

pet.on('talk-key', listen);
pet.on('hush', () => { hush(); say(''); });
pet.on('state', apply);
$('mic').onclick = listen;
$('bar').onsubmit = (e) => {
  e.preventDefault();
  const text = $('input').value.trim();
  if (!text) return;
  $('input').value = ''; ask(text);
};
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (recorder.cancel) recorder.cancel();
  else if (mode !== 'idle') { hush(); say(''); pet.signal('stop'); } else setBar(false);
});

/* ---- changing the pet right on the screen ---- */
const resize = (by) => { const scale = Math.max(2, Math.min(10, cfg.scale + by)); if (scale !== cfg.scale) pet.call('save', { scale }); };
const TOOLS = [
  ['grow', 'M2 5h8v2H2zM5 2h2v3H5zM5 7h2v3H5z', () => resize(1)],
  ['shrink', 'M2 5h8v2H2z', () => resize(-1)],
];
$('tools').append(...TOOLS.map(([tip, d, run]) => {
  const b = document.createElement('button'); b.dataset.tip = tip; b.onclick = () => { lastUse = Date.now(); run(); };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 12 12'); svg.setAttribute('shape-rendering', 'crispEdges');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d); path.setAttribute('fill-rule', 'evenodd'); svg.append(path); b.append(svg);
  return b;
}));
/* ---- pictures: drop them on the pet or paste them ---- */
function showPicture(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const question = $('input').value.trim(); $('input').value = '';
    hush(); mode = 'think'; ended = false; lastUse = Date.now(); napUntil = 0; say(t('thinking'));
    pet.call('picture', chatId, reader.result, question);
  };
  reader.readAsDataURL(file);
}
let dragging = 0;
addEventListener('dragover', (e) => { e.preventDefault(); if (Date.now() - dragging > 1500) say(t('dropHint'), 2); dragging = Date.now(); });
addEventListener('drop', (e) => { e.preventDefault(); dragging = 0; showPicture(e.dataTransfer.files[0]); });
addEventListener('paste', (e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); showPicture(f); } });

let wheelAt = 0;
addEventListener('wheel', (e) => { if (onPet(e) && performance.now() - wheelAt > 110) { wheelAt = performance.now(); resize(e.deltaY < 0 ? 1 : -1); } });

/* ---- mouse: only the pet itself catches clicks, the rest goes through ---- */
let solid = false; let press = null; let pokes = [];
function onPet(e) {
  const r = canvas.getBoundingClientRect();
  const row = pixels[Math.floor((e.clientY - r.top) / cfg.scale)];
  return Boolean(row && row[Math.floor((e.clientX - r.left) / cfg.scale)]);
}
function hit(e) {
  const over = Boolean(press) || onPet(e) || Boolean(e.target.closest && e.target.closest('.solid'));
  if (over !== solid) { solid = over; pet.signal('hit', solid); }
}
let strokes = 0; let lastX = 0; let lastDir = 0;
addEventListener('mousemove', (e) => {
  if (!cfg) return;
  hit(e);
  if (press) {
    // Back and forth quickly while it is carried makes it dizzy.
    const way = Math.sign(e.movementX); if (Math.abs(e.movementX) > 6 && way !== press.way) { press.way = way; press.turns = (press.turns || 0) + 1; }
    if (!press.drag && Math.hypot(e.screenX - press.x, e.screenY - press.y) > 4) { press.drag = true; pet.signal('drag', true); } return; }
  // Going back and forth over the pet is petting.
  if (onPet(e)) {
    const dir = Math.sign(e.clientX - lastX);
    if (dir && dir !== lastDir) { lastDir = dir; if (++strokes >= 4) { strokes = 0; love(); } }
  } else strokes = 0;
  lastX = e.clientX;
});
canvas.addEventListener('pointerdown', (e) => { if (e.button === 0 && onPet(e)) { press = { x: e.screenX, y: e.screenY }; canvas.setPointerCapture(e.pointerId); } });
const release = () => {
  if (!press) return;
  if (press.drag) { pet.signal('drag', false); if (press.turns >= 7) { startAnim('dizzy'); pet.signal('touch', 'dizzy'); } else startAnim('land'); } else {
    pokes = pokes.filter((p) => Date.now() - p < 2500); pokes.push(Date.now());
    if (pokes.length >= 6) { pokes = []; startAnim('shake'); pet.signal('touch', 'poke'); press = null; return; }
    lastUse = Date.now(); setBar($('bar').hidden); }
  press = null;
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
addEventListener('contextmenu', (e) => { e.preventDefault(); pet.signal('menu'); });
document.addEventListener('mouseleave', () => { if (!press && solid) { solid = false; pet.signal('hit', false); } });

let lastStroke = 0;
const sulking = () => cfg.sulkUntil > Date.now();
function burst(n) { for (let i = 0; i < n; i++) hearts.push({ x: 100 + (Math.random() - 0.5) * 120, y: 60 + Math.random() * 50, born: performance.now() + i * 130 }); }
// What the pet shows when it is praised, insulted or comforted.
pet.on('feel', (what) => {
  lastUse = Date.now(); napUntil = 0; happyUntil = 0;
  if (what === 'praise' || what === 'forgive') { startAnim('love'); burst(what === 'praise' ? 12 : 7); } else if (what === 'thanks' || what === 'sorry') { startAnim('nod'); burst(2); } else if (what === 'hurt') startAnim('cry'); else if (what === 'worse') startAnim('rage'); else if (what === 'refuse') startAnim('shake'); else if (what === 'almost') startAnim('tilt');
});
function love() {
  if (Date.now() - lastStroke > 4000) { lastStroke = Date.now(); pet.signal('touch', 'stroke'); }
  if (sulking()) { startAnim('shake'); return; }
  happyUntil = Date.now() + 1800; napUntil = 0; lastUse = Date.now();
  if (!cfg.muted) player.chirp(cfg.species, cfg.volume);
  burst(3);
}

// The eyes look at the mouse, in steps of one pixel.
pet.on('cursor', ({ x, y }, follow) => {
  // Files that are dragged over the window send no mouse events, so check here too.
  if (cfg && !press) { const el = document.elementFromPoint(x, y); hit({ clientX: x, clientY: y, target: el || document.body }); }
  if (!follow) { look = { x: 0, y: 0 }; return; }
  const r = $('pet').getBoundingClientRect(); const u = cfg ? cfg.scale : 5;
  const dx = x - (r.left + r.width / 2); const dy = y - (r.top + r.height * 0.45);
  const near = 5 * u;
  look = { x: Math.abs(dx) < near ? 0 : Math.sign(dx), y: Math.abs(dy) < near ? 0 : Math.sign(dy) };
});

/* ---- idle animations ----
   Each gets a = 0..1 and returns pose (for the sprite), y (hop in pixels of
   the pet), and w / h (stretch). */
const beat = (a, n) => Math.floor(a * n) % 2;
const ANIMS = {
  yawn: [1700, (a) => ({ pose: { mouth: a > 0.2 && a < 0.8 ? 3 : 1, blink: true, hy: a > 0.2 && a < 0.8 ? -1 : 0 } })],
  lick: [2200, (a) => ({ pose: { paw: 'lick', beat: beat(a, 10), blink: true, tongue: beat(a, 10) === 1, hx: -1, hy: 1 } })],
  stretch: [1500, (a) => { const s = Math.sin(a * Math.PI); return { pose: { blink: true, mouth: a > 0.4 && a < 0.7 ? 1 : 0 }, w: 1 + s * 0.12, h: 1 - s * 0.16 }; }],
  hop: [900, (a) => { const b = (a * 2) % 1; return { pose: { happy: true, blink: true }, y: Math.sin(b * Math.PI) * 5, h: b < 0.12 || b > 0.9 ? 0.9 : 1, w: b < 0.12 || b > 0.9 ? 1.07 : 1 }; }],
  tilt: [1800, (a) => ({ pose: { hx: a < 0.5 ? -1 : 1, hy: 1, big: true, blink: false } })],
  lookAround: [2600, (a) => ({ pose: { lookX: a < 0.4 ? -1 : a < 0.8 ? 1 : 0, lookY: 0, hx: a < 0.4 ? -1 : a < 0.8 ? 1 : 0 } })],
  wag: [1500, (a) => ({ pose: { tail: beat(a, 12) === 1, happy: true, blink: a > 0.3 } })],
  ears: [900, (a) => ({ pose: { ears: beat(a, 6) === 1 } })],
  wink: [700, () => ({ pose: { wink: true, blink: false } })],
  wave: [1700, (a) => ({ pose: { paw: 'wave', beat: beat(a, 8), happy: true, blink: true } })],
  shake: [800, (a) => ({ pose: { hx: beat(a, 12) ? 1 : -1, blink: true } })],
  nod: [600, (a) => ({ pose: { hy: beat(a, 4) ? 1 : 0, happy: true, blink: true } })],
  dance: [5200, (a) => ({ pose: { hx: beat(a, 16) ? 1 : -1, tail: beat(a, 16) === 1, ears: beat(a, 8) === 1, happy: true, blink: a % 0.25 < 0.13, paw: a > 0.5 ? 'wave' : undefined, beat: beat(a, 16) }, y: Math.abs(Math.sin(a * Math.PI * 8)) * 3 })],
  spin: [900, (a) => ({ pose: { happy: true, blink: true }, w: Math.cos(a * Math.PI * 4), y: Math.sin(a * Math.PI) * 3 })],
  love: [3200, (a) => ({ pose: { love: true, blink: false, tail: beat(a, 14) === 1, hx: beat(a, 8) ? 1 : -1 }, y: Math.abs(Math.sin(a * Math.PI * 4)) * 3 })],
  cry: [3600, (a) => ({ pose: { sad: true, blink: a > 0.5, beat: beat(a, 14) === 1, hy: 1 } })],
  rage: [2200, (a) => ({ pose: { angry: true, blink: false, hx: beat(a, 20) ? 1 : -1 } })],
  dizzy: [2600, (a) => ({ pose: { dizzy: true, blink: false, mouth: 1, hx: Math.round(Math.sin(a * Math.PI * 8)) } })],
  land: [260, (a) => ({ h: 1 - Math.sin(a * Math.PI) * 0.16, w: 1 + Math.sin(a * Math.PI) * 0.1 })],
  alarm: [3500, (a) => ({ pose: { big: true, blink: false, ears: beat(a, 14) === 1, hx: beat(a, 14) ? 1 : -1 }, y: Math.abs(Math.sin(a * Math.PI * 7)) * 4 })],
};
const IDLE = ['yawn', 'lick', 'lick', 'stretch', 'hop', 'tilt', 'lookAround', 'lookAround', 'wag', 'ears', 'ears', 'wink', 'wave', 'shake'];
function startAnim(name) { if (ANIMS[name]) anim = { name, start: performance.now() }; }
pet.on('trick', (name) => {
  lastUse = Date.now();
  if (name === 'nap') napUntil = Date.now() + 600000; else { napUntil = 0; startAnim(name); }
});

/* ---- drawing ---- */
const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
const ANGER = ['0100100', '1100110', '0000000', '1100110', '0100100'];
const ZED = ['1111', '0010', '0100', '1111'];
function stamp(shape, x, y, k, color) {
  fx.fillStyle = color;
  shape.forEach((r, j) => [...r].forEach((c, i) => { if (c === '1') fx.fillRect(Math.round(x + i * k), Math.round(y + j * k), k, k); }));
}

let lastKey = '';
function frame(now) {
  const wall = Date.now();
  const asleep = mode === 'idle' && !anim && !card && (wall < napUntil || ($('bar').hidden && wall - lastUse > 300000));
  if (now > blinkAt + 140) blinkAt = now + 1800 + Math.random() * 3500;
  if (now > tailAt + 420) tailAt = now + (mode === 'idle' ? 2500 + Math.random() * 3000 : 300);
  if (!nextAnim) nextAnim = now + 6000;
  const sulk = sulking();
  if (mode === 'idle' && !asleep && !card && !sulk && now > nextAnim) {
    if (cfg.mood >= 85 && Math.random() < 0.5) burst(1); // happy pets lose a heart now and then
    nextAnim = now + 5000 + Math.random() * 9000; startAnim(IDLE[Math.floor(Math.random() * IDLE.length)]); }
  if (anim && now - anim.start > ANIMS[anim.name][0]) anim = null;
  const move = anim ? ANIMS[anim.name][1]((now - anim.start) / ANIMS[anim.name][0]) : {};
  const loud = mode === 'talk' ? player.loudness() : 0;
  const happy = wall < happyUntil;
  const breath = Math.sin(now / (asleep ? 1100 : 620)) > 0.2 ? 1 : 0;
  const state = {
    blink: now > blinkAt || happy, happy, sleep: asleep, ears: mode === 'listen', big: mode === 'listen' || Boolean(card),
    tail: now > tailAt, lookX: look.x, lookY: look.y, hy: mode === 'talk' ? (loud > 0.05 ? 0 : 1) : breath, mouth: loud > 0.09 ? 2 : loud > 0.02 ? 1 : 0,
    // Offended: looks away with closed eyes.
    ...(sulk && mode !== 'think' && mode !== 'listen' ? { angry: true, blink: mode !== 'talk' && now % 5200 > 900, lookX: look.x > 0 ? -1 : 1, lookY: 0, tail: now % 900 < 200 } : {}),
    ...(press && press.drag ? { big: true, blink: false, mouth: 1 } : {}),
    ...(mode === 'load' ? { paw: 'type', beat: Math.floor(now / 260) % 2 } : {}),
    ...(mode === 'think' ? { paw: 'type', beat: Math.floor(now / 130) % 2, lookX: 0, lookY: 1 } : {}),
    ...move.pose,
  };
  const key = JSON.stringify([state, cfg.species, cfg.coat, cfg.color, cfg.pattern, cfg.patternColor, cfg.scale]);
  if (key !== lastKey) {
    lastKey = key; pixels = Sprites.draw(cfg.species, cfg, state);
    ctx.clearRect(0, 0, canvas.width, canvas.height); Sprites.paint(ctx, pixels, cfg.scale);
  }
  // Floats in whole pixels, like everything else here.
  const swing = Math.sin(now / (asleep ? 1100 : mode === 'talk' ? 330 : 720));
  const unit = Math.max(1, cfg.scale / 5);
  const lift = Math.round((swing + 1) * 1.6) * 3 * unit + Math.round(move.y || 0) * cfg.scale;
  canvas.style.transform = `translateY(${-lift}px) scale(${move.w ?? 1}, ${move.h ?? 1})`;
  $('shadow').style.transform = `scaleX(${Math.max(0.4, 1 - lift / (40 * unit))})`;

  fx.clearRect(0, 0, 220, 190);
  hearts = hearts.filter((h) => now - h.born < 1100);
  for (const h of hearts) if (now > h.born) { const a = (now - h.born) / 1100; stamp(HEART, h.x + Math.sin(a * 7) * 6, h.y - a * 48, 2 + (a < 0.6 ? 1 : 0), '#ef5f78'); }
  if (sulk && !anim) { const p = 175; const q = 34 + (now % 700 < 350 ? 0 : 3); stamp(ANGER, p, q, 3, '#ef4f6b'); }
  if (asleep) for (let i = 0; i < 2; i++) { const a = ((now / 2600) + i / 2) % 1; stamp(ZED, 160 + a * 22, 70 - a * 46, a > 0.4 ? 4 : 3, '#6a7087'); }
  if (mode === 'think' && !$('bubble').hidden) $('text').textContent = '.'.repeat(1 + Math.floor(now / 350) % 3);
  requestAnimationFrame(frame);
}

pet.call('state').then((s) => {
  apply(s); requestAnimationFrame(frame);
  const hello = t('hello', { name: cfg.name });
  say(hello, 7);
  if (cfg.voice && !cfg.muted) {
    pet.call('say', cfg.voice, cfg.voice.slice(0, 2) === cfg.uiLang ? hello : cfg.name).then((wav) => {
      if (!wav || mode !== 'idle') return;
      mode = 'talk'; const id = chatId;
      player.play(wav, { pitch: cfg.pitch, volume: cfg.volume }).then(() => { if (id === chatId && mode === 'talk') mode = 'idle'; });
    }).catch(() => {});
  }
});
