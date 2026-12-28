// Finds the graphics card and picks a model for it.
const os = require('os');
const { execFile } = require('child_process');

const run = (cmd, args) => new Promise((resolve) => {
  execFile(cmd, args, { windowsHide: true, timeout: 15000 }, (err, out) => resolve(err ? '' : String(out)));
});

function parseNvidia(text) {
  return text.trim().split(/\r?\n/).filter(Boolean).map((line) => {
    const cut = line.lastIndexOf(',');
    return { name: line.slice(0, cut).trim(), vramGB: Number(line.slice(cut + 1)) / 1024 };
  }).filter((g) => g.name && g.vramGB > 0);
}

// WMI caps video memory at 4 GB, so read the 64-bit value from the registry.
const REGISTRY_QUERY = `
Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' -ErrorAction SilentlyContinue |
  Where-Object { $_.'HardwareInformation.qwMemorySize' } |
  ForEach-Object { "$($_.DriverDesc),$([int64]($_.'HardwareInformation.qwMemorySize') / 1MB)" }`;

async function detect() {
  if (process.platform === 'darwin') {
    // Apple chips share their memory between processor and graphics.
    const ramGB = os.totalmem() / 2 ** 30; const name = (await run('/usr/sbin/sysctl', ['-n', 'machdep.cpu.brand_string'])).trim();
    return { gpu: process.arch === 'arm64' ? { name, vramGB: ramGB * 0.6 } : null, ramGB };
  }
  let gpus = parseNvidia(await run('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits']));
  if (!gpus.length && process.platform === 'win32') {
    gpus = parseNvidia(await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', REGISTRY_QUERY]));
  }
  gpus.sort((a, b) => b.vramGB - a.vramGB);
  return { gpu: gpus[0] || null, ramGB: os.totalmem() / 2 ** 30 };
}

// Smallest first: at the same settings a smaller model always answers sooner.
// `needs` is the memory in GB for the model plus its working memory.
const MODELS = [
  { id: 'gemma3:1b', sizeGB: 0.8, needs: 1.6 },
  { id: 'llama3.2:3b', sizeGB: 2.0, needs: 3 },
  { id: 'gemma3:4b', sizeGB: 3.4, needs: 4.8 },
  { id: 'gemma4:e4b', sizeGB: 9.6, needs: 11.5, thinks: true },
];

// Returns up to three choices. The first is always the fastest.
function recommend({ gpu, ramGB }) {
  const onGpu = Boolean(gpu && gpu.vramGB >= MODELS[0].needs);
  // Without a usable card the processor does the work: stay small, leave RAM free.
  const room = onGpu ? gpu.vramGB : Math.min(ramGB / 3, 5);
  const fits = MODELS.filter((m) => m.needs <= room);
  if (!fits.length) fits.push(MODELS[0]);
  const picks = [{ kind: 'fastest', ...fits[0] }];
  if (fits.length > 2) picks.push({ kind: 'balanced', ...fits[Math.floor((fits.length - 1) / 2)] });
  if (fits.length > 1) picks.push({ kind: 'smartest', ...fits[fits.length - 1] });
  return { onGpu, picks };
}

// Models that can see pictures, small to large.
const VISION = [
  { id: 'qwen3.5:0.8b', sizeGB: 1.3, needs: 2, thinks: true },
  { id: 'qwen3.5:2b', sizeGB: 2.7, needs: 3.6, thinks: true },
  { id: 'qwen3.5:4b', sizeGB: 3.4, needs: 4.6, thinks: true },
  { id: 'qwen3.5:9b', sizeGB: 6.6, needs: 9, thinks: true },
];
function recommendVision({ gpu, ramGB }) {
  const room = gpu && gpu.vramGB >= 2 ? gpu.vramGB : ramGB / 4;
  return VISION.filter((m) => m.needs <= room).pop() || VISION[0];
}

// The brain for tasks on the screen: it must follow steps, and it should see.
const TASK = [{ id: 'qwen3.5:9b', sizeGB: 6.6, needs: 9 }, { id: 'qwen3.5:4b', sizeGB: 3.4, needs: 4.6 }, { id: 'qwen3.5:2b', sizeGB: 2.7, needs: 0 }];
const recommendTask = ({ gpu, ramGB }) => { const room = gpu && gpu.vramGB >= 2 ? gpu.vramGB : ramGB / 3; return TASK.find((m) => m.needs <= room) || TASK[2]; };

// Very small models need shorter instructions.
const isSmall = (model) => /(?:^|[:_-])e?(?:0\.\d+|1(?:\.\d+)?|2(?:\.\d+)?)b(?![a-z\d])|\d{3}m(?![a-z\d])|tinyllama|smollm/i.test(String(model || ''));

module.exports = { TASK, recommendTask, isSmall, recommendVision, VISION, detect, recommend, parseNvidia, MODELS };
