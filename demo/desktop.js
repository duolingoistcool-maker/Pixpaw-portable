// A small make-believe PC. The pet, its setup and its understanding are the
// real ones; programs, downloads and Windows are only played here.
const $ = (id) => document.getElementById(id);
const Commands = need('./commands'); const Mood = need('./mood'); const Privacy = need('./privacy'); const Text = need('./text');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function el(tag, props = {}, ...kids) { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) n[k] = v; else if (k === 'class') n.className = v; else n.setAttribute(k, v); n.append(...kids.filter((k) => k != null)); return n; }

/* ---- memory ---- */
const KEY = 'pixpaw-demo-1';
const DEFAULTS = { accepted: false, ready: false, name: '', species: 'cat', coat: 0, color: null, pattern: 'natural', patternColor: null, voice: null, installed: [], pitch: 1.1, volume: 0.9, muted: false, model: null, mic: false, micReady: false, micId: null, micLabel: null, hearLang: 'both', scale: 4, follow: true, trust: false, guard: true, autostart: false, mood: 60, sulkUntil: 0, sorrys: 0, facts: [], notes: [], timers: [], ui: (navigator.language || 'de').startsWith('de') ? 'de' : 'en', dark: false, vol: 50 };
let S = { ...DEFAULTS };
try { S = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* no storage here */ }
const store = (patch) => { Object.assign(S, patch); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* fine without */ } };
const state = () => ({ ...S, uiLang: S.ui, hotkey: null, hearing: null });
const de = () => S.ui === 'de'; const D = (a, b) => (de() ? a : b);
const ui = (k, v) => I18n.make(S.ui)(k, v);
const petLang = () => (S.voice ? S.voice.slice(0, 2) : S.ui); const say = (k, v) => I18n.make(petLang())(k, v);

/* ---- windows of the PC ---- */
const APPS = [['Discord', '#5865f2', 'D'], ['Chrome', '#e2a21b', 'C'], ['Steam', '#23405f', 'S'], ['Claude', '#d97757', 'C'], ['Editor', '#5b8def', 'E'], ['Rechner', '#6c7480', '='], ['Fotos', '#3aa1a8', 'F']];
const appList = APPS.map(([name]) => ({ name, id: name }));
const colorOf = (n) => (APPS.find(([a]) => a === n) || [0, '#4c7bd1'])[1];
const icon = (n, letter) => el('span', { class: 'ico', style: `background:${colorOf(n)}` }, letter || n[0]);
let wins = []; let z = 10;
const phone = () => innerWidth < 720;
function openWindow(title, body, { w = 480, h = 330, key = title, frame, onclose } = {}) {
  const old = wins.find((x) => x.key === key);
  if (old) { old.node.hidden = false; old.node.style.zIndex = ++z; if (body) old.body.replaceChildren(...body); return old; }
  const inner = frame ? el('iframe', { src: frame, title }) : el('div', { class: 'body' }, ...body);
  const node = el('section', { class: 'win', 'aria-label': title });
  const win = { key, title, node, body: inner, close: () => { node.remove(); wins = wins.filter((x) => x !== win); tasks(); if (onclose) onclose(); } };
  const head = el('header', {}, el('span', {}, title), el('button', { 'aria-label': D('Minimieren', 'Minimise'), onclick: () => { node.hidden = true; } }, '–'), el('button', { 'aria-label': D('Schließen', 'Close'), onclick: win.close }, '×'));
  node.append(head, inner);
  const W = $('desk').clientWidth; const H = $('desk').clientHeight - 48; const full = phone() && frame;
  const ww = full ? W : Math.min(w, W - 20); const hh = full ? H : Math.min(h, H - 60); const n = wins.length % 4;
  Object.assign(node.style, { width: `${ww}px`, height: `${hh}px`, left: `${full ? 0 : Math.max(4, (W - ww) / 2 + n * 14 - 20)}px`, top: `${full ? 0 : Math.max(8, frame ? (H - hh) / 2 : H * 0.09 + n * 26)}px`, zIndex: ++z });
  if (full) node.style.borderRadius = 0;
  node.addEventListener('pointerdown', () => { node.style.zIndex = ++z; });
  let grab = null;
  head.addEventListener('pointerdown', (e) => { if (e.target.tagName === 'BUTTON' || full) return; grab = [e.clientX - node.offsetLeft, e.clientY - node.offsetTop]; head.setPointerCapture(e.pointerId); });
  head.addEventListener('pointermove', (e) => { if (grab) { node.style.left = `${e.clientX - grab[0]}px`; node.style.top = `${Math.max(0, e.clientY - grab[1])}px`; } });
  head.addEventListener('pointerup', () => { grab = null; });
  $('windows').append(node); wins.push(win); tasks(); return win;
}
function tasks() {
  $('tasks').replaceChildren(...wins.slice(0, 5).map((w) => el('button', { 'aria-label': w.title, onclick: () => { w.node.hidden = !w.node.hidden && Number(w.node.style.zIndex) === z; w.node.style.zIndex = ++z; } }, icon(w.title))));
}
const p = (s) => el('p', {}, s);
const openApp = (name) => openWindow(name, [el('h2', {}, name), p(D(`Auf deinem PC wäre jetzt ${name} offen.`, `On your PC, ${name} would be open now.`))], { w: 400, h: 220 });
const openSite = (url, title) => openWindow(title || 'Browser', [el('div', { class: 'url' }, url), p(D('Auf deinem PC wäre diese Seite jetzt im Browser offen.', 'On your PC, this page would now be open in the browser.')), el('p', {}, el('a', { href: url, target: '_blank', rel: 'noopener' }, D('Seite wirklich öffnen', 'Really open the page')))], { h: 260, key: 'Browser' });
const openFolder = (name, files) => openWindow('Explorer', [el('h2', {}, name), el('ul', { class: 'files' }, ...files.map((f) => el('li', {}, f)))], { h: 280 });

/* ---- desktop ---- */
function petPicture(size) { const c = el('canvas', { width: Sprites.W * size, height: Sprites.H * size }); Sprites.paint(c.getContext('2d'), Sprites.draw(S.species, S, {}), size); return c; }
function paint() {
  document.documentElement.lang = S.ui; $('desk').classList.toggle('dark', S.dark);
  $('note').textContent = D('Nachgebauter PC zum Ausprobieren. Dein Tier ist echt, Programme und Downloads sind gespielt.', 'A make-believe PC. Your pet is real, programs and downloads are only played.');
  const shortcut = (label, pic, run) => el('button', { onclick: run }, pic, label);
  const paw = el('span', { class: 'ico' }); paw.append(petPicture(1));
  $('icons').replaceChildren(shortcut('Pixpaw', paw, begin), shortcut(D('Papierkorb', 'Recycle bin'), el('span', { class: 'ico', style: 'background:#7d8896' }, '♺'), () => openFolder(D('Papierkorb', 'Recycle bin'), [D('alter Entwurf.txt', 'old draft.txt')])), shortcut('Downloads', icon('Downloads'), () => perform({ id: 'folder', value: 'downloads', label: 'Downloads' })));
  $('petBtn').replaceChildren(petPicture(1)); $('petBtn').hidden = !S.ready;
}
$('startBtn').innerHTML = '<svg width="26" height="26" viewBox="0 0 13 13" shape-rendering="crispEdges" fill="#2f6fd0"><path d="M1 4h2v3H1zM4 1h2v3H4zM7 1h2v3H7zM10 4h2v3h-2zM5 6h3v1H5zM4 7h5v2H4zM3 9h7v3H3z"/></svg>';
function clock() { const d = new Date(); const l = de() ? 'de-DE' : 'en-GB'; $('clock').textContent = `${d.toLocaleTimeString(l, { hour: '2-digit', minute: '2-digit' })}\n${d.toLocaleDateString(l, { day: '2-digit', month: '2-digit', year: 'numeric' })}`; }
const hideMenus = () => { $('start').hidden = true; $('tray').hidden = true; };
$('startBtn').onclick = () => {
  const show = $('start').hidden; hideMenus(); if (!show) return;
  $('start').replaceChildren(el('h2', {}, D('Angeheftet', 'Pinned')), el('div', { class: 'apps' }, el('button', { onclick: () => { hideMenus(); begin(); } }, (() => { const s = el('span', { class: 'ico' }); s.append(petPicture(1)); return s; })(), 'Pixpaw'), ...APPS.map(([n, , l]) => el('button', { onclick: () => { hideMenus(); openApp(n); } }, icon(n, l), n))));
  $('start').hidden = false;
};
function menu() {
  const show = $('tray').hidden; hideMenus(); if (!show) return;
  const item = (label, run, on) => el('button', { onclick: () => { hideMenus(); run(); } }, label, on ? el('span', {}, '✓') : null);
  $('tray').replaceChildren(item(ui('settings'), () => openSetup()), item(ui('mute'), () => { store({ muted: !S.muted }); tellState(); }, S.muted), item(ui('trust'), () => { store({ trust: !S.trust }); tellState(); }, S.trust), item(ui('forget'), () => { history = []; lastRequest = null; stop(); emit('pet', 'hush'); }), item(ui('legal'), () => openWindow(ui('legal'), null, { frame: `welcome.html?lang=${S.ui}&read=1`, w: 900, h: 640 })), item(D('Demo zurücksetzen', 'Reset the demo'), () => { try { localStorage.removeItem(KEY); } catch { /* nothing saved */ } location.reload(); }));
  $('tray').hidden = false;
}
$('petBtn').onclick = menu;
$('desk').addEventListener('pointerdown', (e) => { if (!e.target.closest('#start, #tray, #bar')) hideMenus(); });
let toastTimer; function toast(title, text) { clearTimeout(toastTimer); $('toast').replaceChildren(el('b', {}, title), text); $('toast').hidden = false; toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000); }
let volTimer; function volume(v) { store({ vol: Math.max(0, Math.min(100, v)) }); clearTimeout(volTimer); $('volume').firstChild.textContent = D('Ton', 'Sound'); $('volume').querySelector('i').style.width = `${S.vol}%`; $('volume').querySelector('b').textContent = S.vol; $('volume').hidden = false; volTimer = setTimeout(() => { $('volume').hidden = true; }, 2200); }
function cover(kind) {
  const lock = kind === 'lock'; $('cover').className = lock ? 'lock' : '';
  const wake = () => { $('cover').hidden = true; };
  $('cover').replaceChildren(lock ? el('h2', {}, new Date().toLocaleTimeString(de() ? 'de-DE' : 'en-GB', { hour: '2-digit', minute: '2-digit' })) : p({ shutdown: D('Der PC ist aus.', 'The PC is off.'), restart: D('Der PC startet neu …', 'Restarting …'), sleepPc: D('Der PC schläft.', 'The PC is asleep.') }[kind]), el('button', { onclick: wake }, lock ? D('Entsperren', 'Unlock') : D('Wieder einschalten', 'Turn on again')));
  $('cover').hidden = false; if (kind === 'restart') setTimeout(wake, 3500);
}

/* ---- the pet window ---- */
const petFrame = $('pet'); let pos = null; let petW = 0; let petH = 0;
const petInside = (f) => { try { return f(petFrame.contentWindow, petFrame.contentDocument); } catch { return null; } };
function placePet() {
  petW = Math.max(360, 34 * S.scale + 130); petH = 32 * S.scale + 470;
  const W = $('desk').clientWidth; const H = $('desk').clientHeight;
  if (!pos) pos = { x: W / 2 - (phone() ? 0 : -W / 4), y: H - (phone() ? 90 : 70) }; // middle of the feet line
  pos.x = Math.max(30, Math.min(W - 30, pos.x)); pos.y = Math.max(150, Math.min(H - 44, pos.y));
  Object.assign(petFrame.style, { width: `${petW}px`, height: `${petH}px`, left: `${pos.x - petW / 2}px`, top: `${pos.y - petH}px` });
}
// Only the visible parts of the pet window may catch taps.
function outline() {
  if (petFrame.hidden) return;
  petInside((w, d) => {
    const boxes = [...d.querySelectorAll('.solid:not([hidden]), #meter:not([hidden])')].map((n) => [n.getBoundingClientRect(), 14]); boxes.push([d.getElementById('pet').getBoundingClientRect(), 26]);
    petFrame.style.clipPath = `path('${boxes.map(([r, m]) => `M${r.left - m} ${r.top - m - (m > 20 ? 30 : 0)}H${r.right + m}V${r.bottom + m}H${r.left - m}Z`).join('')}')`;
  });
}
setInterval(outline, 120);
let carryFrom = null;
window.carry = (x, y) => { if (!carryFrom) { carryFrom = { x, y, px: pos.x, py: pos.y }; return; } pos.x = carryFrom.px + x - carryFrom.x; pos.y = carryFrom.py + y - carryFrom.y; placePet(); };
addEventListener('pointermove', (e) => lookAt(e)); addEventListener('pointerdown', (e) => lookAt(e));
const lookAt = (e) => { if (!petFrame.hidden) emit('pet', 'cursor', { x: e.clientX - petFrame.offsetLeft, y: e.clientY - petFrame.offsetTop }, S.follow); };
// With the keyboard open, the pet moves up so that you can see it while typing.
function aboveKeyboard() { const H = $('desk').clientHeight; if (matchMedia('(pointer: coarse)').matches && pos && pos.y > H * 0.56) { pos.y = H * 0.56; petFrame.style.transition = 'top .25s'; placePet(); setTimeout(() => { petFrame.style.transition = ''; }, 300); } }
addEventListener('resize', () => { if (pos) placePet(); });
function showPet() { if (petFrame.hidden) { petFrame.hidden = false; petFrame.src = 'pet.html'; } placePet(); paint(); }

/* ---- talking to the real interface ---- */
const ears = { pet: {}, setup: {}, welcome: {} };
const emit = (kind, name, ...args) => (ears[kind][name] || []).forEach((f) => { try { f(...args); } catch (e) { console.error(e); } });
const tellState = () => { emit('pet', 'state', state()); emit('setup', 'state', state()); paint(); };
const voice = (code, nat, eng, region, name, quality) => ({ key: `${code}-${name}-${quality}`, name, quality, lang: code, langNative: nat, langEnglish: eng, country: region, sizeMB: 63 });
const VOICES = [voice('de_DE', 'Deutsch', 'German', 'Germany', 'thorsten', 'low'), voice('de_DE', 'Deutsch', 'German', 'Germany', 'kerstin', 'low'), voice('en_US', 'English', 'English', 'United States', 'amy', 'low'), voice('en_US', 'English', 'English', 'United States', 'kathleen', 'low')];
const fetchSample = async (key) => new Uint8Array(await (await fetch(`${key.split('-')[1]}.mp3`)).arrayBuffer());
const CALLS = {
  state, commands: () => Commands.catalog(), voices: () => VOICES, sample: fetchSample, models: () => [],
  hardware: () => ({ onGpu: true, gpu: { name: D('Demo-Grafikkarte', 'Demo graphics card'), vramGB: 8 }, picks: [{ kind: 'fastest', id: 'gemma3:1b', sizeGB: 0.8 }, { kind: 'balanced', id: 'llama3.2:3b', sizeGB: 2 }, { kind: 'smartest', id: 'gemma3:4b', sizeGB: 3.4 }] }),
  save(patch) { const { facts, ready, mood, accepted, ...rest } = patch; const size = S.scale; store(rest); if (S.scale !== size && pos) placePet(); tellState(); return state(); },
  async 'voice-get'(key) { for (let i = 1; i <= 12; i++) { await sleep(70); emit('setup', 'voice-progress', { key, done: i, total: 12 }); } store({ installed: [...new Set([...S.installed, key])] }); return state(); },
  'voice-remove'(key) { store({ installed: S.installed.filter((k) => k !== key), ...(S.voice === key ? { voice: null } : {}) }); tellState(); return state(); },
  say: (key, text) => ({ speech: text, lang: key.split('-')[0].replace('_', '-') }),
  async finish(choice) {
    store({ ...choice, mic: false });
    for (const job of ['engine', 'voice', 'ollama', 'model']) { if (!S.voice && (job === 'engine' || job === 'voice')) continue; for (let i = 0; i <= 10; i++) { emit('setup', 'job', { job, status: 'run', done: i, total: 10 }); await sleep(job === 'model' ? 110 : 45); } emit('setup', 'job', { job, status: 'ok' }); }
    emit('setup', 'job', { job: 'test', status: 'ok', speed: 0 }); store({ ready: true }); return true;
  },
  done() { const w = wins.find((x) => x.key === 'setup'); if (w) w.close(); showPet(); tellState(); },
  accept(yes) { const w = wins.find((x) => x.key === 'welcome'); if (yes) store({ accepted: true }); if (w) w.close(); if (yes) begin(); else toast('Pixpaw', D('Beendet. Nichts wurde heruntergeladen.', 'Closed. Nothing was downloaded.')); },
  'uninstall-info': () => ({ ours: true, mine: ['gemma3:1b'], others: [], possible: true }), uninstall() { const w = wins.find((x) => x.key === 'setup'); if (w) w.close(); try { localStorage.removeItem(KEY); } catch { /* nothing saved */ } location.reload(); },
  'open-data': () => openFolder('Pixpaw', ['settings.json', 'notes.txt', 'voices', 'whisper']),
  'mic-privacy': () => {}, hear: () => ({ error: 'demo' }), picture: async (id) => { const r = reply(id); await r.finish(D('In der Demo kann ich keine Bilder ansehen. Auf deinem PC schon.', 'I cannot look at pictures in the demo. On your PC I can.')); },
  chat, answer,
};
const SIGNALS = {
  drag(on) { if (!on) carryFrom = null; else petFrame.style.transition = ''; }, typing: aboveKeyboard, menu, stop, touch: (w) => touched(w), 'open-settings': (tab) => openSetup(tab),
};
window.bridge = (kind) => {
  ears[kind] = {};
  return { call: async (name, ...a) => { if (!CALLS[name]) throw new Error(name); return structuredClone(await CALLS[name](...a)); }, signal: (name, ...a) => SIGNALS[name]?.(...a), on: (name, f) => { (ears[kind][name] ||= []).push(f); } };
};
const openSetup = (tab) => { const old = wins.find((x) => x.key === 'setup'); if (old && tab) emit('setup', 'tab', tab); openWindow('Pixpaw', null, { key: 'setup', frame: `setup.html${tab ? `?tab=${tab}` : ''}`, w: 880, h: 640 }); };
function begin() { if (!S.accepted) openWindow('Pixpaw', null, { key: 'welcome', frame: `welcome.html?app=1&lang=${S.ui}`, w: 940, h: 680 }); else if (S.ready) showPet(); else openSetup(); }

/* ---- what the pet says and does, as in src/main.js ---- */
let running = null; let pending = null; let history = []; let lastRequest = null; let lastAnswer = ''; let lastApp = null;
function stop() { if (running) running.abort(); running = null; pending = null; }
function reply(id) {
  stop(); const job = new AbortController(); running = job; const cut = new Text.Sentences(); const said = [];
  const send = (m) => { if (running === job) emit('pet', 'reply', { id, ...m }); };
  const speak = (l) => l.forEach((s) => { const text = Text.speakable(s); if (!text) return; said.push(text); const v = S.voice || (de() ? 'de_DE' : 'en_US'); send({ text, wav: S.voice && !S.muted && !job.silent ? { speech: text, lang: v.split('-')[0].replace('_', '-') } : null }); });
  return { job, send, said: () => said.join(' '), write: (x) => speak(cut.push(x)), async finish(x) { if (x) speak(cut.push(`${x}\n`)); speak(cut.flush()); send({ end: true }); job.over = true; } };
}
function feel(kind) { const n = Mood.react(Date.now(), S, kind); store({ mood: n.mood, sulkUntil: n.sulkUntil, sorrys: n.sorrys }); tellState(); emit('pet', 'feel', n.what); return n.what; }
const sulking = () => S.sulkUntil > Date.now(); const line = (w) => Mood.line(petLang(), w);
async function touched(what) {
  if (what === 'stroke') { const was = sulking(); const now = feel('stroke'); if (was && now !== 'refuse') await reply(`own-${Date.now()}`).finish(line(now)); return; }
  if (!pending && (!running || running.over)) await reply(`own-${Date.now()}`).finish(line(sulking() ? 'refuse' : what));
}
const context = () => ({ name: S.name, lang: petLang(), now: new Date(), apps: appList });
async function chat(id, text) {
  if (pending && /^(?:ja|jo|klar|erlauben|yes|sure|allow|ok|okay)[.!]?$/i.test(text.trim())) return answer(id, pending.key, true);
  if (pending && /^(?:nein|nö|nicht erlauben|abbrechen|no|cancel)[.!]?$/i.test(text.trim())) return answer(id, pending.key, false);
  const again = Commands.repeats(text);
  if (again === 'answer' && lastAnswer && !sulking()) return reply(id).finish(lastAnswer);
  if (again && lastRequest) text = lastRequest; else { text = Commands.resolve(text, lastApp); lastRequest = text; }
  const r = reply(id); const feeling = Mood.read(text);
  if (sulking() || feeling === 'insult') return r.finish(line(feel(feeling || 'other')));
  if (feeling) { const w = feel(feeling); if (Mood.isAll(text) && !Commands.parseAll(text, context()).length) return r.finish(line(w)); }
  const cmds = Commands.parseAll(text, context());
  return cmds.length ? command(r, cmds, text) : think(r, text);
}
const openWins = (v) => wins.filter((w) => w.title.toLowerCase().includes(v.toLowerCase()) && w.key !== 'setup');
async function command(r, list, text) {
  const cmds = list.map((c) => { if (c.id !== 'close' && c.id !== 'focus') return c; const w = openWins(c.value); if (w.length) return { ...c, wins: w, detail: w.map((x) => x.title).join(', ') }; return c.id === 'close' ? { id: 'notOpen', value: c.label } : Commands.parse(`open ${c.value}`, context()) || { id: 'unknownApp', value: c.value }; });
  const problem = (c) => (c.id === 'unknownApp' ? say('noApp', { v: c.value }) : c.id === 'notOpen' ? say('noWindow', { v: c.value }) : null);
  const todo = cmds.filter((c) => !problem(c)); const missing = cmds.map(problem).filter(Boolean).join(' ');
  if (!todo.length) return r.finish(missing);
  const named = todo.filter((c) => ['app', 'focus', 'site'].includes(c.id)).pop(); if (named) lastApp = named.missing || named.label || named.value;
  if (!todo.some((c) => Commands.needsPermission(c, S.trust, S.guard))) { if (missing) r.write(`${missing}\n`); return run(r, todo, text); }
  const key = String(Math.random()); pending = { key, cmds: todo, text };
  const items = todo.map((c) => Commands.describe(c, S.ui)).map((i) => (i.leaks.length ? { ...i, warning: ui(i.online ? 'leakOnline' : 'leakSaved', { kinds: i.leaks.map((k) => ui('dataKinds')[k]).join(', ') }) } : i));
  emit('pet', 'confirm', { key, items, danger: items.some((i) => i.danger), personal: S.guard && items.some((i) => i.personal) });
  const instead = todo.length === 1 && todo[0].missing;
  return r.finish(`${missing ? `${missing}\n` : ''}${instead ? say('webInstead', { v: instead }) : say('canDo')}`);
}
async function answer(id, key, yes, always) {
  if (!pending || pending.key !== key) return;
  const { cmds, text } = pending; const r = reply(id); emit('pet', 'confirm', null);
  if (yes && always) { store({ trust: true }); tellState(); }
  if (yes) await run(r, cmds, text); else await r.finish(say('denied'));
}
async function run(r, cmds, text) {
  let spoke = false; if (S.guard && cmds.some((c) => ['ip', 'notes', 'memories'].includes(c.id))) r.job.silent = true;
  for (const [i, c] of cmds.entries()) { if (r.job.signal.aborted) return; if (i) await sleep(700); const x = perform(c); if (x) { spoke = true; r.write(`${x}\n`); } }
  await r.finish(spoke ? '' : say(cmds.length > 1 ? 'didAll' : 'did'));
  if (!cmds.some((c) => Commands.PRIVATE.includes(c.id))) { lastAnswer = r.said(); history = [...history, { role: 'user', content: text }, { role: 'assistant', content: lastAnswer }].slice(-10); }
}
const only = () => (petLang() === 'de' ? 'Das kann ich dir nur auf dem echten PC zeigen.' : 'I can only show you that on the real PC.');
function perform(c) {
  const v = c.value; const L = petLang() === 'de' ? 'de' : 'en'; const loc = L === 'de' ? 'de-DE' : 'en-GB';
  switch (c.id) {
    case 'app': openApp(c.label); return '';
    case 'close': c.wins.forEach((w) => w.close()); return '';
    case 'focus': c.wins[0].node.hidden = false; c.wins[0].node.style.zIndex = ++z; return '';
    case 'taskmgr': openApp('Task-Manager'); return '';
    case 'site': case 'search': case 'route': case 'translateWeb': openSite(c.url); return '';
    case 'play': openSite(c.url, c.at); return L === 'de' ? `Auf dem PC startet jetzt das erste Video zu ${v}.` : `On the PC, the first video for ${v} starts now.`;
    case 'folder': openFolder(c.label, v === 'downloads' ? ['Pixpaw-Portable.exe', D('Urlaub.jpg', 'Holiday.jpg'), D('Rechnung.pdf', 'Invoice.pdf')] : [D('Beispiel.txt', 'Example.txt')]); return '';
    case 'find': openFolder(D(`Suche: ${v}`, `Search: ${v}`), [`${v}.pdf`]); return say('found', { n: 1, file: `${v}.pdf` });
    case 'newest': openFolder('Downloads', ['Pixpaw-Portable.exe']); return 'Pixpaw-Portable.exe.';
    case 'screenshot': { const f = el('div', { id: 'flash' }); $('desk').append(f); setTimeout(() => f.remove(), 500); return say('shot'); }
    case 'volume': volume(v); return ''; case 'louder': volume(S.vol + 10); return ''; case 'quieter': volume(S.vol - 10); return ''; case 'mutePc': volume(S.vol ? 0 : 50); return '';
    case 'brightness': $('dim').style.opacity = (100 - v) / 130; return '';
    case 'dark': store({ dark: true }); paint(); return ''; case 'light': store({ dark: false }); paint(); return '';
    case 'showDesktop': wins.forEach((w) => { w.node.hidden = true; }); return ''; case 'restoreWindows': case 'taskView': wins.forEach((w) => { w.node.hidden = false; }); return '';
    case 'settings': openWindow(D('Einstellungen', 'Settings'), [el('h2', {}, D('Windows-Einstellungen', 'Windows settings')), p(c.detail)], { h: 200 }); return '';
    case 'lock': case 'shutdown': case 'restart': case 'sleepPc': setTimeout(() => cover(c.id), 1800); return c.id === 'shutdown' || c.id === 'restart' ? say('soon') : '';
    case 'timer': case 'remind': store({ timers: [...S.timers, { at: Date.now() + c.seconds * 1000, text: c.id === 'remind' ? v : null }] }); return say(c.id === 'timer' ? 'timerSet' : 'remindSet', { span: Commands.span(c.seconds, L) });
    case 'timers': return S.timers.length ? say('timerList', { list: S.timers.map((x) => `${x.text ? `${x.text}, ` : ''}${Commands.span(Math.max(0, (x.at - Date.now()) / 1000), L)}`).join('; ') }) : say('noTimers');
    case 'clearTimers': store({ timers: [] }); return say('cleared');
    case 'note': store({ notes: [...S.notes, v] }); return say('noted'); case 'notes': return S.notes.length ? say('noteList', { list: S.notes.slice(-8).join('; ') }) : say('noNotes'); case 'openNotes': openWindow('Editor', S.notes.map(p), { h: 240 }); return '';
    case 'remember': store({ facts: [...S.facts, v].slice(-30) }); return say('remembered'); case 'memories': return S.facts.length ? say('factList', { list: S.facts.join('; ') }) : say('noFacts'); case 'forgetMe': store({ facts: [] }); history = []; lastRequest = null; return say('forgotten');
    case 'clock': return say('nowTime', { v: new Date().toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }) }); case 'date': return say('today', { v: new Date().toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }); case 'calc': return say('result', { v: v.toLocaleString(loc, { maximumFractionDigits: 8 }) });
    case 'coin': return say(Math.random() < 0.5 ? 'heads' : 'tails'); case 'dice': return say('dice', { v: 1 + Math.floor(Math.random() * 6) }); case 'help': openSetup('commands'); return say('helpIs');
    case 'petKind': store({ species: v, coat: 0, color: null }); tellState(); emit('pet', 'trick', 'spin'); return ''; case 'petPattern': store({ pattern: v }); tellState(); emit('pet', 'trick', 'spin'); return '';
    case 'bigger': case 'smaller': store({ scale: Math.max(2, Math.min(10, S.scale + (c.id === 'bigger' ? 1 : -1))) }); placePet(); tellState(); return '';
    case 'corner': { const W = $('desk').clientWidth; const H = $('desk').clientHeight; petFrame.style.transition = 'left .8s, top .8s'; if (c.x) pos.x = c.x === 'left' ? 80 : W - 80; if (c.y) pos.y = c.y === 'top' ? 280 : H - 60; placePet(); setTimeout(() => { petFrame.style.transition = ''; }, 900); return ''; }
    case 'trick': case 'nap': emit('pet', 'trick', v && c.id === 'trick' ? v : 'nap'); return c.id === 'nap' ? 'Zzz.' : '';
    default: return only();
  }
}
// Real answers in the demo come from Claude, if the viewer allows it.
let sample; const ready = (async () => { try { sample = window.claude?.use ? await window.claude.use('sample') : null; } catch { sample = null; } })();
async function think(r, text) {
  await Promise.race([ready, sleep(2500)]);
  if (r.job.signal.aborted) return;
  const fallback = petLang() === 'de' ? 'In der Demo fehlt mir mein Gehirn. Auf deinem PC antworte ich dir richtig. Probier hier meine Befehle, zum Beispiel: Öffne Discord und spiel Lofi.' : 'My brain is missing in this demo. On your PC I give real answers. Try my commands here, for example: open Discord and play lofi.';
  if (!sample) { await r.finish(fallback); return; }
  const rules = Text.systemPrompt({ name: S.name, species: S.species, language: petLang() === 'de' ? 'German' : 'English', facts: S.facts, mood: S.mood });
  const messages = [...history, { role: 'user', content: text }]; messages[0] = { ...messages[0], content: `${rules}\n\nThe user says:\n${messages[0].content}` };
  let seen = 0;
  try {
    const out = await sample(messages, { cache: false, signal: r.job.signal, onText: ({ text: whole }) => { if (/^Thinking/.test(whole) || whole.length < seen) return; r.write(whole.slice(seen)); seen = whole.length; } });
    r.write(out.text.slice(seen)); await r.finish(); lastAnswer = out.text; history = [...history, { role: 'user', content: text }, { role: 'assistant', content: out.text }].slice(-10);
  } catch (e) { if (r.job.signal.aborted) return; console.error(e); if (e && e.code === 'not_granted') sample = null; await r.finish(seen ? '' : fallback); }
}
setInterval(() => {
  clock(); const due = S.timers.filter((x) => x.at <= Date.now()); if (!due.length || !S.ready || pending || (running && !running.over)) return;
  store({ timers: S.timers.filter((x) => x.at > Date.now()) }); const text = due.map((x) => (x.text ? say('remindDone', { text: x.text }) : say('timerDone'))).join(' ');
  toast(S.name, text); emit('pet', 'trick', 'alarm'); reply(`own-${Date.now()}`).finish(text);
}, 1000);

if (!S.name && S.ready) store({ name: 'Mochi' });
paint(); clock(); if (S.accepted && S.ready) showPet(); else begin();
