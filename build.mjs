// Renders the site from content/ and templates/ into static HTML. No dependencies: `node build.mjs`.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ORIGIN } from './templates/layout.mjs';
import { homePage } from './templates/home.mjs';
import { inOrder, modulePage, modulesIndexPage } from './templates/modules.mjs';
import { videosPage } from './templates/videos.mjs';
import { notFoundPage } from './templates/not-found.mjs';
import { filledAreas, inOrder as scenariosInOrder, scenarioPage, scenariosPage } from './templates/scenarios.mjs';
import { scenarioPath } from './templates/scenario-cards.mjs';
import { printOf, scenarioProblems } from './templates/scenario-rules.mjs';

const ROOT = import.meta.dirname;
const GENERATED_FOLDERS = ['modules', 'videos', 'scenarios'];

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
const css = Object.fromEntries(['site', 'flow', 'home', 'river', 'scenarios'].map(name => [name, minify(readFileSync(join(ROOT, `assets/css/${name}.css`), 'utf8'))]));

const modules = inOrder(readList('content/modules.json'));
const written = exists('content/scenarios.json') ? readJson('content/scenarios.json') : { areas: [], scenarios: [] };
const broken = scenarioProblems(written, { modules: modules.map(module => module.slug), videos: recorded.map(video => video.slug) });
if (broken.length) {
  console.error(broken.join('\n'));
  process.exit(1);
}
const passed = exists('content/cleared-scenarios.json') ? readJson('content/cleared-scenarios.json') : {};
const gallery = { ...written, scenarios: written.scenarios.filter(scenario => passed[scenario.id] === printOf(scenario)) };
const changed = written.scenarios.filter(({ id }) => id in passed && !gallery.scenarios.some(scenario => scenario.id === id));
if (changed.length) console.warn(`Changed after the review, so not shown: ${changed.map(({ id }) => id).join(', ')}`);

const content = {
  site: { ...site, hidden: [...(videos.length ? [] : ['/videos/']), ...(gallery.scenarios.length ? [] : ['/scenarios/'])], css },
  modules,
  areas: filledAreas(gallery),
  scenarios: scenariosInOrder(gallery),
  videos,
  shots: readList('assets/shots/index.json').filter(({ file }) => file in site.clearedShots && exists(`assets/shots/${file}`))
};

const pages = [
  ['/', homePage(content)],
  ...(content.modules.length ? [['/modules/', modulesIndexPage(content)]] : []),
  ...content.modules.map(module => [`/modules/${module.slug}/`, modulePage(content, module)]),
  ...(content.videos.length ? [['/videos/', videosPage(content)]] : []),
  ...(content.scenarios.length ? [['/scenarios/', scenariosPage(content)]] : []),
  ...content.scenarios.map(scenario => [scenarioPath(scenario), scenarioPage(content, scenario)])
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

console.log(`Built ${pages.length} pages: ${content.modules.length} modules, ${content.videos.length} videos, ${content.scenarios.length} scenarios.`);
