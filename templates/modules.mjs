import { html } from './html.mjs';
import { groupIcon, icon } from './icons.mjs';
import { breadcrumbs, contactBand, page } from './layout.mjs';
import { playerWithChapters, shotFigure, videoOf } from './media.mjs';
import { GROUPS } from './groups.mjs';
import { section } from './parts.mjs';
import { mixOf, scenarioCards } from './scenario-cards.mjs';

const STATUS = {
  available: null,
  experimental: { tag: 'Experimental', text: 'Experimental. It works, but it may still change.' },
  addon: { tag: 'Add-on', text: 'Licensed as an add-on.' }
};

const modulePath = module => `/modules/${module.slug}/`;
const statusTag = module => STATUS[module.status] && html` <span class="tag">${STATUS[module.status].tag}</span>`;

export const inOrder = list => GROUPS.flatMap(group => list.filter(module => module.group === group));

/** Modules by group. `heading` keeps the outline right: h3 on the home page, h2 on the index. */
export const moduleGroups = (site, list, heading) => GROUPS.map(group => {
  const members = list.filter(module => module.group === group);
  const title = heading === 'h2' ? html`<h2>${group}</h2>` : html`<h3>${group}</h3>`;
  return members.length > 0 && html`<div class="group">
  <div class="group-head">${title}<p>${site.groups[group]}</p></div>
  <ul class="cells cells-link">${members.map(module => html`<li><a href="${modulePath(module)}"><strong>${module.name}</strong>${statusTag(module)}<span>${module.tagline}</span></a></li>`)}</ul>
</div>`;
});

export const modulesIndexPage = ({ site, modules }) => page({
  site,
  path: '/modules/',
  title: `All ${modules.length} Skanyxx modules and what they do`,
  description: 'What each part of Skanyxx does, who it is for, how to use it and where its limits are: chat, memory, agents, workflows, access, audit and more.',
  data: [breadcrumbs([['Skanyxx', '/'], ['Modules', '/modules/']])],
  body: html`<div class="page-top"><div class="wrap page-head">
  <h1>Modules</h1>
  <p class="intro">What each part of Skanyxx does, who it is for, how to start, and where it stops.</p>
</div></div>
<div class="wrap band-flush">${moduleGroups(site, modules, 'h2')}</div>
${contactBand(site)}`
});

const ROW = 72;

/** The module as a step on the canvas, linked to the modules it works with. */
const relatedMap = (module, related) => {
  const height = related.length * ROW;
  const middle = height / 2;
  return related.length > 0 && html`<section class="wrap band related" aria-labelledby="related-title">
  <h2 id="related-title">Works with</h2>
  <nav class="map" aria-labelledby="related-title" style="--rows:${related.length}">
  <p class="map-self"><span class="node-icon">${groupIcon(module.group)}</span><strong>${module.name}</strong></p>
  <svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">${related.map((_, i) => {
    const y = i * ROW + ROW / 2;
    return html`<path d="M0 ${middle}C50 ${middle} 50 ${y} 100 ${y}"/>`;
  })}</svg>
  <ul>${related.map(other => html`<li><a href="${modulePath(other)}"><span class="node-icon">${groupIcon(other.group)}</span>${other.name}</a></li>`)}</ul>
</nav>
</section>`;
};

const terms = items => html`<dl class="terms">${items.map(([term, text]) => html`<div><dt>${term}</dt><dd>${text}</dd></div>`)}</dl>`;

const neighbours = (module, ordered) => {
  const at = ordered.indexOf(module);
  const link = (other, label, side) => other && html`<a class="${side}" href="${modulePath(other)}"><span>${label}</span>${other.name}</a>`;
  return html`<nav class="wrap neighbours" aria-label="More modules">${link(ordered[at - 1], 'Previous', 'prev')}${link(ordered[at + 1], 'Next', 'next')}</nav>`;
};

const describe = module => {
  const text = `${module.name} in Skanyxx. ${module.tagline}`;
  const full = `${text} ${module.summary}`;
  if (full.length <= 160) return full;
  return `${full.slice(0, 157).replace(/\s+\S*$/, '').replace(/[.,;:]$/, '')}…`;
};

const MOST_SCENARIOS = 6;

export const modulePage = ({ site, modules, videos, shots, scenarios }, module) => {
  const related = module.related.map(slug => modules.find(other => other.slug === slug));
  const video = videoOf(module, videos);
  const pictures = shots.filter(item => item.module === module.slug);
  const status = STATUS[module.status];
  // Those where the module comes first in the list are the ones it is most about.
  const most = scenarios.filter(scenario => scenario.modules[0] === module.slug);
  const also = scenarios.filter(scenario => scenario.modules.indexOf(module.slug) > 0);
  const examples = [...mixOf(most, MOST_SCENARIOS), ...mixOf(also, MOST_SCENARIOS)].slice(0, MOST_SCENARIOS);
  return page({
    site,
    path: modulePath(module),
    title: `${module.name} | Skanyxx, the workspace for AI agents`,
    description: describe(module),
    styles: examples.length > 0 ? ['scenarios'] : [],
    scripts: [...(video ? ['videos'] : []), ...(pictures.length > 0 ? ['shots'] : [])],
    data: [breadcrumbs([['Skanyxx', '/'], ['Modules', '/modules/'], [module.name, modulePath(module)]])],
    body: html`<div class="page-top" style="--shift:${(modules.indexOf(module) * 37) % 100}%"><div class="wrap page-head">
  <p class="crumbs"><a href="/modules/">Modules</a> / ${module.group}</p>
  <h1>${module.name}</h1>
  <p class="tagline">${module.tagline}</p>
  ${status && html`<p class="status-line"><span class="tag">${status.tag}</span> ${status.text}</p>`}
</div></div>
${section('problem', 'The problem', html`<p class="large">${module.problem}</p>`)}
${section('purpose', 'What it is for', html`<div><p class="large">${module.summary}</p>
  <p class="audience"><strong>Who it is for</strong> ${module.audience}</p>
  ${terms(module.helps.map(({ who, text }) => [who, text]))}</div>`)}
${video && html`<section class="wrap band" aria-labelledby="video-title">
  <h2 id="video-title">See it being used</h2>
  <p class="large watch-intro">${video.summary}</p>
  ${playerWithChapters(video)}
  <p><a class="more" href="/videos/">More videos ${icon('arrow')}</a></p>
</section>`}
${pictures.length > 0 && html`<div class="wrap">${pictures.map(shotFigure)}</div>`}
<section class="wrap band" aria-labelledby="can-title">
  <h2 id="can-title">What you can do</h2>
  <ul class="cells cells-3">${module.capabilities.map(item => html`<li><h3>${item.title}</h3><p>${item.text}</p></li>`)}</ul>
</section>
${examples.length > 0 && html`<section class="wrap band" aria-labelledby="examples-title">
  <h2 id="examples-title">Example flows with ${module.name}</h2>
  ${scenarioCards(examples)}
  <p class="after-cards"><a class="more" href="/scenarios/">All scenarios ${icon('arrow')}</a></p>
</section>`}
${section('parts', 'Its parts', terms(module.parts.map(({ name, text }) => [name, text])))}
${section('inside', 'How it works inside', html`<ol class="inside">${module.howItWorks.map(step => html`<li><h3>${step.title}</h3><p>${step.text}</p></li>`)}</ol>`)}
${section('technologies', 'Technologies', terms(module.technologies.map(({ name, role }) => [name, role])))}
${section('use', 'How to use it', html`<ol class="steps">${module.steps.map(step => html`<li>${step}</li>`)}</ol>`)}
${module.limits.length > 0 && section('limits', 'Good to know', html`<ul class="limits">${module.limits.map(limit => html`<li>${limit}</li>`)}</ul>`)}
${relatedMap(module, related)}
${neighbours(module, modules)}
${contactBand(site)}`
  });
};
