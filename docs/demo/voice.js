// Plays speech at the chosen pitch and records from the microphone.
class Player {
  constructor() { this.ctx = new AudioContext(); this.now = null; this.level = 0; this.meter = null; }

  // Resolves when the sound is over or was stopped.
  async play(data, { pitch = 1, volume = 1 } = {}) {
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    const bytes = data instanceof ArrayBuffer ? data : data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
    const audio = await this.ctx.decodeAudioData(bytes);
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain(); const meter = this.ctx.createAnalyser();
    src.buffer = audio; src.playbackRate.value = pitch; gain.gain.value = volume; meter.fftSize = 512;
    src.connect(meter); meter.connect(gain); gain.connect(this.ctx.destination);
    this.stop();
    this.meter = meter;
    return new Promise((resolve) => {
      this.now = src;
      src.onended = () => { if (this.now === src) { this.now = null; this.meter = null; } resolve(); };
      src.start();
    });
  }

  stop() { if (this.now) this.now.stop(); }

  loudness() {
    if (!this.meter) return 0;
    const d = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(d);
    return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length);
  }

  // Tiny animal sounds for petting.
  chirp(species, volume) {
    const tone = { cat: [520, 760, 'triangle', .16], dog: [300, 190, 'square', .09], hamster: [1500, 2100, 'sine', .07], bunny: [900, 1200, 'sine', .07], fox: [700, 420, 'triangle', .13], penguin: [420, 560, 'sawtooth', .1], frog: [150, 110, 'square', .16] }[species];
    if (!tone) return;
    const [from, to, type, len] = tone; const o = this.ctx.createOscillator(); const g = this.ctx.createGain(); const at = this.ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05 * volume + 0.0001, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(this.ctx.destination); o.start(at); o.stop(at + len);
  }
}

// Decides when somebody has finished talking. It compares each moment with the
// quietest recent ones, so it works for loud and for very quiet microphones.
class Endpoint {
  constructor() { this.time = 0; this.recent = []; this.spoken = 0; this.quiet = 0; this.peak = 0; }

  // Returns 'wait', 'done', 'nothing' (no speech) or 'silent' (no signal at all).
  add(rms, seconds) {
    this.time += seconds; this.peak = Math.max(this.peak, rms);
    this.recent.push(rms); if (this.recent.length > 50) this.recent.shift();
    const floor = Math.min(0.03, [...this.recent].sort((x, y) => x - y)[Math.floor(this.recent.length / 10)]);
    if (rms > Math.max(0.0025, floor * 2.2)) { this.spoken += seconds; this.quiet = 0; } else this.quiet += seconds;
    if (this.spoken > 0.25 && this.quiet > 1) return 'done';
    if (this.time > 25) return this.spoken > 0.25 ? 'done' : 'nothing';
    if (this.time > 7 && this.spoken <= 0.25) return this.peak < 0.0008 ? 'silent' : 'nothing';
    return 'wait';
  }
}

// Makes quiet recordings louder, which helps the recognition a lot.
function normalize(chunks) {
  let peak = 0;
  for (const c of chunks) for (const v of c) peak = Math.max(peak, Math.abs(v));
  const gain = peak > 0.0005 ? Math.min(40, 0.8 / peak) : 1;
  return chunks.map((c) => c.map((v) => v * gain));
}

function wavFile(chunks, rate) {
  const n = chunks.reduce((s, c) => s + c.length, 0);
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
  let at = 44;
  for (const c of chunks) for (const s of c) { v.setInt16(at, Math.max(-1, Math.min(1, s)) * 32767, true); at += 2; }
  return new Uint8Array(v.buffer);
}

// Opens the chosen microphone. Windows can give a device a new id, so the name
// is a second way to find it. Without a match the standard device is used.
async function openMicrophone({ id, label } = {}) {
  const want = (deviceId) => navigator.mediaDevices.getUserMedia({ audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  if (!id) return want();
  const inputs = await microphones();
  const found = inputs.find((d) => d.deviceId === id) || inputs.find((d) => label && d.label === label);
  return found ? want(found.deviceId) : want();
}
const microphones = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && !['default', 'communications'].includes(d.deviceId));

class Recorder {
  // Resolves with { wav } or { problem: 'nothing' | 'silent' | 'cancelled' }.
  // onStart is called when the microphone really is on, not before.
  async record(device, onLevel, onStart) {
    this.cancel = () => { this.stopped = true; }; this.stopped = false;
    let stream;
    try { stream = await openMicrophone(device); } catch (err) { this.cancel = null; throw err; }
    const ctx = new AudioContext({ sampleRate: 16000 });
    await ctx.audioWorklet.addModule('recorder-worklet.js');
    const node = new AudioWorkletNode(ctx, 'recorder');
    ctx.createMediaStreamSource(stream).connect(node);
    const chunks = []; const end = new Endpoint();
    return new Promise((resolve) => {
      const close = (result) => {
        node.port.onmessage = null; this.cancel = null;
        stream.getTracks().forEach((x) => x.stop()); ctx.close(); resolve(result);
      };
      if (this.stopped) { close({ problem: 'cancelled' }); return; }
      this.cancel = () => close({ problem: 'cancelled' });
      node.port.onmessage = ({ data }) => {
        if (!chunks.length && onStart) onStart();
        chunks.push(data);
        const rms = Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
        if (onLevel) onLevel(rms);
        const now = end.add(rms, data.length / 16000);
        if (now === 'done') close({ wav: wavFile(normalize(chunks), 16000) });
        else if (now !== 'wait') close({ problem: now });
      };
    });
  }
}
// For the bar that shows how loud the microphone is.
const levelPercent = (rms) => Math.max(0, Math.min(100, 100 + 20 * Math.log10(Math.max(rms, 1e-5)) * 1.6));
if (typeof module !== 'undefined' && module.exports) module.exports = { Endpoint, wavFile, normalize };
