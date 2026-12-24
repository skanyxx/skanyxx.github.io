import { html } from './html.mjs';
import { icon } from './icons.mjs';
import { ORIGIN, contactBand, demoLink, page } from './layout.mjs';
import { flowPlayer } from './flow.mjs';
import { releaseCheck } from './release-check.mjs';
import { scenarioCards } from './scenario-cards.mjs';
import { motionButton, riverCanvas } from './river.mjs';
import { moduleGroups } from './modules.mjs';
import { shotFigure, videoOf } from './media.mjs';
import { videoCards } from './videos.mjs';

const tag = text => text && html` <span class="tag">${text}</span>`;

/**
 * A stretch of the page beside the river. `river` is where the river runs (share of the page width), so the words take
 * the other side. `icons` join there, in this order.
 */
const reach = ({ id, river, icons = [], wide = false, className = '' }, content) => html`<section class="reach ${river > 0.5 ? 'reach-left' : 'reach-right'}${wide ? ' reach-wide' : ''}${icons.length > 2 && !wide ? ' reach-long' : ''} ${className}" id="${id}" aria-labelledby="${id}-title" data-river="${river}"${icons.length > 0 && html` data-icons="${icons.join(' ')}" style="--icons:${icons.length}"`}>
  <div class="words" data-quiet>${content}</div>
</section>`;

const more = ([href, label]) => html`<p><a class="more" href="${href}">${label} ${icon('arrow')}</a></p>`;

const hero = (site, videos) => html`<section class="source">
  <div class="words" data-quiet>
    <h1>${site.home.headline} <em>${site.home.accent}</em></h1>
    <p class="intro">${site.home.lead}</p>
    <p class="actions"><a class="btn btn-lime" href="${demoLink(site.contact)}">Book a demo</a>
    ${videos.length ? html`<a class="btn btn-line" href="/videos/">${icon('play')}Watch it being used</a>` : html`<a class="btn btn-line" href="/modules/">See the modules</a>`}</p>
  </div>
</section>`;

const list = items => html`<ul class="facts">${items.map(item => html`<li><h3>${item.title ?? item.name}${tag(item.tag)}${item.role && html` <span class="mono">${item.role}</span>`}</h3><p>${item.text}</p></li>`)}</ul>`;

const watchLink = (video, label) => video && more([`/videos/#${video.slug}`, label]);

const story = ({ id, river, icons, part, video }) => reach({ id, river, icons }, html`<h2 id="${id}-title">${part.title}</h2>
    <p class="intro">${part.text}</p>
    ${part.points && html`<ul class="points">${part.points.map(point => html`<li>${point}</li>`)}</ul>`}
    ${more(part.link)}${watchLink(video, part.watch)}`);

const people = ({ title, items }) => reach({ id: 'product', river: 0.24, icons: ['ai'] }, html`<h2 id="product-title">${title}</h2>${list(items)}`);

const releaseFlow = flowPlayer(releaseCheck, { label: 'Example of a flow run', tools: html`<button type="button" data-again hidden>Run it again</button>` });

const flowSection = ({ title, intro, link, watch, more: moreTitle }, video, shot, scenarios, five) => html`<section class="reach-flow" id="workflows" aria-labelledby="workflows-title" data-river="0.82">
  <div class="wrap"><div class="words" data-quiet><h2 id="workflows-title">${title}</h2><p class="intro">${intro}</p>${more(link)}${watchLink(video, watch)}</div></div>
  ${releaseFlow}
  ${scenarios.length > 0 && html`<div class="wrap flow-more" data-quiet><h3>${moreTitle}</h3>${scenarioCards(scenarios.filter(scenario => five.includes(scenario.id)).sort((a, b) => five.indexOf(a.id) - five.indexOf(b.id)))}<p class="after-cards"><a class="more" href="/scenarios/">All ${scenarios.length} scenarios ${icon('arrow')}</a></p></div>`}
  ${shot && html`<div class="wrap">${shotFigure(shot)}</div>`}
</section>`;

const architecture = (planes, deploy) => reach({ id: 'architecture', river: 0.74, icons: ['kubernetes', 'containers'], className: 'reach-tall' }, html`<h2 id="architecture-title">${planes.title}</h2>
    <p class="intro">${planes.intro}</p>
    ${list(planes.items)}
    <h3 class="sub" id="deploy">${deploy.title}</h3>
    <p>${deploy.intro}</p>
    ${list(deploy.items)}
    <p class="note">${deploy.note}</p>`);

const governance = ({ title, intro, items }) => reach({ id: 'governance', river: 0.22, icons: ['key', 'gauge'] }, html`<h2 id="governance-title">${title}</h2>
    <p class="intro">${intro}</p>
    <dl class="questions">${items.map(item => html`<div><dt>${item.q}${tag(item.tag)}</dt><dd>${item.text}</dd></div>`)}</dl>`);

const security = ({ title, intro, items }) => reach({ id: 'security', river: 0.78, icons: ['lock', 'shield'] }, html`<h2 id="security-title">${title}</h2>
    <p class="intro">${intro}</p>
    ${list(items)}`);

const modules = (site, all) => all.length > 0 && reach({ id: 'modules', river: 0.17, wide: true, icons: ['chat', 'card', 'branch', 'approval'] }, html`<h2 id="modules-title">Every module, and what it is for</h2>
    ${more(['/modules/', `See all ${all.length} modules`])}
    ${moduleGroups(site, all, 'h3')}`);

const howTo = videos => videos.length > 0 && reach({ id: 'videos', river: 0.83, wide: true }, html`<h2 id="videos-title">Watch it being used</h2>
    ${more(['/videos/', 'Videos with chapters and written steps'])}
    ${videoCards(videos.slice(0, 6))}`);

const edition = item => html`<li class="edition">
  <div><h3>${item.name}${tag(item.tag)}</h3><p>${item.for}</p></div>
  <div><h4>${item.title}</h4><p>${item.plus && html`${item.plus}: `}${item.features.join('. ')}.</p>
  ${item.note && html`<p class="note">${item.note}</p>`}</div>
</li>`;

const editions = ({ title, intro, items, addons }, contact) => reach({ id: 'editions', river: 0.83, wide: true, icons: ['licence'] }, html`<h2 id="editions-title">${title}</h2>
    <p class="intro">${intro}</p>
    <ul class="editions">${items.map(edition)}</ul>
    <h3 class="sub">Add-ons</h3>
    <ul class="addons">${addons.map(item => html`<li>${item.name}${tag(item.tag)}</li>`)}</ul>
    ${more([demoLink(contact), 'Ask about editions'])}`);

const faq = ({ title, items }) => reach({ id: 'faq', river: 0.22, icons: ['question'] }, html`<h2 id="faq-title">${title}</h2>
    <div class="answers">${items.map(item => html`<details><summary>${item.q}</summary><p>${item.a}</p></details>`)}</div>`);

const mouth = html`<div class="mouth" data-mouth aria-hidden="true"></div>`;

const structuredData = site => [
  {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${ORIGIN}/#organization`, name: 'Skanyxx', url: `${ORIGIN}/`, logo: `${ORIGIN}/assets/favicon.svg`, email: site.contact.email },
      { '@type': 'WebSite', name: 'Skanyxx', url: `${ORIGIN}/`, publisher: { '@id': `${ORIGIN}/#organization` } },
      {
        '@type': 'SoftwareApplication', name: 'Skanyxx', url: `${ORIGIN}/`, description: site.home.description,
        applicationCategory: 'BusinessApplication', operatingSystem: 'Kubernetes', publisher: { '@id': `${ORIGIN}/#organization` }
      }
    ]
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: site.faq.items.map(item => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } }))
  }
];

const videoFor = (slug, modules, videos) => videoOf(modules.find(module => module.slug === slug), videos);

export const homePage = ({ site, modules: all, videos, shots, scenarios }) => page({
  site,
  path: '/',
  title: site.home.title,
  description: site.home.description,
  styles: ['flow', 'home', 'river', ...(scenarios.length ? ['scenarios'] : [])],
  scripts: shots.some(shot => shot.module === 'workflows') ? ['shots'] : [],
  modules: ['flow', 'river'],
  tool: motionButton,
  data: structuredData(site),
  body: html`${riverCanvas}
${hero(site, videos)}
${people(site.people)}
${story({ id: 'models', river: 0.72, icons: ['claude', 'googlegemini'], part: site.models })}
${story({ id: 'memory', river: 0.27, icons: ['rag', 'database', 'document'], part: site.memory })}
${story({ id: 'studio', river: 0.73, icons: ['git', 'csharp', 'go', 'dotnet'], part: site.studio })}
${story({ id: 'tickets', river: 0.27, icons: ['python', 'typescript', 'java', 'rust'], part: site.tickets, video: videoFor('tickets', all, videos) })}
${flowSection(site.flow, videoFor('workflows', all, videos), shots.find(shot => shot.module === 'workflows'), scenarios, site.scenarios.home)}
${architecture(site.planes, site.deploy)}
${governance(site.governance)}
${security(site.security)}
${modules(site, all)}
${howTo(videos)}
${faq(site.faq)}
${editions(site.editions, site.contact)}
${mouth}
${contactBand(site)}`
});
