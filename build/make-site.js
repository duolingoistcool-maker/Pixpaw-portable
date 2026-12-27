// Copies the welcome page to docs/, where GitHub Pages can show it.
const fs = require('fs'); const path = require('path');
const ui = path.join(__dirname, '../src/ui'); const docs = path.join(__dirname, '../docs');
fs.mkdirSync(path.join(docs, 'fonts'), { recursive: true });
fs.copyFileSync(path.join(ui, 'welcome.html'), path.join(docs, 'index.html'));
for (const f of ['welcome.css', 'welcome.js', 'sprites.js', 'font.css']) fs.copyFileSync(path.join(ui, f), path.join(docs, f));
for (const f of fs.readdirSync(path.join(ui, 'fonts'))) fs.copyFileSync(path.join(ui, 'fonts', f), path.join(docs, 'fonts', f));

// PRIVACY.md and TERMS.md are made from the same page, so they never differ.
const html = fs.readFileSync(path.join(ui, 'welcome.html'), 'utf8');
const plain = (s) => s.replace(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/g, '[$2]($1)').replace(/<\/?b>/g, '**').replace(/<\/?code>/g, '`').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
function markdown(part) {
  let n = 0; const out = [];
  for (const [, tag, body] of part.matchAll(/<(h3|p|li|tr)(?: [^>]*)?>(.*?)<\/\1>/gs)) {
    if (tag === 'tr') { const cells = [...body.matchAll(/<t[hd]>(.*?)<\/t[hd]>/gs)].map((c) => plain(c[1])); out.push(`| ${cells.join(' | ')} |`); if (body.includes('<th>')) out.push('|---|---|'); } else if (tag === 'li') out.push(`${part.trimStart().startsWith('<ol') ? `${++n}.` : '-'} ${plain(body)}`); else out.push('', tag === 'h3' ? `### ${plain(body)}` : plain(body), '');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\|\n\n\|/g, '|\n|').replace(/\|\n(#)/g, '|\n\n$1').trim();
}
for (const [id, file, en, de] of [['privacy', 'PRIVACY.md', 'Privacy policy', 'Datenschutzerklärung'], ['terms', 'TERMS.md', 'Terms of use', 'Nutzungsbedingungen']]) {
  const section = html.slice(html.indexOf(`<section id="${id}"`)).split('</section>')[0];
  const tag = id === 'terms' ? 'ol' : 'div';
  const get = (lang) => markdown(new RegExp(`<${tag} lang="${lang}">[\\s\\S]*?\\n  </${tag}>`).exec(section)[0]);
  fs.writeFileSync(path.join(__dirname, '..', file), `# ${en}\n\n[Deutsch](#${de.toLowerCase()})\n\n${get('en')}\n\n# ${de}\n\n${get('de')}\n`);
}
