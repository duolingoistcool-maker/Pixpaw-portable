// Builds the small helper programs of this system into vendor/: the uninstaller
// from uninstall/ and, on Windows, the hands from hands/.
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'); const src = path.join(root, 'uninstall');
if (process.platform === 'win32') {
  const out = path.join(root, 'vendor/win'); fs.mkdirSync(out, { recursive: true });
  // An .ico may contain a .png; 256 pixels are written as 0.
  const { png, rgba } = require('./make-icon'); const S = require('../src/ui/sprites'); const px = S.draw('cat', { coat: 0 }); const k = 7; const ox = (256 - S.W * k) >> 1; const oy = (256 - S.H * k) >> 1;
  const image = png(256, 256, (x, y) => rgba((px[Math.floor((y - oy) / k)] || [])[Math.floor((x - ox) / k)]));
  const head = Buffer.alloc(22); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(image.length, 14); head.writeUInt32LE(22, 18);
  fs.writeFileSync(path.join(out, 'cat.ico'), Buffer.concat([head, image]));
  const csc = path.join(process.env.SystemRoot || 'C:\\Windows', 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
  execFileSync(csc, ['/nologo', '/target:winexe', '/codepage:65001', '/optimize+', `/win32icon:${path.join(out, 'cat.ico')}`, '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll', '/r:System.Core.dll', `/out:${path.join(out, 'Uninstall Pixpaw.exe')}`, path.join(src, 'Uninstall.cs')], { stdio: 'inherit' });
  // The part that reads and presses things in other windows.
  const net = path.join(process.env.SystemRoot || 'C:\\Windows', 'Microsoft.NET/Framework64/v4.0.30319'); const wpf = path.join(net, 'WPF');
  execFileSync(csc, ['/nologo', '/target:winexe', '/codepage:65001', '/optimize+', `/win32icon:${path.join(out, 'cat.ico')}`, `/lib:${wpf}`, '/r:UIAutomationClient.dll', '/r:UIAutomationTypes.dll', '/r:WindowsBase.dll', '/r:System.Web.Extensions.dll', '/r:System.Core.dll', `/out:${path.join(out, 'Pixpaw Hands.exe')}`, path.join(root, 'hands/Hands.cs')], { stdio: 'inherit' });
  fs.rmSync(path.join(out, 'cat.ico'));
} else if (process.platform === 'darwin') {
  const out = path.join(root, 'vendor/mac'); const app = path.join(out, 'Uninstall Pixpaw.app'); fs.mkdirSync(out, { recursive: true }); fs.rmSync(app, { recursive: true, force: true });
  execFileSync('/usr/bin/osacompile', ['-o', app, path.join(src, 'Uninstall.applescript')], { stdio: 'inherit' });
  for (const dir of [path.join(app, 'Contents/Resources'), out]) for (const f of ['uninstall.sh', 'progress.js']) fs.copyFileSync(path.join(src, f), path.join(dir, f));
  execFileSync('/usr/bin/codesign', ['--force', '-s', '-', app], { stdio: 'inherit' });
}
