const fs = require('fs');
const path = require('path');
const { execFile, spawn } = require('child_process');
const Mac = require('./mac');
const { download } = require('./download');
const { runSigned } = require('./signed');
const { MODELS, VISION } = require('./hardware');

const INSTALLER = 'https://ollama.com/download/OllamaSetup.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const closeOllamaWindow = () => new Promise((done) => { execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'), ['/F', '/T', '/IM', 'ollama app.exe'], { windowsHide: true }, (err) => done(!err)); });

class Ollama {
  constructor(dir, base = 'http://127.0.0.1:11434') {
    this.dir = dir;
    this.base = base;
    this.server = null;
  }

  async running() {
    try {
      return (await fetch(this.base + '/api/version', { signal: AbortSignal.timeout(1500) })).ok;
    } catch { return false; }
  }

  exe() {
    const candidates = [path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama.exe')];
    if (process.platform === 'darwin') {
      for (const a of ['/Applications', path.join(process.env.HOME || '', 'Applications'), this.dir]) candidates.push(path.join(a, 'Ollama.app/Contents/Resources/ollama'));
      candidates.push('/opt/homebrew/bin/ollama', '/usr/local/bin/ollama');
    }
    for (const p of (process.env.PATH || '').split(path.delimiter)) {
      candidates.push(path.join(p, process.platform === 'win32' ? 'ollama.exe' : 'ollama'));
    }
    return candidates.find((c) => path.isAbsolute(c) && fs.existsSync(c)) || null;
  }

  async waitUntilUp(seconds) {
    for (let i = 0; i < seconds * 2; i++) {
      if (await this.running()) return true;
      await sleep(500);
    }
    return false;
  }

  // Starts Ollama if it is installed. Returns false if it is not.
  async start() {
    if (await this.running()) return true;
    const exe = this.exe();
    if (!exe) return false;
    if (!this.server) {
      this.server = spawn(exe, ['serve'], { windowsHide: true, stdio: 'ignore' });
      this.server.on('error', () => { this.server = null; });
      this.server.on('exit', () => { this.server = null; });
    }
    return this.waitUntilUp(30);
  }

  async installMac(onProgress) {
    const zip = path.join(this.dir, 'Ollama.zip'); const app = path.join(this.dir, 'Ollama.app');
    await download('https://ollama.com/download/Ollama-darwin.zip', zip, { onProgress });
    await fs.promises.rm(app, { recursive: true, force: true });
    await Mac.run('/usr/bin/ditto', ['-xk', zip, this.dir]);
    await fs.promises.rm(zip, { force: true });
    try { await Mac.signedByOllama(app); } catch {
      await fs.promises.rm(app, { recursive: true, force: true });
      throw new Error('Ollama has no valid signature and was not started');
    }
    if (!(await this.start())) throw new Error('Ollama was installed but does not start');
  }

  async install(onProgress) {
    if (process.platform === 'darwin') { await this.installMac(onProgress); return; }
    if (process.platform !== 'win32') throw new Error('Please install Ollama from https://ollama.com/download');
    await runSigned({ url: INSTALLER, file: path.join(this.dir, 'OllamaSetup.exe'), company: 'Ollama', args: ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART'], onProgress });
    // The installer opens Ollama's own window. Pixpaw only needs the part without one.
    for (let i = 0; i < 8; i++) { await sleep(1000); if (await closeOllamaWindow()) break; }
    if (!(await this.waitUntilUp(5)) && !(await this.start())) throw new Error('Ollama was installed but does not start');
  }

  // What a model can do, as Ollama knows it: vision, thinking ...
  async abilities(model) {
    this.known ??= new Map();
    if (!this.known.has(model)) {
      const res = await fetch(this.base + '/api/show', { method: 'POST', body: JSON.stringify({ model }) }).catch(() => null);
      if (!res || !res.ok) return [];
      this.known.set(model, (await res.json()).capabilities || []);
    }
    return this.known.get(model);
  }
  async canSee(model) { return (await this.abilities(model)).includes('vision'); }
  // The smallest installed model that can see answers soonest.
  async quickestEyes() {
    const all = (await (await fetch(this.base + '/api/tags')).json()).models.sort((a, b) => (a.size || 0) - (b.size || 0));
    for (const m of all) if ((m.size || 1e9) > 1.0e9 && await this.canSee(m.name)) return m.name;
    for (const m of all) if (await this.canSee(m.name)) return m.name;
    return null;
  }

  async models() {
    const res = await fetch(this.base + '/api/tags');
    return (await res.json()).models.map((m) => m.name);
  }

  async *stream(route, body, signal) {
    const res = await fetch(this.base + route, { method: 'POST', body: JSON.stringify(body), signal });
    if (!res.ok) throw new Error(`Ollama: ${(await res.text()).slice(0, 200) || res.status}`);
    const decoder = new TextDecoder();
    let rest = '';
    for await (const chunk of res.body) {
      rest += decoder.decode(chunk, { stream: true });
      const lines = rest.split('\n');
      rest = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        if (msg.error) throw new Error(`Ollama: ${msg.error}`);
        yield msg;
      }
    }
  }

  async pull(model, onProgress) {
    const layers = new Map();
    for await (const msg of this.stream('/api/pull', { model })) {
      if (!msg.digest || !msg.total) continue;
      layers.set(msg.digest, [msg.completed || 0, msg.total]);
      let done = 0; let total = 0;
      for (const [d, t] of layers.values()) { done += d; total += t; }
      onProgress(done, total);
    }
  }

  async options(model) {
    const known = [...MODELS, ...VISION].find((m) => m.id === model);
    // Reasoning models would think for minutes before the first word, and then
    // often have no words left.
    const thinks = (known && known.thinks) || (await this.abilities(model)).includes('thinking');
    return { model, keep_alive: '30m', ...(thinks ? { think: false } : {}) };
  }

  // Loads the model so that the first real answer is quick.
  async warmUp(model) {
    await fetch(this.base + '/api/chat', { method: 'POST', body: JSON.stringify({ model, messages: [], keep_alive: '30m', options: { num_ctx: 4096 } }) });
  }

  // Real speed on this machine, in tokens per second.
  async measure(model) {
    await this.warmUp(model);
    let last = {};
    const messages = [{ role: 'user', content: 'Tell me a short story about a cat.' }];
    for await (const msg of this.stream('/api/chat', { ...(await this.options(model)), messages, options: { num_ctx: 4096, num_predict: 80 } })) last = msg;
    return last.eval_duration ? last.eval_count / (last.eval_duration / 1e9) : 0;
  }

  async *chat(model, messages, signal, { long = false, creative = 0.7, memory = 24 } = {}) {
    const options = { num_ctx: memory > 24 ? 8192 : 4096, num_predict: long ? 1200 : 600, temperature: Math.max(0, Math.min(1.3, creative)) };
    for await (const msg of this.stream('/api/chat', { ...(await this.options(model)), messages, options }, signal)) {
      if (msg.message && msg.message.content) yield msg.message.content;
    }
  }

  // One decision in a fixed form, for tasks on the screen.
  async decide(model, messages, schema, signal, images) {
    const list = images ? [...messages.slice(0, -1), { ...messages[messages.length - 1], images }] : messages;
    const res = await fetch(this.base + '/api/chat', { method: 'POST', signal: AbortSignal.any([AbortSignal.timeout(180000), ...(signal ? [signal] : [])]), body: JSON.stringify({ ...(await this.options(model)), stream: false, format: schema, messages: list, options: { num_ctx: 8192, num_predict: 220, temperature: 0.1 } }) });
    const msg = await res.json(); if (msg.error) throw new Error(`Ollama: ${msg.error}`);
    return JSON.parse(msg.message.content);
  }

  // Asks the model which of the known commands was meant.
  async pick(model, text, choices) {
    const system = `Decide which computer command the user wants. Commands: ${choices.join(', ')}. "value" is the name, number or text the command needs. Use "none" for questions and small talk.
Examples: "fire up spotify" -> {"command":"app","value":"spotify"}. "it is too loud" -> {"command":"quieter","value":""}. "show me a joke" -> {"command":"none","value":""}.`;
    const res = await fetch(this.base + '/api/chat', { method: 'POST', signal: AbortSignal.timeout(6000), body: JSON.stringify({
      ...(await this.options(model)), stream: false, options: { num_ctx: 4096, num_predict: 60, temperature: 0 }, messages: [{ role: 'system', content: system }, { role: 'user', content: text }],
      format: { type: 'object', properties: { command: { type: 'string', enum: [...choices, 'none'] }, value: { type: 'string' } }, required: ['command', 'value'] },
    }) });
    return JSON.parse((await res.json()).message.content);
  }

  stop() { if (this.server) this.server.kill(); }
}

module.exports = { Ollama };
