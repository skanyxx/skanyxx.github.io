import { html } from './html.mjs';
import { icon } from './icons.mjs';
import { breadcrumbs, contactBand, page } from './layout.mjs';
import { flowPlayer } from './flow.mjs';
import { section } from './parts.mjs';
import { LEVEL_NAMES, levelOf, scenarioCards, scenarioPath } from './scenario-cards.mjs';
import { LEVELS } from './scenario-rules.mjs';

const PATH = '/scenarios/';

const TOOLS = html`<button type="button" data-again data-always hidden>Restart</button><button type="button" data-hold hidden>Pause motion</button>`;

const ends = ({ decision }) => decision && html`<dl class="flow-ends wrap">
  <div data-end="approve" data-of="${decision.node}"><dt>If approved</dt><dd>${decision.approve}</dd></div>
  <div data-end="reject" data-of="${decision.node}"><dt>If rejected</dt><dd>${decision.reject}</dd></div>
</dl>`;

const needLines = (scenario, levels) => levels.flatMap(level => scenario.needs.filter(need => need.level === level)
  .map(need => html`<li class="need-line need-${level}"><strong>${LEVEL_NAMES[level]}</strong> ${need.text}</li>`));

/** What someone has to connect or bring stands beside the title; what comes with Skanyxx follows below the flow. */
const toProvide = ({ site, modules }, scenario) => {
  const business = modules.filter(({ slug }) => scenario.modules.includes(slug) && site.scenarios.business.includes(slug));
  const lines = needLines(scenario, ['bring', 'connect']);
  return html`<div class="needs"><p class="needs-name" aria-hidden="true">What you need</p><ul aria-label="What you need">${lines.length ? lines : needLines(scenario, ['builtin'])}</ul>
  ${business.length > 0 && html`<p>Part of the Business edition: ${business.map(({ name }) => name).join(', ')}</p>`}</div>`;
};

const included = ({ site }, scenario) => {
  const ends = scenario.nodes.filter(({ id, kind }) => kind === 'output' && !scenario.links.some(link => link.from === id));
  const lines = levelOf(scenario) === 'builtin' ? [] : needLines(scenario, ['builtin']);
  const examples = scenario.needs.some(need => need.level === 'bring');
  const manyEnds = ends.length > 1 && scenario.modules.includes('workflows');
  return (lines.length > 0 || examples || manyEnds) && html`<div class="wrap included">${lines.length > 0 && html`<ul>${lines}</ul>`}${examples && html`<p>Tool names of the systems you connect are examples.</p>`}${manyEnds && html`<p>${site.scenarios.endsNote}</p>`}</div>`;
};

/** Title, needs and the playing flow: the part that the list page exchanges when another scenario is chosen. */
const stage = (data, scenario, heading) => {
  const title = heading === 'h1' ? html`<h1 id="scenario-title" tabindex="-1">${scenario.title}</h1>` : html`<h2 id="scenario-title" tabindex="-1">${scenario.title}</h2>`;
  return html`<article class="scenario" data-scenario="${scenario.id}" aria-labelledby="scenario-title">
<div class="wrap scenario-head">
  <div><p class="scenario-kind"><span class="tag">Example</span> ${data.areas.find(area => area.id === scenario.area).name}</p>
  ${title}
  <p class="large">${scenario.problem}</p>
  <p class="scenario-start"><strong>Starts when</strong> ${scenario.trigger.label}</p></div>
  ${toProvide(data, scenario)}
</div>
${flowPlayer(scenario, { label: `Example flow: ${scenario.title}`, tools: TOOLS, after: html`${ends(scenario)}${included(data, scenario)}` })}
</article>`;
};

const inOrder = ({ areas, scenarios }) => areas.flatMap(area => scenarios.filter(scenario => scenario.area === area.id));

/** Only areas that have something to show. */
export const filledAreas = ({ areas, scenarios }) => areas.filter(area => scenarios.some(scenario => scenario.area === area.id));

const choice = (name, value, label, checked) => html`<label class="choice"><input type="radio" name="${name}" value="${value}"${checked && html` checked`}><span>${label}</span></label>`;

export const scenariosPage = data => {
  const { site, areas, scenarios } = data;
  const first = scenarios.find(scenario => scenario.id === site.scenarios.first) ?? scenarios[0];
  return page({
    site,
    path: PATH,
    title: `${scenarios.length} things to do with Skanyxx, as live flows`,
    description: 'Example flows you can play: development, DevOps, bots, tickets, knowledge, support, content, finance, data and governance. Each says what it needs.',
    styles: ['flow', 'scenarios'],
    modules: ['flow', 'scenarios'],
    data: [breadcrumbs([['Skanyxx', '/'], ['Scenarios', PATH]])],
    body: html`<div class="wrap scenarios-top"><h1>${site.scenarios.title}</h1><p class="intro">${site.scenarios.intro} <a href="#list-title">All ${scenarios.length} are below.</a></p></div>
<div data-stage>${stage(data, first, 'h2')}</div>
<nav class="wrap scenario-turn" aria-label="Scenarios" data-turn hidden>
  <button type="button" class="btn btn-line" data-previous>${icon('back')}<span>Previous</span></button>
  <a class="more" href="${scenarioPath(first)}" data-open>Steps, modules and video ${icon('arrow')}</a>
  <button type="button" class="btn btn-line" data-next><span>Next: <b></b></span>${icon('arrow')}</button>
</nav>
<section class="wrap band" aria-labelledby="list-title">
  <h2 id="list-title">All ${scenarios.length} scenarios</h2>
  <p class="edition-note">${site.scenarios.editionNote}</p>
  <form class="filters" role="search" data-filters hidden>
    <label class="find"><span>Search</span><input type="search" name="q" placeholder="invoice, Slack, review" autocomplete="off"></label>
    <fieldset><legend>Area</legend><div>${choice('area', '', 'All areas', true)}${areas.map(area => choice('area', area.id, area.name))}</div></fieldset>
    <fieldset><legend>What it needs</legend><div>${choice('needs', '', 'Anything', true)}${LEVELS.map(level => choice('needs', level, LEVEL_NAMES[level]))}</div></fieldset>
    <p><output data-count></output> <button type="reset" class="more" data-clear hidden>Clear the choice</button></p>
  </form>
  ${areas.map(area => html`<section class="area" data-group="${area.id}" aria-labelledby="area-${area.id}"><div class="area-head"><h3 id="area-${area.id}">${area.name}</h3><p>${area.intro}</p></div>${scenarioCards(scenarios.filter(scenario => scenario.area === area.id))}</section>`)}
</section>
${contactBand(site)}`
  });
};

const cut = (text, most) => (text.length <= most ? text : `${text.slice(0, most - 1).replace(/\s+\S*$/, '').replace(/[.,;:]$/, '')}…`);

export const scenarioPage = (data, scenario) => {
  const { site, areas, scenarios, modules, videos } = data;
  const at = scenarios.indexOf(scenario);
  const [before, after] = [scenarios.at(at - 1), scenarios[(at + 1) % scenarios.length]];
  const video = videos.find(item => item.slug === scenario.video);
  const used = scenario.modules.map(slug => modules.find(module => module.slug === slug));
  const alike = scenarios.filter(other => other.area === scenario.area && other !== scenario).slice(0, 3);
  const area = areas.find(item => item.id === scenario.area);
  return page({
    site,
    path: scenarioPath(scenario),
    title: `${scenario.title}: an example flow | Skanyxx`,
    description: cut(`${scenario.title}. ${scenario.result} ${scenario.problem}`, 158),
    styles: ['flow', 'scenarios'],
    modules: ['flow'],
    data: [breadcrumbs([['Skanyxx', '/'], ['Scenarios', PATH], [scenario.title, scenarioPath(scenario)]])],
    body: html`<p class="wrap crumbs scenario-crumbs"><a href="${PATH}">Scenarios</a> / <a href="${PATH}?area=${area.id}">${area.name}</a></p>
${stage(data, scenario, 'h1')}
${section('result', 'What you have at the end', html`<p class="large">${scenario.result}</p>`)}
${section('steps', 'Step by step', html`<ol class="steps">${scenario.steps.map(step => html`<li>${step}</li>`)}</ol>`)}
${section('with', 'Made with', html`<div><ul class="used-modules">${used.map(module => html`<li><a href="/modules/${module.slug}/"><strong>${module.name}</strong> <span>${module.tagline}</span></a></li>`)}</ul>
  ${video && html`<p><a class="more" href="/videos/#${video.slug}">${icon('play')} Watch: ${video.title} ${icon('arrow')}</a></p>`}</div>`)}
${alike.length > 0 && html`<section class="wrap band" aria-labelledby="alike-title"><h2 id="alike-title">More in ${area.name}</h2>${scenarioCards(alike)}</section>`}
<nav class="wrap neighbours" aria-label="More scenarios"><a class="prev" href="${scenarioPath(before)}"><span>Previous</span>${before.title}</a><a class="next" href="${scenarioPath(after)}"><span>Next</span>${after.title}</a></nav>
${contactBand(site)}`
  });
};

export { inOrder };
