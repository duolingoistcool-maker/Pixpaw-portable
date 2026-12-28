const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { recommend, parseNvidia } = require('../src/lib/hardware');
const { NoTheatre, Sentences, speakable, systemPrompt } = require('../src/lib/text');
const { readCatalog } = require('../src/lib/piper');
const { Store } = require('../src/lib/store');
const { Endpoint, wavFile } = require('../src/ui/voice');
const { T } = require('../src/ui/i18n');
const S = require('../src/ui/sprites');

test('the first pick is always the fastest and everything fits', () => {
  for (const vramGB of [0, 1, 2, 4, 6, 8, 12, 16, 24]) {
    const { picks, onGpu } = recommend({ gpu: vramGB ? { name: 'x', vramGB } : null, ramGB: 16 });
    assert.equal(picks[0].kind, 'fastest');
    assert.ok(picks.every((p) => p.sizeGB >= picks[0].sizeGB));
    assert.equal(new Set(picks.map((p) => p.id)).size, picks.length, `duplicates at ${vramGB} GB`);
    if (onGpu) assert.ok(picks.every((p) => p.needs <= vramGB));
  }
  assert.equal(recommend({ gpu: null, ramGB: 4 }).picks.length, 1);
});

test('reads graphics cards', () => {
  assert.deepEqual(parseNvidia('NVIDIA GeForce RTX 3060, 12288\r\n'), [{ name: 'NVIDIA GeForce RTX 3060', vramGB: 12 }]);
  assert.deepEqual(parseNvidia(''), []);
});

test('cuts sentences, also when they arrive in pieces', () => {
  const s = new Sentences(); const out = [];
  for (const c of 'Hallo! Am 3. Mai kam Dr. Maus, z. B. mit Käse. Und du?') out.push(...s.push(c));
  out.push(...s.flush());
  assert.deepEqual(out, ['Hallo!', 'Am 3. Mai kam Dr. Maus, z. B. mit Käse.', 'Und du?']);
});

test('removes what should not be read aloud', () => {
  assert.equal(speakable('**Miau** 😺 *wedelt mit dem Schwanz* https://x.y/z Hallo'), 'Miau Hallo');
  assert.equal(speakable('😺'), '');
});

test('reads the voice catalogue', () => {
  const [v] = readCatalog({ a: { key: 'de_DE-thorsten-medium', name: 'thorsten', quality: 'medium', language: { code: 'de_DE', name_native: 'Deutsch', name_english: 'German', country_english: 'Germany' },
    files: { 'de/de_DE/thorsten/medium/de_DE-thorsten-medium.onnx': { size_bytes: 63221984, md5_digest: 'a' }, 'de/de_DE/thorsten/medium/de_DE-thorsten-medium.onnx.json': { size_bytes: 1, md5_digest: 'b' }, 'de/de_DE/thorsten/medium/MODEL_CARD': { size_bytes: 1, md5_digest: 'c' } } } });
  assert.equal(v.sample, 'de/de_DE/thorsten/medium/samples/speaker_0.mp3');
  assert.equal(v.files.length, 2);
  assert.deepEqual(readCatalog({ a: { key: '../../evil', name: 'x', quality: 'low', language: {}, files: { 'x.onnx': { size_bytes: 1 } } } }), []);
});

test('notices the end of speech', () => {
  const run = (levels) => { const e = new Endpoint(); for (const l of levels) { const r = e.add(l, 0.1); if (r !== 'wait') return r; } return 'wait'; };
  const n = (v, c) => Array(c).fill(v);
  assert.equal(run([...n(0.003, 5), ...n(0.1, 10), ...n(0.003, 12)]), 'done');
  assert.equal(run(n(0.003, 100)), 'nothing');
  assert.equal(run([...n(0.1, 10), ...n(0.003, 4)]), 'wait');
  assert.equal(wavFile([new Float32Array(100)], 16000).length, 244);
});

test('both languages have the same texts', () => assert.deepEqual(Object.keys(T.de).sort(), Object.keys(T.en).sort()));

test('every pet can be drawn in every coat and mood', () => {
  for (const sp of S.SPECIES) S.COATS[sp].forEach((_, coat) => {
    for (const st of [{}, { mouth: 1 }, { mouth: 2, tail: 1 }, { blink: 1 }, { sleep: 1 }, { ears: 1, big: 1 }, { blink: 1, happy: 1 }]) {
      const px = S.draw(sp, { coat, color: coat ? '#8f7ae0' : null }, st);
      assert.ok(px.flat().filter(Boolean).every((c) => /^#[0-9a-f]{6}$/i.test(c)), `${sp} ${JSON.stringify(st)}`);
    }
  });
});

test('settings survive a restart and a broken file', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pixpaw-')), 's.json');
  new Store(f).set({ name: 'Mochi', evil: 1 });
  assert.equal(new Store(f).data.name, 'Mochi');
  assert.equal(new Store(f).data.evil, undefined);
  fs.writeFileSync(f, '{oops');
  assert.equal(new Store(f).data.species, 'cat');
});

const { done, parse, describe, needsPermission, fromModel, calculate, C } = require('../src/lib/commands');
const apps = ['Spotify', 'Discord', 'Google Chrome', 'Uninstall Spotify', 'Visual Studio Code', 'Blender 4.2'].map((name) => ({ name, id: name }));

test('every example in the command list is understood, in both languages', () => {
  for (const [id, c] of Object.entries(C).filter(([, x]) => x.group)) for (const lang of ['de', 'en']) {
    const cmd = parse(c.ex[lang], { lang, apps });
    assert.equal(cmd && cmd.id, id, `${lang}: ${c.ex[lang]}`);
    if (needsPermission(cmd)) assert.ok(describe(cmd, lang).title);
  }
});

test('conversation is not mistaken for a command', () => {
  for (const s of ['Wie geht es dir?', 'Erzähl mir eine Geschichte', 'Zeig mir einen Witz', 'Spiel mit mir', 'Was ist ein Hund?', 'Ich bin müde', 'What is the capital of France?', 'Start a story about a dragon and a knight', 'Warum ist der Himmel blau?', '2024']) {
    assert.equal(parse(s, { apps }), null, s);
  }
});

test('finds programs, also with small typing mistakes', () => {
  const app = (s) => (parse(s, { apps, name: 'Mochi' }) || {}).label;
  assert.equal(app('Hey Mochi, kannst du bitte Spotify öffnen?'), 'Spotify');
  assert.equal(app('mach chrome auf'), 'Google Chrome');
  assert.equal(app('öffne vs code'), 'Visual Studio Code');
  assert.equal(app('open blendr'), 'Blender 4.2');
  assert.equal(parse('öffne quatschomat', { apps }).id, 'unknownApp');
});

test('the model can only pick known, harmless commands', () => {
  assert.equal(fromModel({ command: 'app', value: 'spotify' }, { apps }).label, 'Spotify');
  assert.equal(fromModel({ command: 'shutdown', value: '' }, { apps }), null);
  assert.equal(fromModel({ command: '__proto__', value: 'x' }, { apps }), null);
  assert.equal(fromModel({ command: 'volume', value: '30; format c:' }, { apps }), null);
  assert.equal(fromModel({ command: 'note', value: '' }, { apps }), null);
});

test('calculates without eval', () => {
  assert.equal(calculate('2+3*4'), 14);
  assert.equal(calculate('(1,5+2)*-2'), -7);
  assert.equal(calculate('0.1+0.2'), 0.3);
  assert.equal(calculate('1/0'), null);
  assert.equal(calculate('process.exit()'), null);
});

test('hears a quiet microphone and notices a dead one', () => {
  const run = (levels) => { const e = new Endpoint(); for (const l of levels) { const r = e.add(l, 0.1); if (r !== 'wait') return r; } return 'wait'; };
  const n = (v, c) => Array(c).fill(v);
  assert.equal(run([...n(0.0006, 6), ...n(0.006, 12), ...n(0.0006, 12)]), 'done');
  assert.equal(run([...n(0.02, 6), ...n(0.09, 12), ...n(0.02, 12)]), 'done');
  assert.equal(run(n(0, 100)), 'silent');
});

const { parseAll } = require('../src/lib/commands');
const Mood = require('../src/lib/mood');
const Persona = require('../src/lib/persona');
const { isSmall } = require('../src/lib/hardware');
const { firstVideo } = require('../src/lib/actions');
const ids = (text) => parseAll(text, { apps, name: 'Sunny', lang: 'de' }).map((c) => c.id);

test('several commands in one sentence', () => {
  assert.deepEqual(ids('open spotify, open folder, change to claude'), ['app', 'folder', 'focus']);
  assert.deepEqual(ids('Öffne Discord, Chrome und Blender'), ['app', 'app', 'app']);
  assert.deepEqual(ids('open discord and then play lofi and set volume to 30'), ['app', 'play', 'volume']);
  assert.deepEqual(ids('Öffne Discord, spiel Lofi und Lautstärke auf 30'), ['app', 'play', 'volume']);
  assert.deepEqual(ids('notiere Milch, Eier und Brot'), ['note']);
  assert.deepEqual(ids('search for space and time'), ['search']);
  assert.deepEqual(ids('Erzähl mir was über Katzen und Hunde'), []);
  assert.equal(parseAll('Open Spotify', { apps: [{ name: 'Steam', id: 's' }] })[0].missing, 'Spotify');
});

test('trusted pets still ask before dangerous things', () => {
  const p = (s) => needsPermission(parse(s, { apps }), true);
  for (const s of ['fahr den PC herunter', 'starte den PC neu', 'leere den Papierkorb', 'vergiss alles über mich']) assert.equal(p(s), true, s);
  for (const s of ['öffne discord', 'play lofi']) assert.equal(p(s), false, s);
});

test('feels insults and praise, but only when they are meant for the pet', () => {
  for (const s of ['du bist dumm', 'you suck', 'Du bist so ein Idiot', 'halt die klappe', 'du bist nicht süß']) assert.equal(Mood.read(s), 'insult', s);
  for (const s of ['du bist mega süß', 'I love you', 'good boy', 'du bist nicht dumm']) assert.equal(Mood.read(s), 'praise', s);
  for (const s of ['ich bin so dumm', 'mein Lehrer ist dumm', 'Was ist ein Idiot?', 'Welches Handy ist das beste?', 'is this a bad idea?']) assert.equal(Mood.read(s), null, s);
});

test('feelings change the mood but never stop it from helping', () => {
  assert.ok(Mood.react(60, 'insult') < 60); assert.ok(Mood.react(60, 'praise') > 60); assert.equal(Mood.react(20, 'insult'), 20); assert.equal(Mood.react(100, 'praise'), 100);
  assert.equal(Mood.read('ich dich auch'), 'praise');
  for (const l of ['de', 'en']) for (const f of ['praise', 'thanks', 'sorry', 'insult']) assert.ok(Mood.line(l, f));
});

test('plays a feeling when asked, and stops again', () => {
  for (const [s, w] of [['tu mal so als ob du sauer bist', 'angry'], ['Tu so, als ob du traurig bist', 'sad'], ['kannst du so tun, als ob du müde bist?', 'tired'], ['pretend to be angry', 'angry'], ['act like you are scared', 'scared'], ['sei wieder normal', 'stop'], ['be yourself again', 'stop']]) assert.equal(Persona.act(s), w, s);
  for (const s of ['ich bin sauer', 'was ist sauer', 'be careful', 'why are you angry?']) assert.equal(Persona.act(s), null, s);
});

test('the model knows the character, the favourites and the rules', () => {
  for (const small of [true, false]) {
    const p = systemPrompt({ name: 'Mochi', species: 'cat', language: 'English', favourites: { music: 'metal' }, rules: ['Call me Ben'], facts: ['I like tea'], act: 'angry', small });
    for (const x of ['metal', 'tuna', 'Call me Ben', 'I like tea', 'angry']) assert.ok(p.includes(x), `${small} ${x}`);
  }
  assert.ok(isSmall('gemma3:1b') && isSmall('qwen3.5:0.8b') && isSmall('gemma3:270m')); assert.ok(!isSmall('gemma3:4b') && !isSmall('gemma4:e4b') && !isSmall('mistral:7b') && !isSmall('llama3.1:8b'));
});

test('takes stage directions out, also when they arrive in pieces', () => {
  const run = (s, n) => { const f = new NoTheatre(); let out = ''; for (let i = 0; i < s.length; i += n) out += f.push(s.slice(i, i + n)); return (out + f.flush()).trim(); };
  for (const n of [1, 3, 500]) {
    assert.equal(run('(I tilted my head slightly, a tiny puff of pixel dust escaping.) Das ist eine Frage.', n), 'Das ist eine Frage.');
    assert.equal(run('*purrs softly* Hello! *tilts my head* How are you?', n), 'Hello! How are you?');
    assert.equal(run('Berlin (3.7 million people) is **big**.', n), 'Berlin (3.7 million people) is **big**.');
    assert.equal(run('Two things:\n* milk\n* 2 * 3 eggs', n), 'Two things:\n* milk\n* 2 * 3 eggs');
  }
});

test('notices the language of a message', () => {
  const { guessLanguage } = require('../src/lib/text');
  for (const x of ['du bist süß', 'ich dich auch', 'Was machst du gerade?', 'sei wieder normal', 'Tu mal so, als ob du sauer bist']) assert.equal(guessLanguage(x), 'de', x);
  for (const x of ['You are so cute!', 'What is the capital of France?', 'Say hello to me', 'be yourself again']) assert.equal(guessLanguage(x), 'en', x);
  assert.equal(guessLanguage('ok'), null);
});

test('understands everyday sentences', () => {
  const id = (s) => { const c = parseAll(s, { apps, name: 'Mochi' }); return c.length ? c[0].id : null; };
  for (const s of ['öffne für mich roblox.com', 'Öffne mir bitte mal roblox.com', 'kannst du für mich roblox.com öffnen?', 'geh auf roblox.com', 'ich will auf roblox.com', 'roblox.com', 'open roblox.com for me', 'could you go to roblox.com', 'take me to youtube']) assert.equal(id(s), 'site', s);
  for (const s of ['öffne für mich Discord', 'ich will Discord öffnen', 'I want to open discord', 'ich möchte dass du discord öffnest']) assert.equal(id(s), 'app', s);
  for (const s of ['wie öffne ich roblox.com', 'öffne bitte nicht roblox.com', 'was ist roblox', 'ich will ein Eis', 'ich will auf den mond']) assert.equal(id(s), null, s);
});

test('digit sums are calculated, not guessed', () => {
  const { digitSum } = require('../src/lib/commands');
  assert.equal(digitSum('192.168.1.1'), 29); assert.equal(digitSum('4711'), 13);
  assert.equal(parse('was ist die quersumme von 4711').value, '4711'); assert.equal(parse('quersumme davon').value, '');
  for (const s of ['was ist die quersumme meiner ip', 'What is the digit sum of my IP?', 'Quersumme meiner IP-Adresse']) assert.deepEqual([parse(s).id, parse(s).sum], ['ip', true], s);
  assert.equal(parse('was ist eine quersumme'), null);
});

test('says what it did', () => {
  assert.equal(done({ id: 'app', label: 'chrome' }, 'en'), 'Opened Chrome'); assert.equal(done({ id: 'site', value: 'roblox.com' }, 'de'), 'roblox.com im Browser geöffnet');
  assert.equal(done({ id: 'clock' }, 'en'), null);
  const silent = ['timers', 'notes', 'memories', 'clock', 'date', 'calc', 'load', 'hungry', 'disk', 'power', 'uptime', 'coin', 'dice', 'digitSum', 'help', 'noScreen', 'petKind', 'petPattern', 'trick', 'nap'];
  for (const id of Object.keys(C)) assert.equal(Boolean(done({ id, value: 'x', label: 'x', seconds: 60, at: 'YouTube' }, 'en')), !silent.includes(id), id);
});

test('has no way to see the screen', () => {
  for (const s of ['take a screenshot', 'mach einen screenshot', 'was siehst du auf meinem bildschirm', 'was ist auf meinem Bildschirm?', 'what do you see on my screen?', 'öffne das snipping tool']) assert.equal(parse(s, { apps }).id, 'noScreen', s);
  const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(d, f.name)) : /\.js$/.test(f.name) ? [path.join(d, f.name)] : []));
  for (const f of files(path.join(__dirname, '../src'))) assert.ok(!/desktopCapturer|capturePage|screencapture|ms-screenclip|getDisplayMedia/.test(fs.readFileSync(f, 'utf8')), f);
});

test('keeps chats, forgets them when asked and never saves twice', () => {
  const { Chats } = require('../src/lib/chats');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pixpaw-')), 'chats.json');
  const a = new Chats(file); a.add('user', 'Hello there'); a.add('pet', 'Hi!'); a.add('info', 'Opened Chrome'); a.add('user', '(hidden)', { hidden: true });
  const b = new Chats(file); assert.equal(b.list().length, 1); assert.equal(b.list()[0].title, 'Hello there');
  const id = b.list()[0].id; assert.deepEqual(b.open(id).map((m) => m.role), ['user', 'pet', 'info', 'user']);
  assert.deepEqual(b.history(id), [{ role: 'user', content: 'Hello there' }, { role: 'assistant', content: 'Hi!' }, { role: 'assistant', content: 'Opened Chrome' }]);
  b.setKeep(false); assert.ok(!fs.existsSync(file)); b.add('user', 'secret'); assert.ok(!fs.existsSync(file));
  fs.writeFileSync(file, 'broken'); assert.equal(new Chats(file).list().length, 0);
});

test('older versions start in English and keep their voice as a choice', () => {
  const { Store, upgrade } = require('../src/lib/store');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pixpaw-')), 'settings.json');
  fs.writeFileSync(file, JSON.stringify({ ui: 'de', voice: 'de_DE-kerstin-low', follow: true, facts: ['x'] }));
  const s = new Store(file); upgrade(s); assert.deepEqual([s.data.ui, s.data.voice, s.data.oldVoice, s.data.follow, s.data.facts], ['en', null, 'de_DE-kerstin-low', false, ['x']]);
  s.set({ ui: 'de' }); upgrade(s); assert.equal(s.data.ui, 'de');
  const { newer } = require('../src/lib/update'); assert.ok(newer('0.10.0', '0.9.9') && !newer('v0.7.0', '0.7.0'));
});

test('finds the first video of a search page', () => {
  assert.deepEqual(firstVideo('x"videoRenderer":{"videoId":"jfKfPfyJRdk","thumbnail":{},"title":{"runs":[{"text":"lofi \\"radio\\""}]}'), { url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk', title: 'lofi "radio"' });
  assert.equal(firstVideo('<html>'), null);
});

const Privacy = require('../src/lib/privacy');
const { repeats, resolve } = require('../src/lib/commands');

test('finds personal data, but not every number', () => {
  const has = { 'schreib ben@web.de': 'email', 'DE89 3704 0044 0532 0130 00': 'iban', '4111 1111 1111 1111': 'card', 'mein passwort ist hallo123': 'password', '192.168.0.12': 'ip', '+49 151 23456789': 'phone', 'sk-proj-abcdefghijklmnop1234': 'key' };
  for (const [s, kind] of Object.entries(has)) assert.ok(Privacy.find(s).includes(kind), s);
  for (const s of ['im Jahr 2024 um 18:30', '1234 5678 9012 3456', '2000 g Mehl', 'was ist ein passwort?', 'version 1.2.3']) assert.deepEqual(Privacy.find(s), [], s);
});

test('personal data always needs a yes while the protection is on', () => {
  const ask = (s, guard = true) => needsPermission(parse(s, { apps }), true, guard);
  for (const s of ['was ist meine ip', 'zeig meine notizen', 'was weißt du über mich', 'lies die zwischenablage vor', 'suche nach ben@web.de', 'notiere mein passwort ist hallo123']) assert.equal(ask(s), true, s);
  assert.equal(ask('was ist meine ip', false), false);
  assert.equal(ask('suche nach katzen'), false);
  assert.equal(describe(parse('suche nach ben@web.de'), 'de').online, true);
});

test('again and it', () => {
  for (const s of ['again', 'nochmal', 'mach das nochmal', 'do it again', 'und nochmal']) assert.equal(repeats(s), 'request', s);
  for (const s of ['what did you say?', 'was hast du gesagt?', 'sag das nochmal', 'repeat that']) assert.equal(repeats(s), 'answer', s);
  for (const s of ['again and again I am sad', 'Was ist das?', 'öffne das nochmal erstellte Dokument']) assert.equal(repeats(s), null, s);
  assert.equal(resolve('close it', 'Discord'), 'close Discord');
  assert.equal(resolve('Das ist toll', 'Discord'), 'Das ist toll');
});

test('removes the sounds that crash Piper, and nothing else', () => {
  const { usableConfig } = require('../src/lib/piper');
  assert.deepEqual(usableConfig({ audio: 1, phoneme_id_map: { a: [1], 'aɪ': [161], 'ç': [2] } }), { audio: 1, phoneme_id_map: { a: [1], 'ç': [2] } });
});

test('writes down what has to be removed later', () => {
  const { note } = require('../src/lib/uninstall');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pixpaw-'));
  note(dir, { ui: 'de', model: 'gemma3:1b', pulled: ['gemma3:1b', 'qwen3.5:0.8b'], ollamaOurs: true });
  const lines = fs.readFileSync(path.join(dir, 'install.txt'), 'utf8').trim().split('\n');
  assert.deepEqual(lines.slice(1), ['lang=de', 'ollama=ours', 'model=gemma3:1b', 'model=qwen3.5:0.8b']);
});
