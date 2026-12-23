import { html } from './html.mjs';
import { icon } from './icons.mjs';
import { ORIGIN, breadcrumbs, contactBand, page } from './layout.mjs';
import { VIDEO_SIZE, player } from './media.mjs';

export const videoCards = videos => html`<ul class="cards">${videos.map(video => html`<li><a href="/how-to/#${video.slug}">
  <img src="/assets/video/${video.slug}.jpg" width="${VIDEO_SIZE.width}" height="${VIDEO_SIZE.height}" alt="" loading="lazy" decoding="async">
  <strong>${video.title}</strong><span class="mono">${video.duration}</span></a></li>`)}</ul>`;

const isoDuration = duration => {
  const [minutes, seconds] = duration.split(':').map(Number);
  return `PT${minutes}M${seconds}S`;
};

const videoData = (video, site) => ({
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: video.title,
  description: video.summary,
  duration: isoDuration(video.duration),
  uploadDate: site.published,
  contentUrl: `${ORIGIN}/assets/video/${video.slug}.mp4`,
  thumbnailUrl: `${ORIGIN}/assets/video/${video.slug}.jpg`
});

const lesson = (video, modules) => {
  const used = modules.filter(module => video.modules.includes(module.slug));
  return html`<article class="wrap lesson" id="${video.slug}" aria-labelledby="${video.slug}-title">
  <div class="lesson-video">${player(video)}</div>
  <div class="lesson-text">
    <h2 id="${video.slug}-title">${video.title}</h2>
    <p>${video.summary}</p>
    <ol class="steps">${video.steps.map(step => html`<li>${step}</li>`)}</ol>
    ${used.length > 0 && html`<p class="used">Modules in this video: ${used.map((module, i) => html`${i > 0 && ', '}<a href="/modules/${module.slug}/">${module.name}</a>`)}</p>`}
  </div>
</article>`;
};

export const howToPage = ({ site, modules, videos }) => page({
  site,
  path: '/how-to/',
  title: 'How to use Skanyxx: short videos with written steps',
  description: 'Short screen recordings of Skanyxx in use: a first chat, company memory, building a flow, creating an agent, tickets, access and audit, with written steps.',
  data: [breadcrumbs([['Skanyxx', '/'], ['How-to', '/how-to/']]), ...videos.map(video => videoData(video, site))],
  body: html`<div class="page-top"><div class="wrap page-head">
  <h1>How to use Skanyxx</h1>
  <p class="intro">Short screen recordings, without sound, with captions. The same steps are written next to each one.</p>
  <nav aria-label="Videos on this page"><ul class="lesson-list">${videos.map(video => html`<li><a href="#${video.slug}">${icon('play')}${video.title} <span class="mono">${video.duration}</span></a></li>`)}</ul></nav>
</div></div>
${videos.map(video => lesson(video, modules))}
${contactBand(site)}`
});
