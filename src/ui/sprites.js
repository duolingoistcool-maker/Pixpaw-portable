// Every pet is drawn in code on a 32 x 30 pixel grid. To add one, write a
// function in PETS and give it a few coats.
(function (root) {
  const W = 32; const H = 30;

  // b base, d darker, l light, a marking, i inner ear, n nose, k eye, w shine, r tongue
  const COATS = {
    cat: [
      { b: '#f2a04a', a: '#cf6f2a', l: '#fff0d8' },
      { b: '#565d73', a: '#3f4558', l: '#e9ecf4' },
      { b: '#f4efe6', a: '#e0a765', l: '#ffffff' },
      { b: '#9aa3b2', a: '#6d7688', l: '#eef1f5' },
    ],
    dog: [
      { b: '#d9a066', a: '#8a5a3c', l: '#fff1dc' },
      { b: '#f5efe3', a: '#8b6a4f', l: '#ffffff' },
      { b: '#4f4a55', a: '#c98543', l: '#f0c890' },
      { b: '#b8693f', a: '#8d482a', l: '#ffe3c4' },
    ],
    hamster: [
      { b: '#eebb74', a: '#d1924a', l: '#fff6e6' },
      { b: '#c9ccd6', a: '#8f94a6', l: '#ffffff' },
      { b: '#a9764f', a: '#7f5234', l: '#ffe9cf' },
    ],
    bunny: [
      { b: '#f3ece6', a: '#dccfc6', l: '#ffffff' },
      { b: '#b49a86', a: '#8d7462', l: '#f4e8dc' },
      { b: '#8d93a8', a: '#6a7087', l: '#eceef5' },
    ],
    fox: [
      { b: '#ee7a35', a: '#5a3a35', l: '#fff3e6' },
      { b: '#e8edf5', a: '#9aa8c0', l: '#ffffff' },
      { b: '#6b6f86', a: '#33364a', l: '#e4e6ef' },
    ],
    penguin: [
      { b: '#39476b', a: '#f5a833', l: '#ffffff' },
      { b: '#2d2f3a', a: '#f0803c', l: '#f6f3ea' },
      { b: '#4f8fb8', a: '#f5b83f', l: '#ffffff' },
    ],
    frog: [
      { b: '#73b95b', a: '#4f9145', l: '#e6f5c8' },
      { b: '#e8b93e', a: '#bd8a24', l: '#fff4c9' },
      { b: '#5fb3b0', a: '#3d8786', l: '#ddf6ee' },
    ],
  };

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  const contrast = (a, b) => {
    const [x, y] = [a, b].map((c) => { const n = parseInt(c.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); });
    return Math.abs(x - y);
  };

  function grid() {
    const px = Array.from({ length: H }, () => Array(W).fill(null));
    const from = Array.from({ length: H }, () => Array(W).fill(null));
    let ox = 0; let oy = 0;
    const g = {
      px, from,
      // Everything drawn after this moves along, for example the whole head.
      shift(x, y) { ox = x || 0; oy = y || 0; },
      where: () => [ox, oy],
      set(x0, y0, c) { const x = x0 + ox; const y = y0 + oy; if (x >= 0 && x < W && y >= 0 && y < H) { px[y][x] = c; from[y][x] = [x0, y0]; } },
      // both sides at once; the middle axis lies between x = 15 and x = 16
      two(x, y, c) { g.set(x, y, c); g.set(31 - x, y, c); },
      row(x0, x1, y, c) { for (let x = x0; x <= x1; x++) g.set(x, y, c); },
      rowTwo(x0, x1, y, c) { for (let x = x0; x <= x1; x++) g.two(x, y, c); },
      oval(cx, cy, rx, ry, c, only) {
        for (let y = -2; y < H + 2; y++) for (let x = -2; x < W + 2; x++) {
          if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && (!only || (px[y + oy] || [])[x + ox] === only)) g.set(x, y, c);
        }
      },
      ovalTwo(cx, cy, rx, ry, c, only) { g.oval(cx, cy, rx, ry, c, only); g.oval(31 - cx, cy, rx, ry, c, only); },
    };
    return g;
  }

  const body = (g, belly = 'l') => {
    g.oval(15.5, 23.5, 7.6, 5.4, 'b');
    g.oval(15.5, 25, 4.2, 4, belly);
    g.rowTwo(9, 12, 28, 'b'); g.rowTwo(9, 12, 27, 'b');
    g.two(10, 28, 'd'); g.two(12, 28, 'd');
  };

  // Eyebrows and tears, for the face with the eye at (x, y).
  function feelings(g, s, x, y) {
    if (s.angry) { g.two(x - 2, y - 3, 'k'); g.two(x - 1, y - 3, 'k'); g.two(x, y - 2, 'k'); g.two(x + 1, y - 2, 'k'); g.two(x + 2, y - 1, 'k'); }
    if (s.sad) {
      g.two(x + 1, y - 3, 'k'); g.two(x, y - 3, 'k'); g.two(x - 1, y - 2, 'k');
      g.two(x - 1, y + 2 + (s.beat ? 1 : 0), 't'); g.two(x - 1, y + 3 + (s.beat ? 1 : 0), 't');
    }
  }
  function heartEyes(g, x, y) { for (const e of [x, 31 - x]) { g.set(e - 1, y - 1, 'h'); g.set(e + 1, y - 1, 'h'); g.row(e - 1, e + 1, y, 'h'); g.set(e, y + 1, 'h'); g.set(e, y - 1, null); g.set(e, y - 1, 'b'); } }

  // The whole face moves towards the mouse, as if the head were turning.
  function face(g, s, { y = 14, x = 10, muzzle = true, nose = true, extra } = {}) {
    const [ox, oy] = g.where();
    g.shift(ox + (s.lookX || 0), oy + (s.lookY || 0));
    if (muzzle) g.oval(15.5, y + 4, 4.6, 2.7, 'l');
    if (s.love) heartEyes(g, x, y);
    else for (const [e, side] of [[x, -1], [31 - x, 1]]) {
      if (s.dizzy) { g.set(e - 1, y - 1, 'k'); g.set(e + 1, y - 1, 'k'); g.set(e, y, 'k'); g.set(e - 1, y + 1, 'k'); g.set(e + 1, y + 1, 'k'); continue; }
      if (s.blink || s.sleep) {
        g.row(e - 1, e + 1, y + 1, 'k');
        if (s.happy) { g.set(e, y + 1, 'b'); g.set(e, y, 'k'); }
        continue;
      }
      if (s.wink && side > 0) { g.row(e - 1, e + 1, y + 1, 'k'); continue; }
      for (let j = s.big ? -2 : -1; j <= 1; j++) g.row(e - 1, e + 1, y + j, 'k');
      g.set(e + ((s.lookX || 0) > 0 ? 1 : -1), y - 1, 'w');
      if (s.big) g.set(e + ((s.lookX || 0) > 0 ? -1 : 1), y + 1, 'w');
    }
    feelings(g, s, x, y);
    if (nose) g.row(15, 16, y + 2, 'n');
    if (extra) extra();
    else if (s.mouth) { g.row(15, 16, y + 4, 'k'); if (s.mouth > 1) { g.row(14, 17, y + 4, 'k'); g.row(15, 16, y + 5, 'r'); } if (s.mouth > 2) { g.row(14, 17, y + 5, 'r'); g.row(14, 17, y + 6, 'k'); } } else if (s.angry || s.sad) {
      g.row(14, 17, y + 4, 'k'); g.two(13, y + 5, 'k');
    } else {
      g.row(15, 16, y + 3, 'k'); g.two(14, y + 4, 'k'); g.two(13, y + 3, 'k');
      if (s.tongue) g.row(15, 16, y + 4, 'r');
    }
    g.two(x - 2, y + 3, s.love || s.angry ? 'h' : 'c'); g.two(x - 3, y + 3, s.love || s.angry ? 'h' : 'c');
    g.shift(ox, oy);
  }

  function paws(g, s) {
    g.shift(0, 0);
    if (s.paw === 'lick') { g.oval(12.5, 21 - (s.beat ? 1 : 0), 1.8, 3, 'b'); g.row(12, 13, 19 - (s.beat ? 1 : 0), 'l'); }
    if (s.paw === 'wave') { const up = s.beat ? 2 : 0; g.oval(4.6 - up / 2, 19.5 - up, 2, 3.2, 'b'); g.oval(4 - up / 2, 17.4 - up, 1.2, 1.2, 'l'); }
    if (s.paw === 'type') { g.oval(11, 25 - (s.beat ? 1 : 0), 1.9, 1.9, 'l'); g.oval(20, 24 + (s.beat ? 1 : 0), 1.9, 1.9, 'l'); g.row(9, 22, 27, 'k'); g.row(9, 22, 28, 'w'); for (let x = 9; x < 23; x += 2) g.set(x, 28, 'k'); }
  }

  const PETS = {
    cat(g, s) {
      const t = s.tail ? 1 : 0;
      for (const [x, y] of [[23, 25], [24, 25], [25, 24], [26, 23], [26, 22], [26 + t, 21], [26 + t, 20], [27 + t, 19]]) { g.set(x, y, 'b'); g.set(x + 1, y, 'b'); }
      g.set(27 + t, 19, 'm'); g.set(28 + t, 19, 'm');
      body(g); g.shift(s.hx, s.hy);
      for (let i = 0; i < 6; i++) g.rowTwo(6, 6 + i, 3 - (s.ears ? 1 : 0) + i, 'b');
      g.rowTwo(7, 11, 8, 'b'); g.rowTwo(7, 7, 5, 'i'); g.rowTwo(7, 8, 6, 'i'); g.rowTwo(7, 9, 7, 'i');
      g.oval(15.5, 13.5, 11.2, 7.8, 'b');
      g.row(15, 16, 6, 'm'); g.row(15, 16, 7, 'm'); g.row(15, 16, 8, 'm'); g.two(13, 7, 'm'); g.two(13, 6, 'm');
      g.rowTwo(5, 6, 13, 'm'); g.rowTwo(5, 6, 15, 'm');
      face(g, s);
    },
    dog(g, s) {
      const t = s.tail ? 2 : 0;
      for (const [x, y] of [[23, 24], [24, 23], [25, 22], [25 + t, 21], [26 + t, 20]]) { g.set(x, y, 'b'); g.set(x + 1, y, 'b'); g.set(x, y + 1, 'b'); }
      body(g); g.shift(s.hx, s.hy);
      g.oval(15.5, 12.5, 10.4, 8.4, 'b');
      g.oval(20.8, 12.5, 4, 4.4, 'm', 'b');
      const e = s.ears ? -1 : 0;
      g.ovalTwo(5.2, 12 + e, 2.6, 6.4, 'a'); g.rowTwo(6, 9, 6 + e, 'a'); g.rowTwo(5, 8, 7 + e, 'a');
      face(g, s, { y: 13 });
      g.row(14 + (s.lookX || 0), 17 + (s.lookX || 0), 15 + (s.lookY || 0), 'n');
    },
    hamster(g, s) {
      g.oval(15.5, 18.5, 11.4, 10.4, 'b');
      g.ovalTwo(7.5, 8.5 - (s.ears ? 1 : 0), 3, 3, 'b'); g.ovalTwo(7.6, 8.7 - (s.ears ? 1 : 0), 1.5, 1.5, 'i');
      g.oval(15.5, 14, 10, 7.4, 'b');
      g.row(14, 17, 7, 'm'); g.row(14, 17, 8, 'm'); g.row(15, 16, 9, 'm'); g.row(15, 16, 10, 'm');
      g.oval(15.5, 23.5, 7.6, 5, 'l');
      g.ovalTwo(8.6, 18, 3.8, 3, 'l');
      face(g, s, { y: 13 });
      const p = s.tail ? 1 : 0;
      g.rowTwo(11, 12, 22 - p, 'i'); g.rowTwo(11, 12, 23 - p, 'i');
      g.rowTwo(9, 12, 28, 'i');
    },
    bunny(g, s) {
      const up = s.ears ? 1 : 0;
      g.oval(24, 25, 2.6, 2.6, 'l');
      body(g); g.shift(s.hx, s.hy);
      g.ovalTwo(11, 5.4 - up, 2.5, 6, 'b'); g.ovalTwo(11, 5.8 - up, 1.1, 4.3, 'i');
      if (s.tail) { g.oval(20, 5.4, 2.5, 6, null); g.oval(21.5, 7, 4.5, 2.4, 'b'); g.oval(22, 7.2, 3, 1, 'i'); }
      g.oval(15.5, 15.4, 10, 6.9, 'b');
      face(g, s, { y: 15 });
    },
    fox(g, s) {
      const t = s.tail ? 1 : 0;
      g.oval(25.5, 24 - t, 4, 4.4, 'b'); g.oval(27, 20.5 - t, 2.4, 2.2, 'l');
      body(g); g.shift(s.hx, s.hy);
      for (let i = 0; i < 7; i++) g.rowTwo(5, 5 + i, 1 + i, i < 2 ? 'a' : 'b');
      g.rowTwo(6, 7, 5, 'i'); g.rowTwo(6, 8, 6, 'i'); g.rowTwo(6, 9, 7, 'i');
      g.oval(15.5, 13, 11, 7.2, 'b');
      g.ovalTwo(8, 17, 5.2, 3.4, 'l', 'b'); g.oval(15.5, 18.6, 5.5, 2.4, 'l');
      face(g, s, { y: 13 });
      g.shift(0, 0);
      g.rowTwo(9, 12, 28, 'a'); g.rowTwo(9, 12, 27, 'a');
    },
    penguin(g, s) {
      const f = s.tail ? 1 : 0;
      g.oval(15.5, 17, 10, 11.6, 'b');
      g.ovalTwo(4.8 - f, 20 - f, 2, 5, 'b');
      g.oval(15.5, 21.5, 7, 6.8, 'l');
      g.ovalTwo(11.4, 13, 4.4, 4.4, 'l');
      face(g, s, { y: 13, x: 11, muzzle: false, nose: false, extra: () => {
        g.row(13, 18, 17, 'l'); g.row(13, 18, 16, 'l');
        g.row(14, 17, 15, 'a'); g.row(13, 18, 16, 'a');
        if (s.mouth) { g.row(14, 17, 17, 'r'); g.row(14, 17, 17 + s.mouth, 'a'); if (s.mouth > 1) g.row(14, 17, 18, 'r'); } else g.row(14, 17, 17, 'a');
      } });
      g.rowTwo(9, 13, 28, 'a'); g.rowTwo(10, 13, 27, 'a');
      g.row(15, 16, 4 - (s.ears ? 1 : 0), 'b'); g.set(17, 4, 'b');
    },
    frog(g, s) {
      g.oval(15.5, 24, 8.4, 5, 'b'); g.oval(15.5, 25, 5.4, 3.8, 'l');
      g.ovalTwo(7, 26, 3.4, 2.8, 'b'); g.rowTwo(6, 11, 28, 'a');
      const u = s.ears ? 1 : 0;
      g.ovalTwo(9, 8 - u, 4.2, 4.2, 'b');
      g.oval(15.5, 14.5, 11.2, 6.6, 'b');
      if (s.love) heartEyes(g, 9, 8 - u); else if (s.blink || s.sleep || s.dizzy) g.rowTwo(7, 11, 9 - u, 'k'); else {
        g.ovalTwo(9, 8 - u, 2.8, 2.8, 'w'); for (const e of [9, 22]) { const cx = e + (s.lookX || 0); const cy = 8 - u + (s.lookY || 0); for (let j = -1; j <= 1; j++) g.row(cx - 1, cx + 1, cy + j, 'k'); g.set(cx - 1, cy - 1, 'w'); }
      }
      feelings(g, s, 9, 8 - u);
      g.two(14, 12, 'a');
      g.two(6, 14, 'c'); g.two(7, 14, 'c');
      if (s.mouth) { g.oval(15.5, 17, 5, s.mouth, 'k'); if (s.mouth > 1) g.row(14, 17, 18, 'r'); } else if (s.angry || s.sad) { g.row(11, 20, 17, 'k'); g.two(10, 18, 'k'); } else { g.row(10, 21, 17, 'k'); g.two(9, 16, 'k'); }
      if (s.tail) g.row(13, 18, 21, 'l');
    },
  };

  const near = (points) => (x, y) => points.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 <= r * r);
  const stampAt = (shape, points) => (x, y) => points.some(([a, b]) => (shape[y - b] || '')[x - a] === '1');
  const SCATTER = [[8, 8], [20, 8], [14, 6], [14, 23], [8, 22], [21, 22], [25, 23], [4, 21], [17, 26], [11, 26]];
  // Says for each point of the fur whether it has the second (1) or third (2) colour.
  const PATTERNS = {
    natural: null,
    plain: () => 0,
    spots: near([[8, 8, 2.5], [23, 7, 2.8], [16, 6, 2], [5, 15, 2], [27, 15, 2.2], [10, 24, 2.2], [21.5, 23, 2.4], [27, 22, 1.8], [4, 22, 2]]),
    stripes: (x, y) => { const side = Math.abs(x - 15.5); return (side > 5 + (y % 4) && y % 4 < 2) || (y < 10 && (side < 1 || (side > 3 && side < 4))); },
    dots: (x, y) => y % 3 === 1 && (x + (Math.floor(y / 3) % 2) * 2) % 4 === 1,
    patches: (x, y) => (near([[8, 8, 4.8], [23, 24, 3.6]])(x, y) ? 2 : near([[23, 10, 6], [8, 23, 4]])(x, y)),
    socks: (x, y) => y >= 26 || y <= 5 || x >= 26 || x <= 4,
    half: (x) => x >= 16,
    stars: stampAt(['010', '111', '010'], SCATTER),
    hearts: stampAt(['101', '111', '010'], SCATTER),
  };

  // Returns a W x H array of colours (null = see-through).
  function draw(species, look, state = {}) {
    const coats = COATS[species] || COATS.cat;
    const coat = { ...coats[look.coat] || coats[0] };
    if (look.color) { coat.b = look.color; coat.a = shade(look.color, -0.3); }
    const colors = { ...coat, d: shade(coat.b, -0.22), i: '#f2a0a4', n: '#4a2c3a', k: '#2a2233', w: '#ffffff', r: '#ef6f7f', c: '#f59a94', o: '#2a2233', t: '#69bdf5', h: '#ef4f6b' };
    const g = grid();
    (PETS[species] || PETS.cat)(g, state);
    paws(g, state);
    const pattern = PATTERNS[look.pattern];
    colors.m = coat.a;
    // A pattern has to stand out from the fur.
    const strong = contrast(coat.a, coat.b) > 70 ? coat.a : shade(coat.b, -0.42);
    const sticker = { stars: '#ffd23f', hearts: '#ef4f6b' }[look.pattern];
    colors.p = look.patternColor || sticker || strong; colors.P = shade(coat.b, -0.55);
    if (pattern) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (g.px[y][x] === 'm') g.px[y][x] = 'b';
        if (g.px[y][x] !== 'b' && !(sticker && y > 21 && g.px[y][x] === 'l')) continue;
        const hit = Number(pattern(...g.from[y][x]));
        if (hit) g.px[y][x] = hit === 2 ? 'P' : 'p';
      }
    } else if (look.patternColor) colors.m = look.patternColor;
    // darker lower right edge
    const src = g.px.map((r) => r.slice());
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (src[y][x] !== 'b') continue;
      const below = y + 1 >= H ? null : src[y + 1][x]; const right = x + 1 >= W ? null : src[y][x + 1];
      if (!below || !right) g.px[y][x] = 'd';
    }
    // one pixel outline, on a grid that is two pixels larger
    const out = Array.from({ length: H + 2 }, () => Array(W + 2).fill(null));
    const at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W ? g.px[y][x] : null);
    for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
      const c = at(x, y);
      if (c) out[y + 1][x + 1] = colors[c];
      else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) out[y + 1][x + 1] = colors.o;
    }
    return out;
  }

  function paint(ctx, pixels, scale, ox = 0, oy = 0) {
    pixels.forEach((row, y) => row.forEach((c, x) => {
      if (c) { ctx.fillStyle = c; ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale); }
    }));
  }

  const api = { W: W + 2, H: H + 2, COATS, SPECIES: Object.keys(PETS), PATTERNS: Object.keys(PATTERNS), draw, paint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sprites = api;
}(typeof self !== 'undefined' ? self : this));
