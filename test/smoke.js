// Real check on Windows with real downloads: speaks a sentence with Piper,
// lets Whisper hear it, and tries the scripts the commands use.
// Run it with: npm run smoke
const fs = require('fs'); const os = require('os'); const path = require('path');
const { execFileSync } = require('child_process');
const { Piper } = require('../src/lib/piper');
const { Whisper } = require('../src/lib/whisper');
const { Ollama } = require('../src/lib/ollama');
const Actions = require('../src/lib/actions');
const Commands = require('../src/lib/commands');
const { detect, recommend } = require('../src/lib/hardware');

const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pixpaw-')), 'Bän Größe'); // umlauts on purpose
fs.mkdirSync(dir);
let failed = 0;
async function check(name, work, { optional } = {}) {
  const t0 = Date.now();
  try { const r = await work(); console.log(`ok    ${name} (${Date.now() - t0} ms)${r === undefined ? '' : `: ${typeof r === 'string' ? r : JSON.stringify(r)}`}`); } catch (err) {
    if (!optional) failed++;
    console.log(`${optional ? 'note ' : 'FAIL '} ${name}: ${err.message}`);
  }
}
const must = (ok, why) => { if (!ok) throw new Error(why); };

// Whisper expects 16 kHz. Good enough for a test: linear resampling.
function to16k(wav) {
  const rate = wav.readUInt32LE(24); const at = wav.indexOf('data') + 8; const n = (wav.length - at) >> 1;
  const count = Math.floor(n * 16000 / rate); const out = Buffer.alloc(44 + count * 2 + 32000);
  wav.copy(out, 0, 0, 44); out.write('data', 36, 'latin1'); out.writeUInt32LE(16000, 24); out.writeUInt32LE(32000, 28); out.writeUInt32LE(out.length - 44, 40); out.writeUInt32LE(out.length - 8, 4);
  for (let i = 0; i < count; i++) { const p = i * rate / 16000; const a = Math.floor(p); const s = (k) => (k < n ? wav.readInt16LE(at + k * 2) : 0); out.writeInt16LE(Math.round(s(a) + (s(a + 1) - s(a)) * (p - a)), 44 + i * 2); }
  return out;
}

(async () => {
  const piper = new Piper(dir); const whisper = new Whisper(dir); let voices = []; let apps = [];
  await check('voice list', async () => { voices = await piper.catalog(); must(voices.length > 50, 'too few voices'); return `${voices.length} voices`; });
  const pick = (k) => voices.find((v) => v.key === k);
  await check('voice sample', async () => { const s = await piper.sample(pick('de_DE-thorsten-medium')); must(s.length > 5000, 'too small'); });
  await check('install Piper', () => piper.installEngine());
  for (const k of ['de_DE-thorsten-medium', 'en_US-lessac-medium']) await check(`install voice ${k}`, () => piper.installVoice(pick(k)));
  await check('install Whisper', () => whisper.install());
  await check('list of programs', async () => { apps = await Actions.listApps(); must(apps.length > 3, 'empty'); return `${apps.length} programs, for example ${apps.slice(0, 3).map((a) => a.name).join(', ')}`; });
  const hear = async (key, sentence, id) => {
    const wav = to16k(await piper.say(key, sentence)); const ctx = { name: 'Sunny', apps: [...apps, { name: 'Spotify', id: 'x' }, { name: 'Discord', id: 'y' }] };
    const text = await whisper.listen(wav, { languages: key.startsWith('de') ? ['de', 'en'] : ['en', 'de'], prompt: (l) => Commands.hearingHint(l, ctx), isCommand: (s) => Commands.parseAll(s, ctx).length > 0 });
    const got = Commands.parseAll(text, ctx).map((c) => c.label || c.id);
    must(got.join() === id, `heard "${text}" -> ${got}`);
    return `"${text}" -> ${got}`;
  };
  await check('hear English', () => hear('en_US-lessac-medium', 'Open Spotify.', 'Spotify'));
  await check('hear two tasks', () => hear('en_US-lessac-medium', 'Open Discord and play lofi.', 'Discord,play'));
  await check('hear German', () => hear('de_DE-thorsten-medium', 'Öffne den Ordner Downloads.', 'Downloads'));
  await check('German voices with umlauts', async () => { must((await piper.say('de_DE-thorsten-medium', 'Größer, schöner, süßer!')).length > 9000, 'no sound'); });
  await check('second sentence is quick', async () => { const t = Date.now(); await piper.say('en_US-lessac-medium', 'Hello there.'); must(Date.now() - t < 3000, 'slow'); });
  await check('graphics card', async () => { const hw = await detect(); return { ...hw, picks: recommend(hw).picks.map((p) => p.id) }; });
  await check('open windows', async () => `${(await Actions.findWindows('a')).length} found`);
  await check('memory use', async () => Actions.list(await Actions.ps('hungry')).map((p) => p.n).join(', '));
  await check('volume keys', () => Actions.ps('keys', '174*1,175*1').then(() => undefined));
  await check('dark mode', async () => { await Actions.ps('theme', 0); await Actions.ps('theme', 1); });
  await check('weather', () => Actions.weather('Berlin', false));
  await check('YouTube', async () => { const v = await Actions.findVideo('lofi'); must(v, 'no video found'); return v; }, { optional: true });
  if (process.argv.includes('--ollama')) {
    const ollama = new Ollama(dir);
    await check('install Ollama', async () => { if (!(await ollama.start())) await ollama.install(); });
    await check('load the fastest model', () => ollama.pull('gemma3:1b', () => {}));
    await check('speed', async () => `${Math.round(await ollama.measure('gemma3:1b'))} tokens per second`);
    await check('answer', async () => { let s = ''; for await (const x of ollama.chat('gemma3:1b', [{ role: 'user', content: 'What is the capital of France? One word.' }])) s += x; must(/paris/i.test(s), s); return s.trim(); });
    await check('model picks a command', async () => { const c = Commands.fromModel(await ollama.pick('gemma3:1b', 'fire up discord', Object.keys(Commands.MODEL_CHOICES)), { apps: [{ name: 'Discord', id: 'd' }] }); must(c && c.label === 'Discord', JSON.stringify(c)); }, { optional: true });
    ollama.stop();
  }
  piper.stop(); whisper.stop();
  console.log(failed ? `${failed} failed` : 'all good');
  process.exit(failed ? 1 : 0);
})();
