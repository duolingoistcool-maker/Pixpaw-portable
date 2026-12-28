// Talks to "Pixpaw Hands.exe", which reads and presses things in other windows.
// It only runs during a task and ends with it.
const { spawn } = require('child_process');
const fs = require('fs');
const readline = require('readline');
const { bundled } = require('./download');

const FILE = 'Pixpaw Hands.exe';
class Hands {
  constructor() { this.child = null; this.waiting = new Map(); this.next = 1; }
  static available() { return process.platform === 'win32' && fs.existsSync(bundled(FILE)); }

  start() {
    if (this.child) return;
    const child = spawn(bundled(FILE), [String(process.pid)], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    this.child = child;
    const end = () => { if (this.child === child) this.child = null; for (const { reject } of this.waiting.values()) reject(new Error('stopped')); this.waiting.clear(); };
    child.on('error', end); child.on('exit', end); child.stdin.on('error', () => {});
    readline.createInterface({ input: child.stdout }).on('line', (line) => {
      let msg; try { msg = JSON.parse(line); } catch { return; }
      const w = this.waiting.get(msg.id); if (!w) return;
      this.waiting.delete(msg.id); clearTimeout(w.timer);
      if (msg.error) w.reject(new Error(msg.error)); else w.resolve(msg.result);
    });
  }
  ask(what, more = {}) {
    this.start();
    return new Promise((resolve, reject) => {
      const id = this.next++;
      const timer = setTimeout(() => { this.waiting.delete(id); reject(new Error('too slow')); }, 25000);
      this.waiting.set(id, { resolve, reject, timer });
      this.child.stdin.write(`${JSON.stringify({ id, do: what, ...more })}\n`);
    });
  }
  stop() { if (this.child) this.child.kill(); this.child = null; }
}
module.exports = { Hands };
