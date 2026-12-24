import { html } from './html.mjs';

/** A stretch of a page with its heading at the side. */
export const section = (id, title, content, className = '') => html`<section class="wrap band split ${className}" aria-labelledby="${id}-title">
  <h2 id="${id}-title">${title}</h2>
  ${content}
</section>`;
