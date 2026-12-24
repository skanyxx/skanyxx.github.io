// Writes the last commit to a folder as it may be published: `node release.mjs <new folder>`.
// It stops, and leaves no folder behind, when something in it must not be public.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, rmdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';

const ROOT = import.meta.dirname;
const PUBLIC_EMAIL = 'support@skanyxx.com';
const PRIVATE = ['content/videos.json', 'content/scenarios.json', 'assets/shots/index.json']; // also hold the texts of what is not cleared
const VIDEO_TYPES = ['mp4', 'jpg', 'vtt'];

// Anything that is not named here stops the release, so a new kind of file needs a decision first.
const PUBLIC = [
  /^(\.nojekyll|CNAME|README\.md|favicon\.ico|robots\.txt|sitemap\.xml|404\.html|index\.html|(build|check|release|clear-scenarios)\.mjs)$/,
  /^(modules|videos|scenarios)\/([a-z0-9-]+\/)?index\.html$/,
  /^content\/(modules|site|cleared-scenarios)\.json$/,
  /^templates\/[a-z-]+\.mjs$/,
  /^tools\/og\.html$/,
  /^assets\/[\w-]+\.(svg|png|jpg|md|txt)$/,
  /^assets\/(css|js|fonts|licenses)\/[\w.-]+\.(css|js|woff2|txt)$/,
  /^assets\/video\/[a-z0-9-]+\.(mp4|jpg|vtt)$/,
  /^assets\/shots\/[a-z0-9-]+\.webp$/
];
const EMAIL = /[\w.%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
const LOCAL_PATH = /\/(Users|home|private|tmp)\/|file:\/\/|[A-Z]:\\Users/;

const stop = message => {
  console.error(message);
  process.exit(1);
};
const git = (...args) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 2 ** 31 - 1 });

const wanted = process.argv[2] ? resolve(process.argv[2]) : stop('Usage: node release.mjs <new folder>');
if (!existsSync(dirname(wanted))) stop(`${dirname(wanted)} does not exist.`);
const target = join(realpathSync(dirname(wanted)), basename(wanted));
if (!relative(ROOT, target).startsWith('..')) stop('Choose a folder outside the repository.');
if (existsSync(target) && readdirSync(target).length > 0) stop(`${target} is not empty.`);
if (git('status', '--porcelain').length > 0) stop('There are uncommitted changes. Commit them first: a release is made from the last commit.');

const folder = mkdtempSync(join(dirname(target), 'skanyxx-release-'));
const problems = [];

const files = () => readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter(entry => !entry.isDirectory())
  .map(entry => relative(folder, join(entry.parentPath, entry.name)))
  .sort();
const read = path => readFileSync(join(folder, path));
const json = path => JSON.parse(read(path));
const hash = path => createHash('sha256').update(read(path)).digest('hex');
const run = script => execFileSync(process.execPath, [script], { cwd: folder, stdio: 'pipe' });

const prepare = () => {
  execFileSync('tar', ['-x', '-C', folder], { input: git('archive', '--format=tar', 'HEAD') });

  const committed = new Map(files().map(path => [path, hash(path)]));
  run('build.mjs');
  const built = new Map(files().map(path => [path, hash(path)]));
  new Set([...committed.keys(), ...built.keys()]).forEach(path => {
    if (committed.get(path) !== built.get(path)) problems.push(`${path}: not up to date, run node build.mjs and commit`);
  });
};

const checkVideos = () => {
  const cleared = json('content/site.json').clearedVideos;
  const held = json('content/videos.json').filter(({ slug }) => !(slug in cleared))
    .map(({ slug, summary }) => ({ name: `the video ${slug}`, signs: [`/video/${slug}.`, summary] }));

  Object.entries(cleared).forEach(([slug, film]) => {
    const missing = VIDEO_TYPES.map(type => `assets/video/${slug}.${type}`).filter(path => !existsSync(join(folder, path)));
    if (missing.length) problems.push(...missing.map(path => `${path}: missing, but the video is cleared`));
    else if (hash(`assets/video/${slug}.mp4`) !== film) problems.push(`assets/video/${slug}.mp4: not the film that was cleared`);
  });
  files().filter(path => path.startsWith('assets/video/') && !(path.split('/')[2].replace(/\.\w+$/, '') in cleared))
    .forEach(path => rmSync(join(folder, path)));

  return held;
};

/** The build shows only cleared scenarios; this makes sure that nothing else tells of the others. */
const heldScenarios = () => {
  if (!existsSync(join(folder, 'content/scenarios.json'))) return [];
  const cleared = json('content/cleared-scenarios.json');
  return json('content/scenarios.json').scenarios.filter(({ id }) => !(id in cleared))
    .map(({ id, problem }) => ({ name: `the scenario ${id}`, signs: [`/scenarios/${id}/`, problem] }));
};

const checkShots = () => {
  const cleared = json('content/site.json').clearedShots;
  Object.entries(cleared).forEach(([file, picture]) => {
    const path = `assets/shots/${file}`;
    if (!existsSync(join(folder, path))) problems.push(`${path}: missing, but the screenshot is cleared`);
    else if (hash(path) !== picture) problems.push(`${path}: not the screenshot that was cleared`);
  });
  files().filter(path => path.startsWith('assets/shots/') && !(basename(path) in cleared)).forEach(path => rmSync(join(folder, path)));
};

const checkFiles = held => {
  const personal = new Set(`${git('log', '--all', '--format=%ae%n%ce')}`.split('\n').filter(email => email && email !== PUBLIC_EMAIL));
  const secrets = [homedir(), ...personal];

  files().forEach(path => {
    if (!PUBLIC.some(pattern => pattern.test(path))) problems.push(`${path}: not on the list of public files in release.mjs`);
    const content = read(path);
    // Pictures, fonts and films too: their metadata can name a person or a folder.
    if (secrets.some(secret => content.includes(secret))) problems.push(`${path}: holds a personal e-mail or this machine's home folder`);
    if (content.includes(0)) return;

    const text = `${content}`;
    const emails = new Set(text.match(EMAIL)?.filter(email => email.toLowerCase() !== PUBLIC_EMAIL && !email.endsWith('@example.com')));
    if (emails.size) problems.push(`${path}: ${emails.size} e-mail address(es) other than ${PUBLIC_EMAIL}`);
    const local = text.match(LOCAL_PATH);
    if (local) problems.push(`${path}: a local path (${local[0]})`);
    held.filter(({ signs }) => signs.some(sign => text.includes(sign)))
      .forEach(({ name }) => problems.push(`${path}: shows ${name}, which is not cleared`));
  });
};

try {
  prepare();
  const held = [...checkVideos(), ...heldScenarios()];
  checkShots();
  PRIVATE.forEach(path => rmSync(join(folder, path), { force: true }));
  checkFiles(held);
  run('check.mjs');
} catch (error) {
  problems.push(`${error.stderr?.length ? error.stderr : error.message}`.trim());
}

if (problems.length) {
  rmSync(folder, { recursive: true });
  stop(`${problems.join('\n')}\nNothing was written: ${problems.length} problem(s).`);
}

if (existsSync(target)) rmdirSync(target);
renameSync(folder, target);
const released = readdirSync(target, { recursive: true, withFileTypes: true }).filter(entry => !entry.isDirectory());
const names = type => released.filter(({ name }) => name.endsWith(type)).map(({ name }) => name.slice(0, -type.length)).sort().join(', ') || 'none';
console.log(`Released ${`${git('log', '-1', '--format=%h %s')}`.trim()}
${released.length} files in ${target}
Videos: ${names('.mp4')}
Screenshots: ${names('.webp')}`);
