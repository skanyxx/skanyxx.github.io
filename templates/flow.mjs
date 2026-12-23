import { html } from './html.mjs';
import { icon } from './icons.mjs';

/**
 * The hero's example run. Each node has a place in two layouts: `wide` reads left to right like the product's canvas,
 * `tall` reads top to bottom on narrow screens. Places are [x, y, width, height] in stage units; CSS scales a unit.
 * The states here are the still picture (no JavaScript, reduced motion): the run waits for a person.
 */
const STAGE = { wide: [1360, 420], tall: [360, 852] };

const NODES = [
  { id: 'start', kind: 'start', title: 'Start', state: 'succeeded', wide: [0, 188, 92, 44], tall: [134, 0, 92, 40] },
  { id: 'memory', kind: 'memory', title: 'Find the release rules', sub: 'Search memory', state: 'succeeded', word: 'Found 3 cards', wide: [132, 167, 176, 86], tall: [86, 74, 188, 80] },
  { id: 'review', kind: 'agent', title: 'Review the changes', sub: 'release-reviewer', state: 'succeeded', word: 'Succeeded', wide: [348, 167, 176, 86], tall: [86, 188, 188, 80] },
  { id: 'branch', kind: 'branch', title: 'How risky is it?', sub: '2 cases', state: 'succeeded', word: 'Took RISKY', wide: [564, 167, 154, 86], tall: [86, 302, 188, 80] },
  { id: 'approval', kind: 'approval', title: 'Release sign-off', sub: 'A supervisor decides', state: 'waiting', word: 'Waiting', wide: [806, 26, 194, 132], tall: [0, 434, 208, 132] },
  { id: 'note', kind: 'agent', title: 'Log a small change', sub: 'log-keeper', state: 'not-taken', word: 'Not taken', wide: [806, 282, 194, 86], tall: [222, 434, 138, 96] },
  { id: 'notes', kind: 'agent', title: 'Write the notes', sub: 'release-writer', state: 'pending', word: 'Pending', wide: [1062, 122, 168, 80], tall: [12, 652, 162, 80] },
  { id: 'rollback', kind: 'agent', title: 'Check rollback', sub: 'platform-helper', state: 'pending', word: 'Pending', wide: [1062, 218, 168, 80], tall: [186, 652, 162, 80] },
  { id: 'report', kind: 'output', title: 'Report', sub: 'PDF', state: 'pending', word: 'Pending', wide: [1262, 174, 98, 72], tall: [116, 782, 128, 64] }
];

const ZONE = { label: 'Sub-flow · Rollout', wide: [1048, 90, 196, 222], tall: [0, 620, 360, 126] };
const JOIN = { wide: [1026, 210], tall: [180, 594] };

const LINKS = [
  { id: 'start-memory', state: 'done' },
  { id: 'memory-review', state: 'done' },
  { id: 'review-branch', state: 'done' },
  { id: 'branch-approval', state: 'done', label: 'RISKY' },
  { id: 'branch-note', state: 'dim', label: 'Otherwise' },
  { id: 'approval-join', state: 'idle' },
  { id: 'note-join', state: 'dim' },
  { id: 'join-notes', state: 'idle' },
  { id: 'join-rollback', state: 'idle' },
  { id: 'notes-report', state: 'idle' },
  { id: 'rollback-report', state: 'idle' }
];

const byId = Object.fromEntries(NODES.map(n => [n.id, n]));

const port = (id, layout, side) => {
  if (id === 'join') return JOIN[layout];
  const [x, y, w, h] = byId[id][layout];
  if (layout === 'wide') return [side === 'out' ? x + w : x, y + h / 2];
  return [x + w / 2, side === 'out' ? y + h : y];
};

const curve = (link, layout) => {
  const [from, to] = link.id.split('-');
  const [x1, y1] = port(from, layout, 'out');
  const [x2, y2] = port(to, layout, 'in');
  if (layout === 'wide') {
    const mid = (x1 + x2) / 2;
    return `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`;
  }
  const mid = (y1 + y2) / 2;
  return `M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}`;
};

const place = item => Object.entries({ w: item.wide, t: item.tall })
  .map(([key, [x, y, w, h]]) => `--${key}x:${x};--${key}y:${y};--${key}w:${w};--${key}h:${h}`).join(';');

const links = layout => {
  const [w, h] = STAGE[layout];
  return html`<svg class="links links-${layout}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
${LINKS.map(link => html`<path data-link="${link.id}" data-state="${link.state}" d="${curve(link, layout)}"/>
`)}<circle class="join" cx="${JOIN[layout][0]}" cy="${JOIN[layout][1]}" r="4"/>
</svg>`;
};

const LABEL_AT = {
  'branch-approval': { wide: [762, 151], tall: [120, 408] },
  'branch-note': { wide: [762, 267], tall: [272, 408] }
};

const labels = LINKS.filter(link => link.label).map(link => {
  const at = LABEL_AT[link.id];
  return html`<span class="link-label" data-label="${link.id}" data-state="${link.state}" style="--wx:${at.wide[0]};--wy:${at.wide[1]};--tx:${at.tall[0]};--ty:${at.tall[1]}" aria-hidden="true">${link.label}</span>`;
});

const node = n => html`<li class="node kind-${n.kind}" data-node="${n.id}" data-state="${n.state}" style="${place(n)}">
<span class="node-icon">${icon(n.kind)}</span>
<span class="node-body"><strong>${n.title}</strong>${n.sub && html`<span class="node-sub">${n.sub}</span>`}${n.word && html`<span class="node-word" data-word>${n.word}</span>`}</span>
${n.kind === 'approval' && html`<span class="node-decide" hidden><button type="button" data-decide="approve">Approve</button><button type="button" data-decide="reject">Reject</button></span>`}
</li>`;

export const heroFlow = html`<section class="flow" id="flow" data-quiet aria-label="Example of a flow run">
<div class="flow-strip">
  <p><strong>Release check</strong> <span>example run</span></p>
  <p>Steps finished <b data-finished>3 of 6</b></p>
  <p>Waiting decisions <b data-waiting>1</b></p>
  <p class="flow-status" data-status data-state="waiting">Waiting for a person</p>
  <div class="flow-tools"><button type="button" data-again hidden>Run it again</button></div>
</div>
<div class="flow-view">
  <canvas aria-hidden="true"></canvas>
  <div class="stage">
    ${links('wide')}${links('tall')}
    <div class="zone" style="${place(ZONE)}" aria-hidden="true"><span>${ZONE.label}</span></div>
    ${labels}
    <ol>${NODES.map(node)}</ol>
  </div>
</div>
</section>`;
