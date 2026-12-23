import { html } from './html.mjs';

/** The sky behind the page. */
export const riverCanvas = html`<canvas class="sky" data-sky aria-hidden="true"></canvas>`;

/** The one control that stops all motion on the page; it sits in the header. */
export const motionButton = html`<button class="motion" type="button" data-motion hidden>Pause motion</button>`;
