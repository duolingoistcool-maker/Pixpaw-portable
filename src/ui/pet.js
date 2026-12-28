// The pet in the chat. It lives in the window, reacts to what happens there
// and otherwise sits still, breathes and blinks.
const Pet = (() => {
  const canvas = $('body'); const ctx = canvas.getContext('2d'); const fx = $('fx').getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cfg = null; let mode = 'idle'; let scale = 4; let pixels = []; let lastKey = '';
  let look = { x: 0, y: 0 }; let hearts = []; let happyUntil = 0; let napUntil = 0; let lastUse = Date.now(); let blinkAt = 0; let anim = null; let nextAnim = 0; let walking = 0;

  /* Each animation gets a = 0..1 and returns pose (for the sprite), y (hop in
     pixels of the pet), and w / h (stretch). */
  const beat = (a, n) => Math.floor(a * n) % 2;
  const ANIMS = {
    yawn: [1700, (a) => ({ pose: { mouth: a > 0.2 && a < 0.8 ? 3 : 1, blink: true, hy: a > 0.2 && a < 0.8 ? -1 : 0 } })],
    lick: [2200, (a) => ({ pose: { paw: 'lick', beat: beat(a, 10), blink: true, tongue: beat(a, 10) === 1, hx: -1, hy: 1 } })],
    stretch: [1500, (a) => { const s = Math.sin(a * Math.PI); return { pose: { blink: true, mouth: a > 0.4 && a < 0.7 ? 1 : 0 }, w: 1 + s * 0.12, h: 1 - s * 0.16 }; }],
    tilt: [1800, (a) => ({ pose: { hx: a < 0.5 ? -1 : 1, hy: 1 } })],
    wag: [1500, (a) => ({ pose: { tail: beat(a, 12) === 1, happy: true, blink: a > 0.3 } })],
    ears: [900, (a) => ({ pose: { ears: beat(a, 6) === 1 } })],
    wave: [1700, (a) => ({ pose: { paw: 'wave', beat: beat(a, 8), happy: true, blink: true } })],
    nod: [600, (a) => ({ pose: { hy: beat(a, 4) ? 1 : 0, happy: true, blink: true } })],
    sad: [2200, () => ({ pose: { sad: true, blink: true, hy: 1 } })],
    love: [2600, (a) => ({ pose: { love: true, blink: false, tail: beat(a, 14) === 1, hx: beat(a, 8) ? 1 : -1 } })],
    alarm: [2600, (a) => ({ pose: { ears: beat(a, 10) === 1 }, y: Math.abs(Math.sin(a * Math.PI * 5)) * 3 })],
    // Only when somebody asks for a trick.
    hop: [900, (a) => { const b = (a * 2) % 1; return { pose: { happy: true, blink: true }, y: Math.sin(b * Math.PI) * 5, h: b < 0.12 || b > 0.9 ? 0.9 : 1, w: b < 0.12 || b > 0.9 ? 1.07 : 1 }; }],
    dance: [5200, (a) => ({ pose: { hx: beat(a, 16) ? 1 : -1, tail: beat(a, 16) === 1, ears: beat(a, 8) === 1, happy: true, blink: a % 0.25 < 0.13, paw: a > 0.5 ? 'wave' : undefined, beat: beat(a, 16) }, y: Math.abs(Math.sin(a * Math.PI * 8)) * 3 })],
    spin: [900, (a) => ({ pose: { happy: true, blink: true }, w: Math.cos(a * Math.PI * 4), y: Math.sin(a * Math.PI) * 3 })],
  };
  // The face while it plays a feeling that the user asked for.
  const FACES = { angry: { angry: true }, sad: { sad: true }, love: { love: true }, happy: { happy: true, blink: true }, tired: { blink: true, hy: 1 }, scared: { big: true, sad: true }, excited: { big: true, happy: true, tail: true }, shy: { lookX: 1, lookY: 1 }, proud: { blink: true, hy: -1 }, bored: { lookY: 1, lookX: -1 } };
  const IDLE = ['yawn', 'lick', 'stretch', 'tilt', 'ears', 'wag'];
  const play = (name) => { if (ANIMS[name] && !still) anim = { name, start: performance.now() }; };
  const burst = (n) => { for (let i = 0; i < n; i++) hearts.push({ x: 100 + (Math.random() - 0.5) * 120, y: 60 + Math.random() * 50, born: performance.now() + i * 130 }); };

  const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
  const ZED = ['1111', '0010', '0100', '1111'];
  function stamp(shape, x, y, k, color) {
    fx.fillStyle = color;
    shape.forEach((r, j) => [...r].forEach((c, i) => { if (c === '1') fx.fillRect(Math.round(x + i * k), Math.round(y + j * k), k, k); }));
  }

  function draw(now) {
    const wall = Date.now();
    if (walking) lastUse = wall;
    const asleep = mode === 'idle' && !anim && !cfg.acting && (wall < napUntil || wall - lastUse > 240000);
    if (now > blinkAt + 140) blinkAt = now + 2200 + Math.random() * 3500;
    if (!nextAnim) nextAnim = now + 12000;
    if (mode === 'idle' && !asleep && !cfg.acting && now > nextAnim) { nextAnim = now + 14000 + Math.random() * 16000; play(IDLE[Math.floor(Math.random() * IDLE.length)]); }
    if (anim && now - anim.start > ANIMS[anim.name][0]) anim = null;
    const steps = Math.floor(now / 170);
    const move = walking ? { pose: { lookX: walking, lookY: 0, hy: steps % 2, tail: steps % 4 < 2, blink: false }, y: steps % 2 ? 1 : 0 } : anim ? ANIMS[anim.name][1]((now - anim.start) / ANIMS[anim.name][0]) : {};
    const loud = player.loudness(); const happy = wall < happyUntil;
    const breath = !still && Math.sin(now / (asleep ? 1100 : 760)) > 0.2 ? 1 : 0;
    const pose = {
      blink: now > blinkAt || happy, happy, sleep: asleep, ears: mode === 'listen', big: mode === 'listen', lookX: look.x, lookY: look.y,
      hy: loud > 0.05 ? 0 : breath, mouth: loud > 0.09 ? 2 : loud > 0.02 ? 1 : 0,
      ...(cfg.acting && !happy ? FACES[cfg.acting] : {}),
      ...(mode === 'think' ? { paw: 'type', beat: Math.floor(now / 160) % 2, lookX: 0, lookY: 1 } : {}), ...move.pose,
    };
    const key = JSON.stringify([pose, cfg.species, cfg.coat, cfg.color, cfg.pattern, cfg.patternColor, scale]);
    if (key !== lastKey) { lastKey = key; pixels = Sprites.draw(cfg.species, cfg, pose); ctx.clearRect(0, 0, canvas.width, canvas.height); Sprites.paint(ctx, pixels, scale); }
    const lift = Math.round(move.y || 0) * scale;
    canvas.style.transform = `translateY(${-lift}px) scale(${move.w ?? 1}, ${move.h ?? 1})`;
    $('shadow').style.transform = `scaleX(${Math.max(0.5, 1 - lift / 60)})`;
    fx.clearRect(0, 0, 220, 190);
    hearts = hearts.filter((h) => now - h.born < 1100);
    for (const h of hearts) if (now > h.born) { const a = (now - h.born) / 1100; stamp(HEART, h.x + Math.sin(a * 7) * 6, h.y - a * 48, 2 + (a < 0.6 ? 1 : 0), '#ef5f78'); }
    if (asleep && !still) for (let i = 0; i < 2; i++) { const a = ((now / 2600) + i / 2) % 1; stamp(ZED, 160 + a * 22, 70 - a * 46, a > 0.4 ? 4 : 3, '#6a7087'); }
  }
  function frame(now) { if (!$('chat').hidden && !document.hidden) draw(now); requestAnimationFrame(frame); }

  function size(big) {
    const next = Number(document.body.dataset.petSize) || (big ? 6 : 4);
    if (next === scale && canvas.width === Sprites.W * next) return;
    scale = next; canvas.width = Sprites.W * scale; canvas.height = Sprites.H * scale; lastKey = '';
  }
  const awake = () => { lastUse = Date.now(); napUntil = 0; };
  const onPet = (e) => { const r = canvas.getBoundingClientRect(); const row = pixels[Math.floor((e.clientY - r.top) / scale)]; return Boolean(row && row[Math.floor((e.clientX - r.left) / scale)]); };

  let lastStroke = 0;
  const pat = () => {
    awake(); happyUntil = Date.now() + 1500; burst(3);
    if (!cfg.muted) player.chirp(cfg.species, cfg.volume);
    if (Date.now() - lastStroke > 4000) { lastStroke = Date.now(); pet.signal('stroke'); }
  };
  if (!document.body.dataset.petSize) canvas.onclick = (e) => { if (onPet(e)) pat(); };
  // The eyes follow the mouse inside the window, if the user wants that.
  addEventListener('mousemove', (e) => {
    if (!cfg) return;
    canvas.style.cursor = onPet(e) ? 'pointer' : 'default';
    if (!cfg.follow) { look = { x: 0, y: 0 }; return; }
    const r = canvas.getBoundingClientRect(); const dx = e.clientX - (r.left + r.width / 2); const dy = e.clientY - (r.top + r.height * 0.45); const near = 6 * scale;
    look = { x: Math.abs(dx) < near ? 0 : Math.sign(dx), y: Math.abs(dy) < near ? 0 : Math.sign(dy) };
  });

  return {
    set(next) { const first = !cfg; cfg = next; if (!cfg.follow) look = { x: 0, y: 0 }; if (first) { size(true); requestAnimationFrame(frame); } },
    size, play, awake, pat, onPet, walk(dir) { walking = dir; },
    mode(next) { mode = next; if (next !== 'idle') awake(); },
    feel(what) { awake(); if (what === 'praise') { play('love'); burst(8); } else if (what === 'thanks' || what === 'sorry') { play('nod'); burst(2); } else if (what === 'insult') play('sad'); },
    trick(name) { awake(); if (name === 'nap') napUntil = Date.now() + 600000; else play(name); },
  };
})();
