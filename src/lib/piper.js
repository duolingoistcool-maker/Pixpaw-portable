// Text to speech with Piper. One process stays open per voice, so the voice
// is loaded once and each sentence takes a fraction of a second.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawn } = require('child_process');
const { bundled, download, extract } = require('./download');
const { ensureRuntime } = require('./signed');

const RELEASE = 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/';
const BUILDS = {
  win32: { file: 'piper_windows_amd64.zip', exe: 'piper.exe', sha256: 'f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea' },
  linux: { file: 'piper_linux_x86_64.tar.gz', exe: 'piper', sha256: 'a50cb45f355b7af1f6d758c1b360717877ba0a398cc8cbe6d2a7a3a26e225992' },
};
const VOICES = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/';

// Some voices list sounds of two characters, such as "aɪ". Piper reads text
// character by character, never uses them, and crashes on Windows because of them.
function usableConfig(config) {
  const map = config.phoneme_id_map || {};
  return { ...config, phoneme_id_map: Object.fromEntries(Object.entries(map).filter(([k]) => [...k].length === 1)) };
}

// These need a newer Piper and stay silent. Checked with: npm run voices
const SILENT = ['st_ZA-google-medium', 'ur_PK-fasih-medium', 'xh_ZA-google-medium', 'zh_CN-xiao_ya-medium'];

// voices.json -> what the voice list needs.
function readCatalog(json) {
  return Object.values(json).map((v) => {
    const names = Object.keys(v.files);
    const onnx = names.find((f) => f.endsWith('.onnx'));
    if (!onnx) return null;
    return {
      key: v.key,
      name: v.name.replace(/_/g, ' '),
      quality: v.quality,
      lang: v.language.code,
      langNative: v.language.name_native,
      langEnglish: v.language.name_english,
      country: v.language.country_english,
      sizeMB: Math.round(v.files[onnx].size_bytes / 1e6),
      sample: path.posix.dirname(onnx) + '/samples/speaker_0.mp3',
      card: path.posix.dirname(onnx) + '/MODEL_CARD',
      files: names.filter((f) => /\.onnx(\.json)?$/.test(f)).map((f) => ({ path: f, md5: v.files[f].md5_digest })),
    };
  }).filter((v) => v && /^[\w-]+$/.test(v.key) && !SILENT.includes(v.key));
}

const MAC = process.platform === 'darwin';
class Piper {
  constructor(dir) {
    this.dir = dir; // everything below is addressed relative to this folder
    this.build = BUILDS[process.platform];
    this.proc = null;
    this.key = null;
    this.waiting = [];
  }

  exe() { return MAC ? bundled('piper', 'piper') : path.join(this.dir, 'piper', this.build.exe); }
  engineReady() { return (MAC || Boolean(this.build)) && fs.existsSync(this.exe()); }

  async installEngine(onProgress) {
    if (MAC) { if (!this.engineReady()) throw new Error('The speech engine is missing in this app'); return; }
    await ensureRuntime(this.dir);
    const archive = path.join(this.dir, this.build.file);
    await download(RELEASE + this.build.file, archive, { onProgress, hash: { algo: 'sha256', value: this.build.sha256 } });
    await extract(archive, this.dir);
    await fs.promises.rm(archive, { force: true });
  }

  async catalog() {
    const cache = path.join(this.dir, 'voices.json');
    try {
      await download(VOICES + 'voices.json', cache);
    } catch (err) {
      if (!fs.existsSync(cache)) throw err;
    }
    return readCatalog(JSON.parse(await fs.promises.readFile(cache, 'utf8')));
  }

  installed() {
    try {
      return fs.readdirSync(path.join(this.dir, 'voices')).filter((f) => f.endsWith('.onnx.json'))
        .map((f) => f.slice(0, -'.onnx.json'.length))
        .filter((k) => fs.existsSync(path.join(this.dir, 'voices', k + '.onnx')));
    } catch { return []; }
  }

  async sample(voice) {
    const res = await fetch(VOICES + voice.sample);
    if (!res.ok) throw new Error(`No sample (HTTP ${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }

  async installVoice(voice, onProgress) {
    // The small .json goes last: a voice only counts as installed with both.
    const files = [...voice.files].sort((a, b) => a.path.length - b.path.length);
    for (const f of files) {
      await download(VOICES + f.path, path.join(this.dir, 'voices', path.posix.basename(f.path)),
        { hash: { algo: 'md5', value: f.md5 }, onProgress: f.path.endsWith('.onnx') ? onProgress : undefined });
    }
  }

  async removeVoice(key) {
    if (!this.installed().includes(key)) return;
    if (this.key === key) this.stop();
    for (const ext of ['.onnx.json', '.onnx']) await fs.promises.rm(path.join(this.dir, 'voices', key + ext), { force: true });
  }

  use(key) {
    if (this.proc && this.key === key) return;
    this.stop();
    fs.mkdirSync(path.join(this.dir, 'speech'), { recursive: true });
    this.key = key;
    const config = JSON.parse(fs.readFileSync(path.join(this.dir, 'voices', `${key}.onnx.json`), 'utf8'));
    fs.writeFileSync(path.join(this.dir, 'speech', 'config.json'), JSON.stringify(usableConfig(config)));
    // Relative paths: Piper on Windows cannot open paths with umlauts.
    const proc = spawn(this.exe(), ['-m', `voices/${key}.onnx`, '-c', 'speech/config.json', '--output_dir', 'speech', '--espeak_data', MAC ? bundled('piper', 'espeak-ng-data') : 'piper/espeak-ng-data', '-q'],
      { cwd: this.dir, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], ...(MAC ? { env: { ...process.env, DYLD_LIBRARY_PATH: bundled('piper') } } : {}) });
    const waiting = [];
    const fail = () => {
      waiting.splice(0).forEach((w) => w.reject(new Error('The voice stopped working')));
      if (this.proc === proc) this.proc = null;
    };
    proc.on('error', fail);
    proc.on('exit', fail);
    proc.stdin.on('error', () => {});
    readline.createInterface({ input: proc.stdout }).on('line', (line) => {
      const job = waiting.shift();
      if (job) job.resolve(line.trim());
    });
    this.proc = proc;
    this.waiting = waiting;
  }

  // Returns the sentence as WAV data. If the voice hangs or crashes, it is
  // started again once before giving up.
  async say(key, text) {
    try { return await this.speak(key, text); } catch (err) {
      console.error(`${key}: ${err.message}, trying again`);
      if (this.key === key) this.stop();
      return this.speak(key, text);
    }
  }

  // After a download: does this voice really make a sound here?
  async works(key) {
    const wav = await this.say(key, '1, 2, 3.').catch(() => null);
    return Boolean(wav && wav.length > 4000);
  }

  async speak(key, text) {
    this.use(key);
    const line = text.replace(/\s+/g, ' ').trim();
    if (!line) return null;
    const proc = this.proc;
    const file = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => proc.kill(), 20000); // the exit rejects every waiting sentence
      const end = (fn) => (value) => { clearTimeout(timer); fn(value); };
      this.waiting.push({ resolve: end(resolve), reject: end(reject) });
      this.proc.stdin.write(line + '\n');
    });
    const full = path.resolve(this.dir, file);
    const wav = await fs.promises.readFile(full);
    fs.promises.rm(full, { force: true }).catch(() => {});
    return wav;
  }

  stop() {
    if (this.proc) this.proc.kill();
    this.proc = null;
    this.key = null;
  }
}

module.exports = { usableConfig, Piper, readCatalog, VOICES };
