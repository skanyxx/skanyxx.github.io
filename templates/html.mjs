/** Markup that is already safe. Everything else `html` interpolates is escaped. */
class Markup {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = text => String(text).replace(/[&<>"']/g, c => ENTITIES[c]);

const render = value => {
  if (value === null || value === undefined || value === false) return '';
  if (Array.isArray(value)) return value.map(render).join('');
  return value instanceof Markup ? value.text : escape(value);
};

export const raw = text => new Markup(text);

export const html = (strings, ...values) =>
  new Markup(strings.reduce((out, part, i) => out + render(values[i - 1]) + part));

/** JSON for a script element: `<` is escaped so the data can never close it. */
export const jsonLd = data =>
  raw(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);
