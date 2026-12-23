import { html } from './html.mjs';
import { page } from './layout.mjs';

export const notFoundPage = ({ site }) => page({
  site,
  path: '/404.html',
  title: 'Page not found | Skanyxx',
  description: 'This page does not exist.',
  noindex: true,
  body: html`<div class="page-top"><div class="wrap page-head lost">
  <h1>This path is <em>not taken.</em></h1>
  <p class="intro">The page does not exist, or it has moved.</p>
  <p class="actions"><a class="btn btn-lime" href="/">Go to the home page</a><a class="btn btn-line" href="/modules/">See the modules</a></p>
</div></div>`
});
