import { html } from './html.mjs';
import { icon } from './icons.mjs';
import { ORIGIN, breadcrumbs, contactBand, page } from './layout.mjs';
import { VIDEO_SIZE, playerWithChapters, videoOf } from './media.mjs';
import { GROUPS } from './groups.mjs';

const PATH = '/videos/';

export const videoCards = videos => html`<ul class="cards">${videos.map(video => html`<li><a href="${PATH}#${video.slug}">
  <img src="/assets/video/${video.slug}.jpg" width="${VIDEO_SIZE.width}" height="${VIDEO_SIZE.height}" alt="" loading="lazy" decoding="async">
  <strong>${video.title}</strong><span class="mono">${video.duration}</span></a></li>`)}</ul>`;

const seconds = duration => duration.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);

const videoData = (video, site) => {
  const file = `${ORIGIN}/assets/video/${video.slug}.mp4`;
  const length = seconds(video.duration);
  const chapters = video.chapters ?? [];
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: video.title,
    description: video.summary,
    duration: `PT${length}S`,
    uploadDate: site.published,
    contentUrl: file,
    thumbnailUrl: `${ORIGIN}/assets/video/${video.slug}.jpg`,
    hasPart: chapters.map(({ start, title }, i) => ({
      '@type': 'Clip', name: title, startOffset: start, endOffset: chapters[i + 1]?.start ?? length, url: `${file}#t=${start}`
    }))
  };
};

/** Videos under the group of the module they show, in the order of the modules. */
const byGroup = (modules, videos) => {
  const placed = modules.flatMap(module => {
    const video = videoOf(module, videos);
    return video ? [{ group: module.group, video }] : [];
  });
  const lost = videos.filter(video => !placed.some(item => item.video === video));
  if (lost.length) throw new Error(`No module shows these videos: ${lost.map(video => video.slug).join(', ')}`);
  return GROUPS.map(group => ({ group, videos: placed.filter(item => item.group === group).map(item => item.video) }))
    .filter(item => item.videos.length > 0);
};

const lesson = (video, modules) => {
  const used = modules.filter(module => video.modules.includes(module.slug));
  return html`<article class="lesson" id="${video.slug}" aria-labelledby="${video.slug}-title">
  <div class="lesson-head"><h3 id="${video.slug}-title">${video.title}</h3><p>${video.summary}</p></div>
  ${playerWithChapters(video)}
  <div class="lesson-steps"><h4>Do it yourself</h4><ol class="steps">${video.steps.map(step => html`<li>${step}</li>`)}</ol>
  ${used.length > 0 && html`<p class="used">More about ${used.map((module, i) => html`${i > 0 && ', '}<a href="/modules/${module.slug}/">${module.name}</a>`)}</p>`}</div>
</article>`;
};

export const videosPage = ({ site, modules, videos }) => {
  const groups = byGroup(modules, videos);
  return page({
    site,
    path: PATH,
    title: 'Skanyxx videos: the modules in use, step by step',
    description: 'Screen recordings of Skanyxx, module by module: what each part is for, how to use it step by step, and why. With captions, chapters and written steps.',
    scripts: ['videos'],
    data: [breadcrumbs([['Skanyxx', '/'], ['Videos', PATH]]), ...videos.map(video => videoData(video, site))],
    body: html`<div class="page-top"><div class="wrap page-head">
  <h1>Videos</h1>
  <p class="intro">Skanyxx being used, module by module. No sound: captions say what happens and why, and chapters jump to each part.</p>
</div></div>
<nav class="wrap lesson-index" aria-label="Videos on this page">${groups.map(({ group, videos: list }) => html`<div><h2>${group}</h2><ul>${list.map(video => html`<li><a href="#${video.slug}">${icon('play')}<span>${video.title}</span> <span class="mono">${video.duration}</span></a></li>`)}</ul></div>`)}</nav>
${groups.map(({ group, videos: list }) => html`<section class="wrap band" aria-labelledby="group-${group}">
  <h2 id="group-${group}">${group}</h2>
  ${list.map(video => lesson(video, modules))}
</section>`)}
${contactBand(site)}`
  });
};
