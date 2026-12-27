// Puts the browser demo together in docs/demo: the real interface and the real
// command, feeling and privacy code, on a make-believe desktop from demo/.
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..'); const out = path.join(root, 'docs/demo');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(out, f), s);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
for (const f of ['index.html', 'desktop.css', 'desktop.js', 'frame.js', 'browser-voice.js', 'pet-touch.js']) write(f, read(`demo/${f}`));
for (const f of fs.readdirSync(path.join(root, 'demo/samples'))) fs.copyFileSync(path.join(root, 'demo/samples', f), path.join(out, f));
for (const f of ['font.css', 'i18n.js', 'sprites.js', 'voice.js', 'recorder-worklet.js', 'pet.js', 'pet.css', 'setup.js', 'setup.css', 'welcome.js', 'welcome.css']) write(f, read(`src/ui/${f}`));
for (const f of fs.readdirSync(path.join(root, 'src/ui/fonts'))) fs.copyFileSync(path.join(root, 'src/ui/fonts', f), path.join(out, 'fonts', f));
for (const kind of ['pet', 'setup', 'welcome']) {
  let html = read(`src/ui/${kind}.html`).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace(/<script src/, `<script src="frame.js" data-kind="${kind}"></script><script src`);
  html = html.replace('<script src="voice.js"></script>', '<script src="voice.js"></script><script src="browser-voice.js"></script>');
  if (kind === 'pet') html = html.replace('</body>', '  <script src="pet-touch.js"></script>\n</body>');
  write(`${kind}.html`, html.replace(/^<!doctype html>/i, '<!DOCTYPE html>'));
}
const modules = ['privacy', 'commands', 'mood', 'text'].map((m) => `define('./${m}', (module, require) => {\n${read(`src/lib/${m}.js`)}\n});`).join('\n');
write('brain.js', `// Made by build/make-demo.js from src/lib. Edit the files there.\nconst parts = {}; const define = (n, f) => { parts[n] = { f }; };\nconst need = (n) => { const p = parts[n]; if (!p.module) { p.module = { exports: {} }; p.f(p.module, need); } return p.module.exports; };\n${modules}\n`);
