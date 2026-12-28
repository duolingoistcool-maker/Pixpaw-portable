// The conversations of the user, in one file next to the settings. They can be
// kept (the default) or only held in memory until Pixpaw ends.
const fs = require('fs');
const path = require('path');

const MAX_CHATS = 200; const MAX_MESSAGES = 400;
const title = (text) => { const s = text.replace(/\s+/g, ' ').trim(); return s.length > 42 ? `${s.slice(0, 41).trimEnd()}…` : s; };

class Chats {
  constructor(file, keep = true) {
    this.file = file; this.keep = keep; this.all = []; this.current = null;
    if (!keep) return;
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
      this.all = saved.filter((c) => c && typeof c.id === 'string' && Array.isArray(c.messages));
    } catch { /* none yet */ }
  }

  list() { return [...this.all].sort((a, b) => b.at - a.at).map(({ id, title: name, at }) => ({ id, title: name, at })); }
  find(id) { return this.all.find((c) => c.id === id) || null; }

  // A conversation only exists once something was said in it.
  start() { this.current = null; }
  open(id) { const c = this.find(id); this.current = c ? c.id : null; return c ? c.messages : []; }

  // Returns the id, so a late answer still lands in the right conversation.
  add(role, text, { chat = this.current, now = Date.now(), ...extra } = {}) {
    let c = chat && this.find(chat);
    if (!c) {
      c = { id: `${now.toString(36)}${Math.random().toString(36).slice(2, 8)}`, title: title(text), at: now, messages: [] };
      this.all.push(c); this.current = c.id;
    }
    c.messages.push({ role, text, at: now, ...extra }); c.messages = c.messages.slice(-MAX_MESSAGES); c.at = now;
    if (this.all.length > MAX_CHATS) this.all = [...this.all].sort((a, b) => b.at - a.at).slice(0, MAX_CHATS);
    this.save();
    return c.id;
  }

  remove(id) { this.all = this.all.filter((c) => c.id !== id); if (this.current === id) this.current = null; this.save(); }
  clear() { this.all = []; this.current = null; this.save(); }

  // Turning it off deletes the file at once.
  setKeep(keep) { if (keep === this.keep) return; this.keep = keep; this.save(); }

  save() {
    if (!this.keep || !this.all.length) { fs.rmSync(this.file, { force: true }); return; }
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.all));
    fs.renameSync(`${this.file}.tmp`, this.file);
  }

  // What the language model gets to see of an older conversation.
  history(id, n = 12) {
    const c = this.find(id);
    return c ? c.messages.filter((m) => !m.hidden && !m.picture && m.text).slice(-n).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })) : [];
  }

  static asText(c, names) {
    return `# ${c.title}\n\n${c.messages.map((m) => `**${m.role === 'user' ? names.user : names.pet}** (${new Date(m.at).toLocaleString(names.locale)})\n\n${m.text}\n`).join('\n')}`;
  }
}

module.exports = { Chats };
