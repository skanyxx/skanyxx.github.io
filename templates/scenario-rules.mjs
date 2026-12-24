/** The contract for content/scenarios.json. The build stops when an entry breaks it, and so does a release. */
import { createHash } from 'node:crypto';
import { REJECTED, graphOf } from './flow-graph.mjs';

/** The SHA-256 of a scenario's data: a text changed after the review is not cleared any more. */
export const printOf = scenario => createHash('sha256').update(JSON.stringify(scenario)).digest('hex');

const KINDS = ['start', 'search', 'agent', 'group', 'branch', 'loop', 'approval', 'subflow', 'output'];
const FRAMES = ['group', 'subflow', 'loop'];
const TRIGGERS = ['manual', 'schedule', 'ticket', 'bot', 'chat'];
export const LEVELS = ['builtin', 'connect', 'bring'];
const FATEFUL = /^(publish|send|pay|deploy|merge|delete|hire|post|refund|reply)\b/i;
const PRIVATE = /\bD\d{3}\b|—|https?:|@[a-z0-9-]+\.[a-z]|\b\d+\.\d+\.\d+\.\d+\b/i;

const texts = value => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : []);

/** Two scenarios of one area must not be the same picture with other words. */
const shapeOf = ({ nodes, links }) => {
  const name = id => { const node = nodes.find(item => item.id === id); return `${node?.kind}${node?.parent ? '*' : ''}`; };
  return [nodes.map(node => name(node.id)).sort(), links.map(link => `${name(link.from)}>${name(link.to)}${link.label === REJECTED ? '!' : ''}`).sort()].join('|');
};

const check = (scenario, { areas, modules, videos }) => {
  const problems = [];
  const rule = (holds, text) => { if (!holds) problems.push(text); };
  const fits = (text, most, what) => rule(typeof text === 'string' && text.length > 0 && text.length <= most, `${what} must have 1 to ${most} characters`);
  const { nodes, links, path, decision, steps, needs, trigger } = scenario;
  const node = id => nodes.find(item => item.id === id);
  const childrenOf = id => nodes.filter(item => item.parent === id);

  rule(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(scenario.id), 'id must be lower case words with hyphens');
  rule(areas.includes(scenario.area), `unknown area ${scenario.area}`);
  fits(scenario.title, 45, 'title');
  fits(scenario.problem, 260, 'problem');
  fits(scenario.result, 200, 'result');
  rule(TRIGGERS.includes(trigger.kind), `unknown trigger ${trigger.kind}`);
  fits(trigger.label, 60, 'trigger label');
  rule(scenario.modules.length > 0 && scenario.modules.every(slug => modules.includes(slug)), 'modules must exist');
  rule(!scenario.video || videos.includes(scenario.video), `unknown video ${scenario.video}`);
  rule(needs.length > 0 && needs.every(need => LEVELS.includes(need.level) && need.text), 'needs must have a level and a text');
  rule(steps.length >= 3 && steps.length <= 7, 'steps must be 3 to 7 sentences');
  texts(scenario).filter(text => PRIVATE.test(text)).forEach(text => problems.push(`not for a public page: ${text}`));

  rule(nodes.length >= 4 && nodes.length <= 10, 'a flow has 4 to 10 nodes');
  rule(new Set(nodes.map(item => item.id)).size === nodes.length, 'node ids must differ');
  rule(nodes.filter(item => item.kind === 'start').length === 1 && nodes[0].kind === 'start', 'the first node must be the only start');
  nodes.forEach(item => {
    rule(/^[a-z0-9-]+$/.test(item.id), `${item.id}: node id must be lower case`);
    rule(KINDS.includes(item.kind), `${item.id}: unknown kind ${item.kind}`);
    fits(item.title, 28, `${item.id}: title`);
    if (item.sub) fits(item.sub, 24, `${item.id}: sub`);
    if (item.done) fits(item.done, 28, `${item.id}: done`);
    rule((item.tools ?? []).length <= 3 && (item.tools ?? []).every(tool => tool.length <= 24), `${item.id}: at most 3 tools of 24 characters`);
    if (!item.parent) return;
    rule(FRAMES.includes(node(item.parent)?.kind) && !node(item.parent).parent, `${item.id}: parent must be a group, sub-flow or loop at the top`);
    rule(item.kind !== 'approval' && item.kind !== 'start', `${item.id}: a ${item.kind} cannot be inside`);
    rule(childrenOf(item.parent).length <= 4, `${item.parent}: at most 4 inside`);
  });
  links.forEach(link => {
    rule(node(link.from) && node(link.to), `link ${link.from} > ${link.to}: no such node`);
    if (!node(link.from) || !node(link.to)) return;
    rule(node(link.from).parent === node(link.to).parent, `link ${link.from} > ${link.to} crosses a frame`);
    rule(node(link.from).kind !== 'branch' || link.label, `link ${link.from} > ${link.to} needs its case`);
    if (link.label) fits(link.label, 14, `link ${link.from} > ${link.to}: label`);
  });
  nodes.filter(item => item.kind === 'branch').forEach(item => {
    const ways = links.filter(link => link.from === item.id);
    rule(ways.length >= 2 && ways.length <= 3, `${item.id}: a branch has 2 or 3 ways`);
    rule(ways.filter(link => path.takes.includes(link.to)).length === 1, `${item.id}: path.takes must name one of its ways`);
  });
  rule(!nodes.some(item => item.kind === 'approval') || (decision && node(decision.node)?.kind === 'approval'), 'decision must name an approval');
  if (decision) ['who', 'approve', 'reject'].forEach(key => fits(decision[key], 220, `decision.${key}`));
  if (problems.length) return problems;

  const graph = graphOf(scenario);
  const reached = new Set([nodes[0].id]);
  graph.steps.forEach(({ id }) => { if (graph.links.some(link => link.to === id && reached.has(link.from))) reached.add(id); });
  graph.steps.filter(({ id }) => !reached.has(id)).forEach(({ id }) => problems.push(`${id}: cannot be reached`));
  const asked = new Set();
  graph.steps.forEach(({ id, kind }) => {
    const into = graph.links.filter(link => link.to === id);
    if (into.length && into.every(link => link.when !== 'reject' && (asked.has(link.from) || nodes.find(item => item.id === link.from)?.kind === 'approval'))) asked.add(id);
    if (FATEFUL.test(node(id)?.title ?? '') && kind !== 'approval' && kind !== 'start') rule(asked.has(id), `${id}: "${node(id).title}" must come after an approval`);
  });
  return problems;
};

export const scenarioProblems = ({ areas, scenarios }, known) => {
  const names = { ...known, areas: areas.map(area => area.id) };
  const seen = new Map();
  return scenarios.flatMap(scenario => {
    const problems = check(scenario, names);
    [`id ${scenario.id}`, `title ${scenario.title}`, `shape ${scenario.area} ${shapeOf(scenario)}`].forEach(key => {
      if (seen.has(key)) problems.push(`same ${key.split(' ')[0]} as ${seen.get(key)}`);
      seen.set(key, scenario.id);
    });
    return problems.map(problem => `scenario ${scenario.id}: ${problem}`);
  });
};
