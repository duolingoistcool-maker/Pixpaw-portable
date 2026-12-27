// Downloads with progress, checksum check and no half-written files.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');

async function download(url, dest, { onProgress, hash } = {}) {
  await fs.promises.mkdir(path.dirname(dest), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (HTTP ${res.status}): ${url}`);
  const total = Number(res.headers.get('content-length')) || 0;
  const digest = hash ? crypto.createHash(hash.algo) : null;
  const part = dest + '.part';
  const file = await fs.promises.open(part, 'w');
  let done = 0;
  try {
    for await (const chunk of res.body) {
      await file.write(chunk);
      if (digest) digest.update(chunk);
      done += chunk.length;
      if (onProgress) onProgress(done, total);
    }
  } finally {
    await file.close();
  }
  if (digest && digest.digest('hex') !== hash.value) {
    await fs.promises.rm(part, { force: true });
    throw new Error(`Checksum does not match: ${path.basename(dest)}`);
  }
  await fs.promises.rename(part, dest);
}

// Windows 10+ ships bsdtar, which opens .zip files as well. The relative names
// keep this working when the Windows user name has umlauts in it.
// Programs that come inside the Mac app instead of being downloaded.
const bundled = (...f) => path.join(process.env.PIXPAW_SPEECH || path.join(process.resourcesPath || '', 'speech'), ...f);

function extract(archive, dir) {
  const tar = process.platform === 'win32'
    ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
    : 'tar';
  return new Promise((resolve, reject) => {
    execFile(tar, ['-xf', path.basename(archive), '-C', path.relative(path.dirname(archive), dir) || '.'],
      { cwd: path.dirname(archive), windowsHide: true },
      (err) => (err ? reject(err) : resolve()));
  });
}

module.exports = { bundled, download, extract };
