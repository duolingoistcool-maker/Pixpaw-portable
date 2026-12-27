const fs = require('fs');
const path = require('path');

const DEFAULTS = { ready: false, name: '', species: 'cat', coat: 0, color: null, voice: null, pitch: 1.1, volume: 0.9, muted: false, pattern: 'natural', patternColor: null, micId: null, micLabel: null, facts: [], reminders: [], follow: true, trust: false, guard: true, accepted: null, pulled: [], ollamaOurs: false, acceptedAt: null, hearLang: 'both', mood: 60, sulkUntil: 0, sorrys: 0, seen: 0, model: null, speed: 0, mic: true, scale: 5, position: null, autostart: false, ui: null };

class Store {
  constructor(file) {
    this.file = file;
    let saved = {};
    try { saved = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first start */ }
    this.data = { ...DEFAULTS, ...saved };
  }

  set(patch) {
    for (const k of Object.keys(patch)) if (k in DEFAULTS) this.data[k] = patch[k];
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.data, null, 2));
    fs.renameSync(this.file + '.tmp', this.file);
    return this.data;
  }
}

module.exports = { Store, DEFAULTS };
