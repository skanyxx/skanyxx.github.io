import { html, jsonLd } from './html.mjs';
import { icon, mark } from './icons.mjs';

export const ORIGIN = 'https://skanyxx.com';

const NAV = [
  ['/modules/', 'Modules'],
  ['/#architecture', 'How it works'],
  ['/#security', 'Security'],
  ['/#editions', 'Editions'],
  ['/how-to/', 'How-to']
];

const FOOT = [...NAV, ['/#faq', 'FAQ'], ['/#contact', 'Contact']];

const shown = (links, site) => links.filter(([href]) => href !== '/how-to/' || site.hasVideos);

export const demoLink = contact => `mailto:${contact.email}?subject=${encodeURIComponent(contact.subject)}`;

const head = ({ title, description, path, site, styles, data, noindex }) => html`<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
${noindex ? html`<meta name="robots" content="noindex">` : html`<link rel="canonical" href="${ORIGIN}${path}">
<meta property="og:url" content="${ORIGIN}${path}">`}
<meta property="og:site_name" content="Skanyxx">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${ORIGIN}/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${site.ogAlt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#070807">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/schibsted-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/newsreader-italic.woff2" as="font" type="font/woff2" crossorigin>
${styles.map(name => html`<link rel="stylesheet" href="/assets/css/${name}.css">
`)}${styles.includes('river') && html`<noscript><style>.sky{display:none}body{background:#070807 url("/assets/river-still.jpg") center top / cover no-repeat fixed}</style></noscript>
`}${data.map(jsonLd)}`;

const navLink = path => ([href, label]) =>
  html`<li><a href="${href}"${href === path ? html` aria-current="page"` : ''}>${label}</a></li>`;

const header = (path, site, tool) => html`<header class="top">
  <div class="wrap bar">
    <a class="brand" href="/">${mark}<span>Skanyxx</span></a>
    <nav class="bar-links" aria-label="Main"><ul>${shown(NAV, site).map(navLink(path))}</ul></nav>
    ${tool}
    <a class="btn btn-line bar-demo" href="${demoLink(site.contact)}">Book a demo</a>
    <details class="menu">
      <summary>${icon('menu')}<span>Menu</span></summary>
      <nav aria-label="Menu"><ul>${shown(NAV, site).map(navLink(path))}<li><a href="${demoLink(site.contact)}">Book a demo</a></li>${tool && html`<li>${tool}</li>`}</ul></nav>
    </details>
  </div>
</header>`;

const footer = site => html`<footer class="foot">
  <div class="wrap" data-quiet>
    <a class="brand" href="/">${mark}<span>Skanyxx</span></a>
    <nav aria-label="Footer"><ul>${shown(FOOT, site).map(([href, label]) => html`<li><a href="${href}">${label}</a></li>`)}</ul></nav>
    <p>© 2026 Skanyxx. Built on <a href="https://kagent.dev" rel="noopener">kagent</a>. This site sets no cookies and loads nothing from other hosts.</p>
    <p>${site.trademarks}</p>
  </div>
</footer>`;

export const page = ({ title, description, path, site, body, styles = [], scripts = [], modules = [], tool = null, data = [], noindex = false }) => html`<!doctype html>
<html lang="en">
<head>
${head({ title, description, path, site, styles: ['site', ...styles], data, noindex })}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${header(path, site, tool)}
<main id="main" tabindex="-1">
${body}
</main>
${footer(site)}
${['site', ...scripts].map(name => html`<script src="/assets/js/${name}.js" defer></script>
`)}${modules.map(name => html`<script type="module" src="/assets/js/${name}.js"></script>
`)}</body>
</html>
`;

export const breadcrumbs = trail => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ORIGIN + path }))
});

/** The closing call on every page. */
export const contactBand = site => html`<section class="contact" id="contact" aria-labelledby="contact-title">
  <div class="wrap">
    <h2 id="contact-title" data-quiet>${site.contact.title} <em>${site.contact.accent}</em></h2>
    <div data-quiet>
      <p>${site.contact.text}</p>
      <a class="btn btn-lime" href="${demoLink(site.contact)}">Book a demo</a>
      <p>Or write to <a href="mailto:${site.contact.email}">${site.contact.email}</a></p>
    </div>
  </div>
</section>`;
