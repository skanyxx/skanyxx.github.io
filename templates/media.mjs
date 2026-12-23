import { html } from './html.mjs';

export const VIDEO_SIZE = { width: 1280, height: 720 };

export const shotFigure = shot => html`<figure class="shot"><img src="/assets/shots/${shot.file}" width="${shot.width}" height="${shot.height}" alt="${shot.alt}" loading="lazy" decoding="async"></figure>`;

export const player = video => html`<video controls preload="none" playsinline width="${VIDEO_SIZE.width}" height="${VIDEO_SIZE.height}" poster="/assets/video/${video.slug}.jpg" aria-label="${video.title}">
<source src="/assets/video/${video.slug}.mp4" type="video/mp4">
<track kind="captions" src="/assets/video/${video.slug}.vtt" srclang="en" label="English" default>
<a href="/assets/video/${video.slug}.mp4">Download the video</a>
</video>`;
