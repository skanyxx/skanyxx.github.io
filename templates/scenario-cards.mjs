import { html } from './html.mjs';
import { flowShape } from './flow.mjs';
import { LEVELS } from './scenario-rules.mjs';

export const scenarioPath = scenario => `/scenarios/${scenario.id}/`;

export const LEVEL_NAMES = { builtin: 'Works out of the box', connect: 'Connect', bring: 'Bring your own' };

/** How much a scenario asks for is what its hardest need asks for. */
export const levelOf = scenario => LEVELS.findLast(level => scenario.needs.some(need => need.level === level));

const CARD_LEVELS = { builtin: 'Works out of the box', connect: 'Needs a connection', bring: 'Needs a tool you bring' };

export const needMark = level => html`<span class="need need-${level}">${CARD_LEVELS[level]}</span>`;

const card = scenario => {
  const words = [...scenario.modules, scenario.trigger.kind, scenario.trigger.label, ...scenario.needs.map(need => need.text), ...scenario.nodes.flatMap(node => [node.title, ...(node.tools ?? [])])];
  return html`<li class="scenario-card" data-card="${scenario.id}" data-area="${scenario.area}" data-level="${levelOf(scenario)}" data-words="${words.join(' ')}"><a href="${scenarioPath(scenario)}">
  ${flowShape(scenario)}
  <strong>${scenario.title}</strong>
  ${needMark(levelOf(scenario))}
  <span class="scenario-problem">${scenario.problem}</span></a></li>`;
};

export const scenarioCards = scenarios => html`<ul class="scenario-cards">${scenarios.map(card)}</ul>`;

/** A few of them that differ: in what they need first, then in their area. */
export const mixOf = (scenarios, count) => {
  const picked = [];
  const used = (key, scenario) => picked.filter(other => key(other) === key(scenario)).length;
  const sameness = scenario => 10 * used(levelOf, scenario) + used(({ area }) => area, scenario);
  while (picked.length < Math.min(count, scenarios.length)) {
    const left = scenarios.filter(scenario => !picked.includes(scenario));
    picked.push(left.reduce((best, scenario) => (sameness(scenario) < sameness(best) ? scenario : best)));
  }
  return picked;
};
