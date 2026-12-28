const fs = require('fs');
const path = require('path');

const DEFAULTS = { ready: false, name: '', species: 'cat', coat: 0, color: null, voice: null, pitch: 1.1, volume: 0.9, muted: false, pattern: 'natural', patternColor: null, traits: [], favourites: {}, rules: [], answers: 'normal', creative: 0.7, memory: 24, version: 0, oldVoice: null, keepChats: true, walk: true, taskModel: null, deskAt: null, talkKey: true, window: null, micId: null, micLabel: null, facts: [], reminders: [], follow: false, trust: false, guard: true, accepted: null, pulled: [], ollamaOurs: false, acceptedAt: null, hearLang: 'both', mood: 60, model: null, speed: 0, mic: true, autostart: false, ui: 'en' };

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

// Version 0.7 turned the pet on the desktop into a program with a window. It
// starts in English for everybody; German is one click away in the settings.
function upgrade(store) {
  if (store.data.version >= 7) return;
  const { voice } = store.data;
  const other = voice && !voice.startsWith('en') ? { voice: null, oldVoice: voice } : {};
  store.set({ version: 7, ui: 'en', follow: false, ...other });
}

module.exports = { Store, upgrade, DEFAULTS };
