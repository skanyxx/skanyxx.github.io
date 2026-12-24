import { html, raw } from './html.mjs';
import { icon } from './icons.mjs';
import { graphOf } from './flow-graph.mjs';
import { isStacked, layOut, linkUp } from './flow-layout.mjs';
import { busyWords, doneWord, waitWord } from './flow-words.mjs';
import { liveSteps, isLive } from '../assets/js/flow-live.js';

const KIND_WORD = { subflow: 'Sub-flow', loop: 'Loop' };

/** What stands on a frame: its kind too, where that fits. */
const frameName = ({ kind, title }, width) => {
  const both = KIND_WORD[kind] ? `${KIND_WORD[kind]} · ${title}` : title;
  return both.length * 6.9 <= width - 20 ? both : title;
};

const placed = (flow, graph) => {
  if (!flow.places) return layOut(graph);
  const fixed = (picture, across) => ({ ...picture, paths: linkUp(graph, picture, across).paths });
  return { wide: fixed(flow.places.wide, true), tall: fixed(flow.places.tall, false) };
};

const cache = new Map();
/** Graph and places of a flow; the same flow is drawn on several pages. */
const drawingOf = flow => {
  if (!cache.has(flow)) {
    const graph = graphOf(flow);
    cache.set(flow, { graph, places: placed(flow, graph) });
  }
  return cache.get(flow);
};

/**
 * The still picture, for pages without a script and for reduced motion: the run waits at its first decision, or is
 * finished when nobody has to decide.
 */
const stillStates = graph => {
  const live = liveSteps(graph);
  const waiting = graph.steps.find(step => step.kind === 'approval' && live.has(step.id));
  const after = new Set(waiting ? [waiting.id] : []);
  graph.steps.forEach(({ id }) => { if (graph.links.some(link => link.to === id && after.has(link.from))) after.add(id); });
  const stateOf = id => {
    if (!live.has(id)) return after.has(id) && !graph.links.some(link => link.to === id && link.when === 'never') ? 'pending' : 'not-taken';
    if (id === waiting?.id) return 'waiting';
    return after.has(id) ? 'pending' : 'succeeded';
  };
  const states = new Map(graph.steps.map(({ id }) => [id, stateOf(id)]));
  const linkState = link => {
    if (!live.has(link.from) || !isLive(link)) return states.get(link.from) === 'pending' || link.when === 'reject' ? 'idle' : 'dim';
    return after.has(link.from) ? 'idle' : 'done';
  };
  const tops = graph.tops.slice(1).filter(top => graph.steps.some(step => step.top === top && live.has(step.id)));
  const finished = tops.filter(top => graph.steps.every(step => step.top !== top || states.get(step.id) === 'succeeded'));
  return { states, linkState, waiting, total: tops.length, finished: finished.length };
};

const WORDS = { pending: 'Pending', 'not-taken': 'Not taken' };

const place = (wide, tall) => [['w', wide], ['t', tall]]
  .map(([key, [x, y, w, h]]) => `--${key}x:${x};--${key}y:${y};--${key}w:${w};--${key}h:${h}`).join(';');

const linkLines = (graph, picture, linkState, name) => html`<svg class="links links-${name}" viewBox="0 0 ${picture.size.join(' ')}" aria-hidden="true">
${graph.links.map(link => html`<path data-link="${link.id}" data-state="${linkState(link)}" d="${picture.paths[link.id]}"/>
`)}${graph.loops.map(({ back }) => html`<path class="back" data-link="${back}" data-state="idle" d="${picture.paths[back]}"/>
`)}${graph.dots.map(({ id }) => html`<circle class="join" cx="${picture.spots[id][0]}" cy="${picture.spots[id][1]}" r="4"/>
`)}</svg>`;

const card = (step, places, still, fixed) => {
  const stack = box => !fixed && isStacked(step.kind, box[2]);
  const [wide, tall] = [places.wide.boxes[step.id], places.tall.boxes[step.id]];
  const state = still.states.get(step.id);
  const word = step.kind !== 'start' && (WORDS[state] ?? (state === 'waiting' ? waitWord(step) : doneWord(step)));
  return html`<li class="node kind-${step.kind}${stack(wide) ? ' w-stacked' : ''}${stack(tall) ? ' t-stacked' : ''}" data-node="${step.id}" data-state="${state}" style="${place(wide, tall)}">
<span class="node-icon">${icon(step.kind)}</span>
<span class="node-body"><strong>${step.title}</strong>${step.sub && html`<span class="node-sub">${step.sub}</span>`}${word && html`<span class="node-word" data-word>${word}</span>`}</span>
${step.kind === 'approval' && html`<span class="node-decide" hidden><button type="button" data-decide="approve">Approve</button><button type="button" data-decide="reject">Reject</button></span>`}
</li>`;
};

/** What the player needs to know, next to the picture it plays in. */
const script = graph => {
  const steps = graph.steps.map(step => (step.kind === 'dot' ? { id: step.id, kind: 'dot' }
    : { id: step.id, kind: step.kind, top: step.top, ...(step.kind === 'approval' ? { waits: waitWord(step) } : step.kind !== 'start' && { busy: busyWords(step), done: doneWord(step) }) }));
  const links = graph.links.map(({ id, from, to, when }) => ({ id, from, to, when }));
  return html`<script type="application/json" data-run>${raw(JSON.stringify({ steps, links, loops: graph.loops }).replace(/</g, '\\u003c'))}</script>`;
};

/**
 * A flow that flow.js plays. `name` is what the strip calls it; `tools` are the buttons in the strip; `after` stands
 * below the picture.
 */
export const flowPlayer = (flow, { label, tools, after }) => {
  const { graph, places } = drawingOf(flow);
  const still = stillStates(graph);
  const labels = graph.links.filter(link => link.label).map(link => {
    const [[wx, wy], [tx, ty]] = [places.wide.labels[link.id], places.tall.labels[link.id]];
    return html`<span class="link-label" data-label="${link.id}" data-state="${still.linkState(link)}" style="--wx:${wx};--wy:${wy};--tx:${tx};--ty:${ty}" aria-hidden="true">${link.label}</span>`;
  });
  const status = still.waiting ? ['waiting', 'Waiting for a person'] : ['succeeded', 'Succeeded'];
  const [[sw, sh], [st, sv]] = [places.wide.size, places.tall.size];
  return html`<section class="flow" id="flow" data-quiet aria-label="${label}">
<div class="flow-strip">
  <p><strong>${flow.title}</strong> <span>example run</span></p>
  <p>Steps finished <b data-finished>${still.finished} of ${still.total}</b></p>
  <p>Waiting decisions <b data-waiting>${still.waiting ? 1 : 0}</b></p>
  <p class="flow-status" data-status data-state="${status[0]}">${status[1]}</p>
  <div class="flow-tools">${tools}</div>
</div>
<div class="flow-view">
  <canvas aria-hidden="true"></canvas>
  <div class="stage" style="--sw:${sw};--sh:${sh};--st:${st};--sv:${sv}">
    ${linkLines(graph, places.wide, still.linkState, 'wide')}${linkLines(graph, places.tall, still.linkState, 'tall')}
    ${graph.frames.map(frame => html`<div class="zone zone-${frame.kind}" style="${place(places.wide.boxes[frame.id], places.tall.boxes[frame.id])}" aria-hidden="true"><span>${frameName(frame, Math.min(places.wide.boxes[frame.id][2], places.tall.boxes[frame.id][2]))}</span></div>`)}
    ${labels}
    <ol>${graph.steps.filter(step => step.kind !== 'dot').map(step => card(step, places, still, Boolean(flow.places)))}</ol>
  </div>
</div>
${after}
${script(graph)}
</section>`;
};

/** The shape of a flow as a small still drawing, without words. */
export const flowShape = flow => {
  const { graph, places: { wide } } = drawingOf(flow);
  const live = liveSteps(graph);
  const boxes = Object.entries(wide.boxes).map(([id, box]) => ({ id, box, step: graph.steps.find(step => step.id === id) }));
  const xs = boxes.flatMap(({ box: [x, , w] }) => [x, x + w]);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [, high] = wide.size;
  const line = links => links.map(link => wide.paths[link.id]).join('');
  const [on, off] = [true, false].map(want => graph.links.filter(link => (live.has(link.from) && isLive(link)) === want));
  const shape = ({ box: [x, y, w, h], step, id }) => {
    const kind = step ? (step.kind === 'approval' ? 'ask' : live.has(id) || !graph.links.some(link => link.to === id && link.when === 'never') ? 'on' : 'off') : 'zone';
    const corner = step && ['start', 'output'].includes(step.kind) ? Math.min(h / 2, 40) : 14;
    return html`<rect class="${kind}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${corner}"/>`;
  };
  return html`<svg class="shape" viewBox="${left - 6} -6 ${right - left + 12} ${high + 12}" aria-hidden="true">${boxes.filter(({ step }) => !step).map(shape)}<path class="off" d="${line(off)}"/><path d="${line(on)}${graph.loops.map(({ back }) => wide.paths[back]).join('')}"/>${boxes.filter(({ step }) => step).map(shape)}</svg>`;
};
