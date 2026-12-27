// Windows: lets every voice of the catalogue say a sentence and reports the
// ones that stay silent. Run it with: npm run voices
const fs = require('fs'); const os = require('os'); const path = require('path');
const { Piper } = require('../src/lib/piper');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pixpaw-voices-'));
const limit = (p, ms) => Promise.race([p, new Promise((_, no) => { setTimeout(() => no(new Error('no answer')), ms); })]);
// Loudest sample of a 16 bit WAV file.
const peak = (wav) => { let m = 0; for (let i = 44; i + 1 < wav.length; i += 2) m = Math.max(m, Math.abs(wav.readInt16LE(i))); return m; };

(async () => {
  const main = new Piper(dir); await main.installEngine();
  const todo = await main.catalog(); const all = todo.length; const bad = [];
  console.log(`${all} voices`);
  const worker = async () => {
    for (let v = todo.shift(); v; v = todo.shift()) {
      const p = new Piper(dir);
      try {
        await main.installVoice(v);
        const wav = await limit(p.say(v.key, `${v.langNative}. 1, 2, 3.`), 40000);
        if (!wav || wav.length < 8000) throw new Error(`only ${wav ? wav.length : 0} bytes`);
        if (peak(wav) < 500) throw new Error('silent sound');
      } catch (err) { bad.push(v.key); console.log(`BAD ${v.key}: ${err.message}`); }
      p.stop();
      await new Promise((r) => setTimeout(r, 300));
      await main.removeVoice(v.key).catch(() => {});
    }
  };
  await worker();
  console.log(`${all - bad.length} of ${all} voices speak`);
  process.exit(0);
})();
