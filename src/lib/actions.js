// Does what commands.js understood. Every value from the user goes to
// PowerShell through the environment and never becomes part of a script.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { span } = require('./commands');
const { cleanEnv } = require('./signed');
const Mac = require('./mac');

const SCRIPTS = {
  apps: 'Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress',
  windows: 'Get-Process | Where-Object { $_.MainWindowTitle } | Select-Object Id,ProcessName,MainWindowTitle | ConvertTo-Json -Compress',
  close: '$env:PX.Split(",") | ForEach-Object { $p = Get-Process -Id ([int]$_) -ErrorAction SilentlyContinue; if ($p) { [void]$p.CloseMainWindow() } }',
  focus: '[void](New-Object -ComObject WScript.Shell).AppActivate([int]$env:PX)',
  // Media keys. PX is a list such as 174*50,175*15 (key * how often).
  keys: '$w = New-Object -ComObject WScript.Shell; $env:PX.Split(",") | ForEach-Object { $k, $n = $_.Split("*"); 1..[int]$n | ForEach-Object { $w.SendKeys([string][char][int]$k) } }',
  winKey: `Add-Type -Namespace Px -Name K -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, System.UIntPtr e);'
$z = [System.UIntPtr]::Zero; $k = [byte][int]$env:PX
[Px.K]::keybd_event(0x5B, 0, 0, $z); [Px.K]::keybd_event($k, 0, 0, $z); [Px.K]::keybd_event($k, 0, 2, $z); [Px.K]::keybd_event(0x5B, 0, 2, $z)`,
  brightness: '$m = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop; $m | Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte][int]$env:PX } -ErrorAction Stop | Out-Null',
  theme: '$k = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize"; Set-ItemProperty $k AppsUseLightTheme ([int]$env:PX) -Type DWord; Set-ItemProperty $k SystemUsesLightTheme ([int]$env:PX) -Type DWord',
  minimize: '(New-Object -ComObject Shell.Application).MinimizeAll()',
  restore: '(New-Object -ComObject Shell.Application).UndoMinimizeALL()',
  sleep: 'Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState("Suspend", $false, $false)',
  trash: 'Clear-RecycleBin -Force -ErrorAction SilentlyContinue',
  battery: '(Get-CimInstance Win32_Battery | Select-Object -First 1).EstimatedChargeRemaining',
  hungry: 'Get-Process | Group-Object ProcessName | ForEach-Object { [pscustomobject]@{ n = $_.Name; m = ($_.Group | Measure-Object WorkingSet64 -Sum).Sum } } | Sort-Object m -Descending | Select-Object -First 3 | ConvertTo-Json -Compress',
};

function ps(name, value = '') {
  if (process.platform === 'darwin') return Promise.resolve().then(() => Mac.does(name, String(value))).then((x) => x || '');
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') { reject(new Error('Windows only')); return; }
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ${SCRIPTS[name]}`],
      { windowsHide: true, timeout: 20000, maxBuffer: 8e6, env: cleanEnv({ PX: String(value) }) }, (err, out) => (err ? reject(err) : resolve(String(out).trim())));
  });
}
const list = (json) => { const v = json ? JSON.parse(json) : []; return Array.isArray(v) ? v : [v]; };
const start = (exe, args) => new Promise((resolve, reject) => { const p = spawn(exe, args, { detached: true, stdio: 'ignore' }); p.on('error', reject); p.on('spawn', () => { p.unref(); resolve(); }); });

const listApps = async () => list(await ps('apps')).filter((a) => a.Name && a.AppID).map((a) => ({ name: a.Name, id: a.AppID }));

async function findWindows(name) {
  const want = name.toLowerCase().replace(/\s+/g, '');
  return list(await ps('windows')).filter((w) => w.Id !== process.pid && !/^pixpaw/i.test(w.ProcessName)
    && (w.ProcessName.toLowerCase().includes(want) || want.includes(w.ProcessName.toLowerCase()) || w.MainWindowTitle.toLowerCase().replace(/\s+/g, '').includes(want)));
}

async function findFiles(name, roots, limit = 5) {
  const words = name.toLowerCase().split(/\s+/).filter(Boolean); const hits = []; const until = Date.now() + 6000;
  const queue = roots.map((dir) => [dir, 0]);
  while (queue.length && Date.now() < until && hits.length < 200) {
    const [dir, depth] = queue.shift();
    const entries = await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules' || e.isSymbolicLink()) continue;
      const full = path.join(dir, e.name); const low = e.name.toLowerCase();
      if (words.every((w) => low.includes(w))) hits.push(full);
      if (e.isDirectory() && depth < 6) queue.push([full, depth + 1]);
    }
  }
  const dated = await Promise.all(hits.map(async (f) => [f, (await fs.promises.stat(f).catch(() => ({ mtimeMs: 0 }))).mtimeMs]));
  return dated.sort((a, b) => b[1] - a[1]).slice(0, limit).map(([f]) => f);
}

async function weather(place, de) {
  const geo = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=${de ? 'de' : 'en'}&name=${encodeURIComponent(place)}`)).json();
  const at = geo.results && geo.results[0];
  if (!at) return null;
  const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${at.latitude}&longitude=${at.longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2`)).json();
  const code = w.current.weather_code; const r = Math.round; const d = w.daily;
  const sky = [[0, 'klar', 'clear'], [3, 'bewölkt', 'cloudy'], [48, 'neblig', 'foggy'], [57, 'Nieselregen', 'drizzle'], [67, 'regnerisch', 'rainy'], [77, 'Schnee', 'snowy'], [82, 'Regenschauer', 'showers'], [86, 'Schneeschauer', 'snow showers'], [99, 'Gewitter', 'thunderstorms']].find(([max]) => code <= max);
  return de
    ? `In ${at.name} sind es ${r(w.current.temperature_2m)} Grad, ${sky[1]}. Heute bis ${r(d.temperature_2m_max[0])} Grad, Regenrisiko ${d.precipitation_probability_max[0]} Prozent. Morgen ${r(d.temperature_2m_min[1])} bis ${r(d.temperature_2m_max[1])} Grad.`
    : `It is ${r(w.current.temperature_2m)} degrees in ${at.name}, ${sky[2]}. Up to ${r(d.temperature_2m_max[0])} today with a ${d.precipitation_probability_max[0]} percent chance of rain. Tomorrow ${r(d.temperature_2m_min[1])} to ${r(d.temperature_2m_max[1])} degrees.`;
}

// First video of a YouTube search. The page has the results as JSON in it.
function firstVideo(html) {
  const m = /"videoRenderer":\{"videoId":"([\w-]{11})"/.exec(html);
  if (!m) return null;
  const title = /"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/.exec(html.slice(m.index, m.index + 6000));
  let name = ''; try { name = title ? JSON.parse(`"${title[1]}"`) : ''; } catch { /* no title then */ }
  return { url: `https://www.youtube.com/watch?v=${m[1]}`, title: name };
}
async function findVideo(words) {
  const res = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(words)}`, {
    signal: AbortSignal.timeout(8000),
    // SOCS=CAI is what YouTube stores for "reject all" in its cookie question.
    headers: { 'accept-language': 'de,en;q=0.8', cookie: 'SOCS=CAI', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' },
  });
  return res.ok ? firstVideo(await res.text()) : null;
}

const cpuLoad = async () => {
  const snap = () => os.cpus().reduce((s, c) => { const t = Object.values(c.times).reduce((a, b) => a + b, 0); return [s[0] + c.times.idle, s[1] + t]; }, [0, 0]);
  const a = snap(); await new Promise((r) => setTimeout(r, 400)); const b = snap();
  return Math.round(100 * (1 - (b[0] - a[0]) / Math.max(1, b[1] - a[1])));
};

module.exports = { findVideo, firstVideo, ps, start, listApps, findWindows, findFiles, weather, cpuLoad, list, span, SCRIPTS };
