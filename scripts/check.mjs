// Fails the build on broken local links, JavaScript syntax errors or a leaked secret key.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = 'public';
const problems = [];
const walk = (dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

for (const file of walk(root)) {
  if (!['.html', '.js', '.css'].includes(extname(file))) continue;
  const text = readFileSync(file, 'utf8');
  if (/sb_secret_[A-Za-z0-9]|eyJ[A-Za-z0-9_-]{20,}\.eyJ/.test(text)) problems.push(`${file}: looks like a secret key or token`);
  if (extname(file) === '.js') {
    try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); }
    catch (err) { problems.push(`${file}: ${err.stderr}`); }
  }
  if (extname(file) === '.html') {
    for (const [, ref] of text.matchAll(/(?:src|href)="(?!https?:|mailto:|tel:|data:|#)([^"?#]+)/g)) {
      if (!existsSync(join(root, ref === '/' ? 'index.html' : ref))) problems.push(`${file}: missing ${ref}`);
    }
  }
}

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('Checks passed.');
