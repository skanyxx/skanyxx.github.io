// Renders the site from content/ and templates/ into static HTML. No dependencies: `node build.mjs`.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ORIGIN } from './templates/layout.mjs';
import { homePage } from './templates/home.mjs';
import { inOrder, modulePage, modulesIndexPage } from './templates/modules.mjs';
import { howToPage } from './templates/how-to.mjs';
import { notFoundPage } from './templates/not-found.mjs';

const ROOT = import.meta.dirname;
const GENERATED_FOLDERS = ['modules', 'how-to'];

const readJson = path => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const readList = path => (existsSync(join(ROOT, path)) ? readJson(path) : []);

const write = (path, content) => {
  const file = join(ROOT, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, String(content));
};

const videos = readList('content/videos.json');
const content = {
  site: { ...readJson('content/site.json'), hasVideos: videos.length > 0 },
  modules: inOrder(readList('content/modules.json')),
  videos,
  shots: readList('assets/shots/index.json')
};

const pages = [
  ['/', homePage(content)],
  ...(content.modules.length ? [['/modules/', modulesIndexPage(content)]] : []),
  ...content.modules.map(module => [`/modules/${module.slug}/`, modulePage(content, module)]),
  ...(content.videos.length ? [['/how-to/', howToPage(content)]] : [])
];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(([path]) => `  <url><loc>${ORIGIN}${path}</loc></url>`).join('\n')}
</urlset>
`;

GENERATED_FOLDERS.forEach(folder => rmSync(join(ROOT, folder), { recursive: true, force: true }));
pages.forEach(([path, markup]) => write(`${path}index.html`, markup));
write('404.html', notFoundPage(content));
write('sitemap.xml', sitemap);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);

console.log(`Built ${pages.length} pages: ${content.modules.length} modules, ${content.videos.length} videos.`);
