import { html } from './html.mjs';

export const VIDEO_SIZE = { width: 1280, height: 720 };

/** A screenshot with its line. The link opens the file; shots.js opens it large on the page instead. */
export const shotFigure = shot => html`<figure class="shot" data-quiet><a href="/assets/shots/${shot.file}"><img src="/assets/shots/${shot.file}" width="${shot.width}" height="${shot.height}" alt="${shot.alt}" loading="lazy" decoding="async"></a><figcaption>Screenshot: ${shot.caption}</figcaption></figure>`;

const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const player = video => html`<video id="play-${video.slug}" controls preload="none" playsinline width="${VIDEO_SIZE.width}" height="${VIDEO_SIZE.height}" poster="/assets/video/${video.slug}.jpg" aria-label="${video.title}">
<source src="/assets/video/${video.slug}.mp4" type="video/mp4">
<track kind="captions" src="/assets/video/${video.slug}.vtt" srclang="en" label="English">
<a href="/assets/video/${video.slug}.mp4">Download the video</a>
</video>`;

/** Text between backticks is something to type or copy, so it is set as code. */
const withCode = text => text.split('`').map((part, i) => (i % 2 ? html`<code>${part}</code>` : part));

/** Each chapter is a link into the file, so it works without a script; videos.js makes it jump in the player. */
const chapters = video => video.chapters?.length > 0 && html`<ol class="chapters" aria-label="Chapters">${video.chapters.map(chapter => html`<li><a href="/assets/video/${video.slug}.mp4#t=${chapter.start}" data-seek="${chapter.start}" data-player="play-${video.slug}"><span class="mono">${clock(chapter.start)}</span><strong>${chapter.title}</strong></a><p>${withCode(chapter.text)}</p></li>`)}</ol>`;

/** The player with its chapters beside it. */
export const playerWithChapters = video => html`<div class="watch"><div class="watch-video">${player(video)}</div>${chapters(video)}</div>`;

/** The video of a module: named in its entry, or carrying the module's own slug. */
export const videoOf = (module, videos) => videos.find(video => video.slug === (module.video ?? module.slug));
