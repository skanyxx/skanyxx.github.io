// Checks the built pages: links and files resolve, nothing loads from another host, every page has its own metadata.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = import.meta.dirname;
const HOST = 'https://skanyxx.com';
const SOURCES = new Set(['.git', 'content', 'templates', 'tools', 'assets']);

const htmlFiles = folder => readdirSync(join(ROOT, folder), { withFileTypes: true }).flatMap(entry => {
  const path = join(folder, entry.name);
  if (entry.isDirectory()) return SOURCES.has(entry.name) ? [] : htmlFiles(path);
  return entry.name.endsWith('.html') ? [path] : [];
});

const all = (text, pattern) => [...text.matchAll(pattern)].map(match => match[1]);
const pages = new Map(htmlFiles('.').map(file => [`/${file.replace(/index\.html$/, '')}`, readFileSync(join(ROOT, file), 'utf8')]));
const problems = [];

const checkLink = (from, target) => {
  const [path, anchor] = target.replace(/\?[^#]*/, '').split('#');
  const page = path || from;
  if (!pages.has(page) && !(existsSync(join(ROOT, page)) && !page.endsWith('/'))) problems.push(`${from}: ${target} does not exist`);
  else if (anchor && pages.has(page) && !pages.get(page).includes(`id="${anchor}"`)) problems.push(`${from}: no #${anchor} on ${page}`);
};

const seen = new Map();
for (const [path, text] of pages) {
  const resources = [...all(text, /\s(?:src|poster)="([^"]+)"/g), ...all(text, /<link rel="(?:icon|preload|stylesheet)" href="([^"]+)"/g)];
  resources.filter(url => !/^\/(?!\/)/.test(url)).forEach(url => problems.push(`${path}: loads ${url} from elsewhere`));
  const links = all(text, /<a\b[^>]*?\shref="([^"]+)"/g).filter(url => /^[/#]/.test(url));
  const absolute = all(text, /<(?:link rel="canonical" href|meta property="og:image" content)="([^"]+)"/g).map(url => url.replace(HOST, ''));
  [...resources, ...links, ...absolute].forEach(target => checkLink(path, target));

  const ids = all(text, /\sid="([^"]+)"/g);
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach(id => problems.push(`${path}: id ${id} is used twice`));
  if (all(text, /<(h1)\b/g).length !== 1) problems.push(`${path}: needs exactly one h1`);
  for (const [name, pattern] of [['title', /<title>([^<]+)/], ['description', /<meta name="description" content="([^"]+)"/]]) {
    const value = text.match(pattern)?.[1];
    if (!value) problems.push(`${path}: no ${name}`);
    else if (seen.has(name + value)) problems.push(`${path}: same ${name} as ${seen.get(name + value)}`);
    seen.set(name + value, path);
  }
  all(text, /<script type="application\/ld\+json">(.*?)<\/script>/gs).forEach(data => JSON.parse(data));
}

problems.forEach(problem => console.error(problem));
console.log(`Checked ${pages.size} pages: ${problems.length} problems.`);
process.exitCode = problems.length ? 1 : 0;
