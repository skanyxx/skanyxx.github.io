// Renders the site from content/ and templates/ into static HTML. No dependencies: `node build.mjs`.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ORIGIN } from './templates/layout.mjs';
import { homePage } from './templates/home.mjs';
import { inOrder, modulePage, modulesIndexPage } from './templates/modules.mjs';
import { videosPage } from './templates/videos.mjs';
import { notFoundPage } from './templates/not-found.mjs';

const ROOT = import.meta.dirname;
const GENERATED_FOLDERS = ['modules', 'videos'];

const exists = path => existsSync(join(ROOT, path));
const readJson = path => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const readList = path => (exists(path) ? readJson(path) : []);

const write = (path, content) => {
  const file = join(ROOT, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, String(content));
};

// A video or a screenshot is shown once content/site.json lists it as cleared after review and its files are there. The home page keeps
// the order of that list.
const site = readJson('content/site.json');
const recorded = readList('content/videos.json');
const videos = Object.keys(site.clearedVideos).flatMap(cleared => recorded.filter(({ slug }) => slug === cleared))
  .filter(({ slug }) => ['mp4', 'jpg', 'vtt'].every(type => exists(`assets/video/${slug}.${type}`)));
// The styles go into each page, so that the first paint needs one answer from the server and not two.
const minify = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};,]) ?/g, '$1').replace(/;}/g, '}');
const css = Object.fromEntries(['site', 'home', 'river'].map(name => [name, minify(readFileSync(join(ROOT, `assets/css/${name}.css`), 'utf8'))]));

const content = {
  site: { ...site, hasVideos: videos.length > 0, css },
  modules: inOrder(readList('content/modules.json')),
  videos,
  shots: readList('assets/shots/index.json').filter(({ file }) => file in site.clearedShots && exists(`assets/shots/${file}`))
};

const pages = [
  ['/', homePage(content)],
  ...(content.modules.length ? [['/modules/', modulesIndexPage(content)]] : []),
  ...content.modules.map(module => [`/modules/${module.slug}/`, modulePage(content, module)]),
  ...(content.videos.length ? [['/videos/', videosPage(content)]] : [])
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
