const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { recommend, parseNvidia } = require('../src/lib/hardware');
const { Sentences, speakable } = require('../src/lib/text');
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

const { parse, describe, needsPermission, fromModel, calculate, C } = require('../src/lib/commands');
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
  for (const s of ['öffne discord', 'play lofi', 'mach einen screenshot']) assert.equal(p(s), false, s);
});

test('feels insults and praise, but only when they are meant for the pet', () => {
  for (const s of ['du bist dumm', 'you suck', 'Du bist so ein Idiot', 'halt die klappe', 'du bist nicht süß']) assert.equal(Mood.read(s), 'insult', s);
  for (const s of ['du bist mega süß', 'I love you', 'good boy', 'du bist nicht dumm']) assert.equal(Mood.read(s), 'praise', s);
  for (const s of ['ich bin so dumm', 'mein Lehrer ist dumm', 'Was ist ein Idiot?', 'Welches Handy ist das beste?', 'is this a bad idea?']) assert.equal(Mood.read(s), null, s);
});

test('sulks after an insult and forgives after sorry', () => {
  let s = { mood: 60, sulkUntil: 0, sorrys: 0 }; const go = (k) => { s = Mood.react(1000, s, k); return s.what; };
  assert.equal(go('insult'), 'hurt'); assert.equal(go('other'), 'refuse'); assert.equal(go('sorry'), 'forgive'); assert.equal(s.sulkUntil, 0);
  go('insult'); assert.equal(go('insult'), 'worse'); assert.equal(go('insult'), 'worse'); assert.equal(go('sorry'), 'almost'); assert.equal(go('sorry'), 'forgive');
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
  for (const s of ['was ist meine ip', 'zeig meine notizen', 'was weißt du über mich', 'lies die zwischenablage vor', 'was siehst du auf meinem bildschirm', 'suche nach ben@web.de', 'notiere mein passwort ist hallo123']) assert.equal(ask(s), true, s);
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
