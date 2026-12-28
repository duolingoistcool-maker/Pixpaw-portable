// Looks for a newer version on GitHub. Only when the user asks for it: Pixpaw
// never installs anything by itself.
const API = 'https://api.github.com/repos/duolingoistcool-maker/pixpaw-portable/releases/latest';
const PAGE = 'https://github.com/duolingoistcool-maker/pixpaw-portable/releases/latest';

const numbers = (v) => String(v).replace(/^v/, '').split(/[.-]/).slice(0, 3).map((n) => Number(n) || 0);
function newer(a, b) {
  const x = numbers(a); const y = numbers(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
async function check(current) {
  const res = await fetch(API, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'Pixpaw' }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`GitHub: ${res.status}`);
  const latest = String((await res.json()).tag_name || '').replace(/^v/, '');
  return { latest, newer: newer(latest, current), page: PAGE };
}
module.exports = { check, newer, PAGE };
