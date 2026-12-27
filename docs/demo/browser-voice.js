// The voices of the browser speak in the demo, because Piper only runs on a PC.
// The samples in the voice list are real Piper voices.
{
  const real = { play: Player.prototype.play, stop: Player.prototype.stop, loudness: Player.prototype.loudness };
  Player.prototype.play = function play(data, opts) {
    if (!data.speech) return real.play.call(this, data, opts);
    return new Promise((done) => {
      const s = window.speechSynthesis; let ended = false; let limit = 0;
      const end = () => { if (ended) return; ended = true; this.speaking = 0; clearTimeout(limit); done(); };
      limit = setTimeout(end, Math.max(1.2, data.speech.length / 13) * 1000 + (s ? 5000 : 0));
      this.end = end; this.speaking = Date.now();
      if (!s) return;
      const u = new SpeechSynthesisUtterance(data.speech); u.lang = data.lang; u.pitch = Math.min(2, opts.pitch * 1.25); u.volume = opts.volume;
      u.onend = end; u.onerror = () => { clearTimeout(limit); limit = setTimeout(end, data.speech.length * 65); };
      s.cancel(); s.speak(u);
    });
  };
  Player.prototype.stop = function stop() { real.stop.call(this); if (this.speaking) { window.speechSynthesis?.cancel(); this.end(); } };
  // The mouth moves to a made-up rhythm, because the browser does not reveal its sound.
  Player.prototype.loudness = function loudness() { return this.speaking ? Math.max(0, Math.sin(Date.now() / 62) * 0.09 + Math.sin(Date.now() / 171) * 0.07) : real.loudness.call(this); };
}
