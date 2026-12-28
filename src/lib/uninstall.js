// Starts the uninstaller that comes with the app. It is also copied into the
// data folder, together with a note of what Pixpaw has put on this computer.
const fs = require('fs'); const os = require('os'); const path = require('path');
const { spawn } = require('child_process');
const { bundled } = require('./download');

const MAC = process.platform === 'darwin';
const NAME = MAC ? 'Uninstall Pixpaw.app' : 'Uninstall Pixpaw.exe';
const appFile = () => (MAC ? process.execPath.replace(/(\.app)\/.*$/, '$1') : process.env.PORTABLE_EXECUTABLE_FILE || process.execPath);

function note(dir, { ui, model, pulled, ollamaOurs }) {
  // Older versions did not write down what they had downloaded.
  const models = [...new Set([...pulled, model].filter(Boolean))];
  const lines = [`exe=${appFile()}`, `lang=${ui}`, `ollama=${ollamaOurs || (MAC && fs.existsSync(path.join(dir, 'Ollama.app'))) ? 'ours' : 'other'}`, ...models.map((m) => `model=${m}`)];
  fs.writeFileSync(path.join(dir, 'install.txt'), `${lines.join('\n')}\n`);
}
// Puts the uninstaller where people look for it.
function place(dir) {
  const from = bundled(NAME); const to = path.join(dir, NAME);
  if (!fs.existsSync(from)) return;
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true, verbatimSymlinks: true });
}
function start(dir, { ollama, pictures }) {
  const args = ['--wait', String(process.pid), ...(ollama ? ['--ollama'] : []), ...(pictures ? ['--pictures'] : [])];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pixpaw-uninstall-'));
  if (MAC) {
    const file = path.join(tmp, 'uninstall.sh'); fs.copyFileSync(bundled('uninstall.sh'), file); fs.copyFileSync(bundled('progress.js'), path.join(tmp, 'progress.js'));
    spawn('/bin/bash', [file, '--window', ...args], { cwd: '/', detached: true, stdio: 'ignore' }).unref();
  } else {
    const file = path.join(tmp, 'Pixpaw-Uninstall-app.exe'); fs.copyFileSync(bundled(NAME), file);
    spawn(file, ['--yes', ...args, ...(process.env.PIXPAW_QUIET ? ['--auto'] : [])], { cwd: os.tmpdir(), detached: true, stdio: 'ignore' }).unref();
  }
}
module.exports = { note, place, start, available: () => fs.existsSync(bundled(MAC ? 'uninstall.sh' : NAME)) };
