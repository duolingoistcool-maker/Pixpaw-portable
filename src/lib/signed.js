// Downloads and runs an installer, but only if Windows says it is validly
// signed by the company it should come from.
const fs = require('fs');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { download } = require('./download');

// Started from PowerShell 7, its module path breaks the built-in PowerShell.
function cleanEnv(extra) {
  const env = { ...process.env, ...extra };
  for (const k of Object.keys(env)) if (/^psmodulepath$/i.test(k)) delete env[k];
  return env;
}

const CHECK = '$s = Get-AuthenticodeSignature -LiteralPath $env:PIXPAW_FILE; "$($s.Status)|$($s.SignerCertificate.Subject)"';

function signedBy(file, company) {
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', CHECK],
      { windowsHide: true, env: cleanEnv({ PIXPAW_FILE: file }) },
      (err, out) => resolve(!err && String(out).trim().startsWith('Valid|') && String(out).includes(company)));
  });
}

async function runSigned({ url, file, company, args, okCodes = [0], onProgress }) {
  await download(url, file, { onProgress });
  try {
    if (!(await signedBy(file, company))) throw new Error(`${path.basename(file)} has no valid signature and was not started`);
    await new Promise((resolve, reject) => {
      // Through PowerShell, because some installers ask for administrator rights.
      const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
        `$p = Start-Process -FilePath $env:PIXPAW_FILE -ArgumentList '${args.join(' ')}' -PassThru; $null = $p.Handle; $p.WaitForExit(); exit $p.ExitCode`],
      { windowsHide: true, stdio: 'ignore', env: cleanEnv({ PIXPAW_FILE: file }) });
      p.on('error', reject);
      p.on('exit', (code) => (okCodes.includes(code) ? resolve() : reject(new Error(`${path.basename(file)} stopped (code ${code})`))));
    });
  } finally {
    await fs.promises.rm(file, { force: true }).catch(() => {});
  }
}

// Piper and whisper.cpp need Microsoft's C++ runtime. Most PCs have it.
async function ensureRuntime(dir) {
  if (process.platform !== 'win32') return;
  const system = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
  const needed = ['msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'vcomp140.dll'];
  if (needed.every((f) => fs.existsSync(path.join(system, f)))) return;
  await runSigned({
    url: 'https://aka.ms/vs/17/release/vc_redist.x64.exe', file: path.join(dir, 'vc_redist.x64.exe'),
    company: 'Microsoft Corporation', args: ['/install', '/passive', '/norestart'],
    okCodes: [0, 1638, 3010], // 1638: a newer one is there, 3010: fine after a restart
  });
}

module.exports = { cleanEnv, runSigned, ensureRuntime };
