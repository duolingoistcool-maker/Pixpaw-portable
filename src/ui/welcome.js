// Used twice: as the first window of the app and as the project website.
const query = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const inApp = Boolean(window.pet);

// Header and text scroll, the buttons stay in view.
const scroll = document.createElement('div'); scroll.id = 'scroll'; scroll.tabIndex = -1;
scroll.append(document.querySelector('header'), document.querySelector('main')); document.body.prepend(scroll);

function setLang(lang) {
  document.documentElement.lang = lang;
  $('lang').textContent = lang === 'de' ? 'English' : 'Deutsch';
}
setLang(query.get('lang') || ((navigator.language || '').startsWith('de') ? 'de' : 'en'));
$('lang').onclick = () => {
  setLang(document.documentElement.lang === 'de' ? 'en' : 'de');
  if (inApp) pet.call('save', { ui: document.documentElement.lang });
};

if (inApp && query.get('app')) {
  for (const id of ['agree', 'no', 'yes']) $(id).hidden = false;
  const check = () => { $('yes').disabled = !($('ok1').checked && $('ok2').checked); };
  $('ok1').onchange = check; $('ok2').onchange = check;
  $('yes').onclick = () => pet.call('accept', true);
  $('no').onclick = () => pet.call('accept', false);
} else if (inApp) {
  $('data').hidden = false; $('data').onclick = () => pet.call('open-data');
} else $('get').hidden = false;

/* ---- the pets ---- */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const POSES = {
  idle: (n) => ({ hy: n % 5 < 2 ? 1 : 0, blink: n % 23 === 0, tail: n % 14 < 3, lookX: [0, 0, 1, 1, 0, -1][Math.floor(n / 7) % 6] }),
  wave: (n) => ({ paw: 'wave', beat: n % 4 < 2, happy: true, blink: n % 24 > 5, tail: n % 6 < 3 }),
  talk: (n) => ({ mouth: [0, 1, 2, 1, 0, 2][n % 6], hy: n % 6 < 3 ? 1 : 0, blink: n % 21 === 0 }),
  type: (n) => ({ paw: 'type', beat: n % 2, lookY: 1 }),
  big: (n) => ({ big: true, ears: n % 10 < 5, blink: n % 26 === 0 }),
  look: (n) => ({ big: true, lookX: n % 24 < 12 ? -1 : 1, lookY: n % 12 < 6 ? 0 : 1 }),
  love: (n) => ({ love: true, hx: n % 8 < 4 ? 1 : -1, tail: n % 4 < 2 }),
  cry: (n) => ({ sad: true, beat: n % 4 < 2, hy: 1, blink: n % 20 > 14 }),
  happy: (n) => ({ happy: true, blink: true, hy: n % 6 < 3 ? 0 : 1, tail: n % 4 < 2 }),
  angry: (n) => ({ angry: true, blink: n % 16 > 11, hx: n % 30 < 4 ? (n % 2 ? 1 : -1) : 0 }),
  sleep: (n) => ({ sleep: true, hy: n % 14 < 7 ? 1 : 0 }),
  nod: (n) => ({ hy: n % 16 < 8 ? (n % 4 < 2 ? 1 : 0) : 0, happy: true, blink: n % 16 < 8 }),
};
const pets = [...document.querySelectorAll('canvas[data-pet]')].map((c, i) => {
  const u = Number(c.dataset.u) || 3;
  c.width = Sprites.W * u; c.height = Sprites.H * u; c.setAttribute('role', 'presentation');
  return { ctx: c.getContext('2d'), u, i, pet: c.dataset.pet, coat: Number(c.dataset.coat) || 0, pose: POSES[c.dataset.pose || 'idle'], last: '' };
});
let n = 0;
function draw() {
  for (const p of pets) {
    const state = p.pose(n + p.i * 5); const key = JSON.stringify(state);
    if (key === p.last) continue;
    p.last = key; p.ctx.clearRect(0, 0, p.ctx.canvas.width, p.ctx.canvas.height);
    Sprites.paint(p.ctx, Sprites.draw(p.pet, { coat: p.coat, pattern: 'natural' }, state), p.u);
  }
  n++;
}
draw();
if (!still) setInterval(draw, 140);
