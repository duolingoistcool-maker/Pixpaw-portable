// Finds personal data in text, so that it does not leave the PC or get saved
// without a warning. It works with patterns and cannot find everything.
const luhn = (digits) => [...digits].reverse().reduce((s, d, i) => { let n = Number(d); if (i % 2) { n *= 2; if (n > 9) n -= 9; } return s + n; }, 0) % 10 === 0;
const RULES = [
  ['email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu],
  ['iban', /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/gu],
  ['card', /\b\d(?:[ -]?\d){12,18}\b/gu, (m) => luhn(m.replace(/\D/g, ''))],
  ['ip', /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/gu],
  ['key', /\b(?:sk|pk|rk)[-_](?:[a-z]+[-_])*[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_\w{20,}|\bAKIA[A-Z0-9]{16}\b|\bxox[abprs]-[\w-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/gu],
  ['password', /(?:passwor[dt]|kennwort|passwd|\bpwd|\bpin(?:-?code)?)\s*(?:ist|is|lautet|:|=)\s*\S+/giu],
  ['phone', /(?<![\w.])(?:\+|00)\d{1,3}[ /-]?\(?\d{2,5}\)?(?:[ /-]?\d{2,5}){1,4}\b|(?<![\w.])0\d{2,4}[ /-]\d{3,}(?:[ -]?\d{2,}){0,3}\b/gu],
];
// These should not even be read aloud, saved or shown to a model.
const SECRET = ['iban', 'card', 'key', 'password'];

function find(text) {
  const kinds = [];
  for (const [kind, re, check] of RULES) for (const [m] of String(text).matchAll(re)) if ((!check || check(m)) && !kinds.includes(kind)) kinds.push(kind);
  return kinds;
}
const secrets = (text) => find(text).filter((k) => SECRET.includes(k));
module.exports = { find, secrets };
