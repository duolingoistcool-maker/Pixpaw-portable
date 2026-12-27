// Speech to text with whisper.cpp, as a small server on this computer only.
const fs = require('fs');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');
const { bundled, download, extract } = require('./download');
const { ensureRuntime } = require('./signed');

const ENGINE = 'https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.5/whisper-bin-x64.zip';
const ENGINE_SHA256 = '2a0e85915d0ff9e2a1d1b45b19973f05fbcdfb51d3af03557454acf6ccaa5e8a';
const MODEL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin';

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer();
  s.on('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

class Whisper {
  constructor(dir) {
    this.dir = path.join(dir, 'whisper');
    this.proc = null;
    this.starting = null;
  }

  exe() { return process.platform === 'darwin' ? bundled('whisper-server') : path.join(this.dir, 'Release', 'whisper-server.exe'); }
  // model.bin is the smaller one that version 0.1 and 0.2 used.
  model() { return ['small.bin', 'model.bin'].find((f) => fs.existsSync(path.join(this.dir, f))); }
  ready() { return fs.existsSync(this.exe()) && Boolean(this.model()); }
  upToDate() { return this.ready() && this.model() === 'small.bin'; }

  // Loads the better model while the old one keeps working.
  async upgrade() {
    await this.install();
    this.stop();
    await fs.promises.rm(path.join(this.dir, 'model.bin'), { force: true }).catch(() => {});
    await this.start();
  }

  async install(onProgress) {
    await fs.promises.mkdir(this.dir, { recursive: true });
    await ensureRuntime(this.dir);
    if (!fs.existsSync(this.exe())) {
      if (process.platform === 'darwin') throw new Error('Speech recognition is missing in this app');
      const zip = path.join(this.dir, 'engine.zip');
      await download(ENGINE, zip, { hash: { algo: 'sha256', value: ENGINE_SHA256 } });
      await extract(zip, this.dir);
      await fs.promises.rm(zip, { force: true });
    }
    await download(MODEL, path.join(this.dir, 'small.bin'), { onProgress });
  }

  start() {
    if (!this.starting) this.starting = this.launch().catch((err) => { this.starting = null; throw err; });
    return this.starting;
  }

  async launch() {
    const port = await freePort();
    const threads = String(Math.min(8, Math.max(2, require('os').cpus().length >> 1)));
    const proc = spawn(this.exe(), ['-m', this.model(), '--host', '127.0.0.1', '--port', String(port), '-t', threads],
      { cwd: this.dir, windowsHide: true, stdio: 'ignore' });
    this.proc = proc;
    let dead = false;
    const end = () => { dead = true; if (this.proc === proc) { this.proc = null; this.starting = null; } };
    proc.on('exit', end);
    proc.on('error', end);
    const url = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 100 && !dead; i++) {
      try { await fetch(url, { signal: AbortSignal.timeout(1000) }); return url; } catch { await new Promise((r) => setTimeout(r, 200)); }
    }
    throw new Error('Speech recognition does not start');
  }

  async once(url, wav, language, prompt) {
    // Whisper always works on 30 seconds. For a short sentence most of that is
    // silence, and leaving it out makes the answer about three times as quick.
    const seconds = (wav.length - 44) / 32000;
    const context = seconds > 25 ? 0 : Math.min(1500, Math.max(512, Math.ceil(seconds * 50) + 128));
    const form = new FormData();
    form.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
    for (const [k, v] of Object.entries({ language, prompt, response_format: 'verbose_json', temperature: '0', suppress_nst: 'true', audio_ctx: String(context) })) form.append(k, v);
    const res = await fetch(url + '/inference', { method: 'POST', body: form });
    if (!res.ok) throw new Error(`Speech recognition failed (HTTP ${res.status})`);
    const out = await res.json(); const parts = out.segments || [];
    // Whisper writes notes such as [BLANK_AUDIO] or (music) for noise.
    let text = String(out.text || '').replace(/\[[^\]]*\]|\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    if (/^(?:programme|programs):/i.test(text) || (text.length > 60 && prompt.includes(text))) text = ''; // it only repeated the hint
    return { text, sure: parts.length ? parts.reduce((s, p) => s + (p.avg_logprob ?? -1), 0) / parts.length : -9 };
  }

  // Tries the languages in order. isCommand(text) says whether a result makes
  // sense; otherwise the result Whisper is more sure about wins.
  async listen(wav, { languages, prompt, isCommand }) {
    const url = await this.start();
    let best = { text: '', sure: -99 };
    for (const lang of languages) {
      const got = await this.once(url, wav, lang, prompt(lang));
      if (!got.text) continue;
      if (isCommand(got.text)) return got.text;
      if (got.sure > best.sure) best = got;
      if (got.sure > -0.25) break;
    }
    return best.text;
  }

  stop() { if (this.proc) this.proc.kill(); this.proc = null; this.starting = null; }
}

module.exports = { Whisper };
