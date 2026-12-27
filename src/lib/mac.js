// What src/lib/actions.js does with PowerShell on Windows, for macOS. As there,
// values from the user only travel through the environment.
const fs = require('fs'); const os = require('os'); const path = require('path');
const { execFile } = require('child_process');

const run = (cmd, args, value) => new Promise((resolve, reject) => {
  execFile(cmd, args, { timeout: 30000, maxBuffer: 8e6, env: { ...process.env, PX: String(value ?? '') } }, (err, out) => (err ? reject(err) : resolve(String(out).trim())));
});
const JXA = "ObjC.import('AppKit'); const px = ObjC.unwrap($.NSProcessInfo.processInfo.environment.objectForKey('PX')) || ''; const running = () => { const a = $.NSWorkspace.sharedWorkspace.runningApplications; const l = []; for (let i = 0; i < a.count; i++) l.push(a.objectAtIndex(i)); return l.filter((x) => Number(x.activationPolicy) === 0); }; const pid = (x) => Number(x.processIdentifier);\n";
const jxa = (script, value) => run('/usr/bin/osascript', ['-l', 'JavaScript', '-e', JXA + script], value);
const osa = (script) => run('/usr/bin/osascript', ['-e', script]);

async function volume(change) {
  const [level, muted] = (await osa('set v to (get volume settings)\nreturn (output volume of v as text) & "," & (output muted of v as text)')).split(',');
  const now = change(Number(level) || 0, muted === 'true');
  if (now.muted !== undefined) await osa(`set volume output muted ${now.muted}`);
  if (now.level !== undefined) await osa(`set volume output volume ${Math.max(0, Math.min(100, Math.round(now.level)))} without output muted`);
}
async function media(what) {
  const open = JSON.parse(await jxa("JSON.stringify(running().map((x) => ObjC.unwrap(x.bundleIdentifier)))"));
  const player = ['com.spotify.client', 'com.apple.Music'].find((id) => open.includes(id));
  if (!player) throw new Error('No music app is open');
  await osa(`tell application id "${player}" to ${what}`);
}

const DO = {
  async apps() {
    const dirs = ['/Applications', '/Applications/Utilities', '/System/Applications', '/System/Applications/Utilities', path.join(os.homedir(), 'Applications')];
    const found = dirs.flatMap((d) => { try { return fs.readdirSync(d).filter((f) => f.endsWith('.app')).map((f) => path.join(d, f)); } catch { return []; } });
    if (fs.existsSync('/System/Library/CoreServices/Finder.app')) found.push('/System/Library/CoreServices/Finder.app');
    // The name on the disk is English, people say the one they see.
    const shown = JSON.parse(await jxa("JSON.stringify(JSON.parse(px).map((p) => ObjC.unwrap($.NSFileManager.defaultManager.displayNameAtPath(p))))", JSON.stringify(found)));
    const list = [];
    found.forEach((p, i) => { for (const n of new Set([path.basename(p, '.app'), String(shown[i]).replace(/\.app$/, '')])) list.push({ Name: n, AppID: p }); });
    return JSON.stringify(list);
  },
  windows: () => jxa("JSON.stringify(running().map((x) => ({ Id: pid(x), ProcessName: ObjC.unwrap(x.localizedName) || '', MainWindowTitle: ObjC.unwrap(x.localizedName) || '' })).filter((x) => x.ProcessName))"),
  close: (v) => jxa("const ids = px.split(',').map(Number); running().filter((x) => ids.includes(pid(x))).forEach((x) => x.terminate); 'ok'", v),
  focus: (v) => jxa("running().filter((x) => pid(x) === Number(px)).forEach((x) => { x.unhide; x.activateWithOptions(3); }); 'ok'", v),
  // The same lists as on Windows, such as 174*50,175*15: key * how often, 2 percent each.
  async keys(v) {
    const list = v.split(',').map((x) => x.split('*').map(Number));
    const [key] = list[0];
    if (key === 173) return volume((_, muted) => ({ muted: !muted }));
    if (key === 179) return media('playpause');
    if (key === 176) return media('next track');
    if (key === 177) return media('previous track');
    return volume((level) => ({ level: list.reduce((l, [k, n]) => Math.max(0, Math.min(100, l + (k === 175 ? 2 : -2) * n)), level) }));
  },
  theme: (v) => osa(`tell application "System Events" to tell appearance preferences to set dark mode to ${Number(v) === 0}`),
  minimize: () => jxa("const me = Number(px); running().filter((x) => pid(x) !== me).forEach((x) => x.hide); 'ok'", process.pid),
  restore: () => jxa("running().filter((x) => x.hidden).forEach((x) => x.unhide); 'ok'"),
  winKey(v) { if (Number(v) === 0x09) return run('/usr/bin/open', ['-a', 'Mission Control']); throw new Error('Not on a Mac'); },
  brightness() { throw new Error('Not on a Mac'); },
  sleep: () => run('/usr/bin/pmset', ['sleepnow']),
  lock: () => run('/usr/bin/pmset', ['displaysleepnow']),
  trash: () => osa('tell application "Finder" to if (count of items in trash) > 0 then empty trash'),
  snip: () => run('/usr/sbin/screencapture', ['-ic']).catch(() => ''),
  shutdown: () => osa('tell application "System Events" to shut down'),
  restart: () => osa('tell application "System Events" to restart'),
  battery: async () => (/(\d+)%/.exec(await run('/usr/bin/pmset', ['-g', 'batt'])) || [])[1] || '',
  async hungry() {
    const sum = {};
    for (const line of (await run('/bin/ps', ['-Aceo', 'rss=,comm='])).split('\n')) { const m = /^\s*(\d+)\s+(.+)$/.exec(line); if (m) { const n = m[2].replace(/ Helper.*$/, ''); sum[n] = (sum[n] || 0) + Number(m[1]) * 1024; } }
    return JSON.stringify(Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, m]) => ({ n, m })));
  },
};

const PANES = { 'network-wifi': 'com.apple.wifi-settings-extension', bluetooth: 'com.apple.BluetoothSettings', display: 'com.apple.Displays-Settings.extension', sound: 'com.apple.Sound-Settings.extension', windowsupdate: 'com.apple.Software-Update-Settings.extension', storagesense: 'com.apple.settings.Storage', batterysaver: 'com.apple.Battery-Settings.extension', mousetouchpad: 'com.apple.Trackpad-Settings.extension', 'privacy-microphone': 'com.apple.preference.security?Privacy_Microphone', startupapps: 'com.apple.LoginItems-Settings.extension', regionlanguage: 'com.apple.Localization-Settings.extension', notifications: 'com.apple.Notifications-Settings.extension', nightlight: 'com.apple.Displays-Settings.extension', 'personalization-background': 'com.apple.Wallpaper-Settings.extension', 'network-status': 'com.apple.Network-Settings.extension', printers: 'com.apple.Print-Scan-Settings.extension', yourinfo: 'com.apple.systempreferences.AppleIDSettings', dateandtime: 'com.apple.Date-Time-Settings.extension' };
const settingsUrl = (page) => `x-apple.systempreferences:${PANES[page] || ''}`;

// Ollama comes as an app in a zip. It is only started if its signature is
// intact and from Ollama's own Apple developer account.
async function signedByOllama(app) {
  await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', app]);
  await run('/usr/bin/codesign', ['--verify', '-R=anchor apple generic and certificate leaf[subject.OU] = "3MU9H2V9Y9"', app]);
}
module.exports = { run, does: (name, value) => { if (!DO[name]) throw new Error(`Not on a Mac: ${name}`); return DO[name](value); }, settingsUrl, signedByOllama };
