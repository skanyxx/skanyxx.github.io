// Plays a flow. The page already shows it as a still picture; this runs it step by step, stops where a person decides,
// and follows the answer. The page says in [data-run] which steps and links there are (templates/flow.mjs).
import { liveSteps, isLive } from './flow-live.js';
import { lightOf } from './flow-light.js';

const START_SHARE = 0.25; // of the picture in view before the run starts
const PEEK = 120; // pixels in view that are enough where the flow is what the page is about
const PACE = { search: 900, branch: 500, output: 600 };
const TOOL = 1100;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const play = flow => {
  const { steps, links, loops } = JSON.parse(flow.querySelector('[data-run]').textContent);
  const stepOf = Object.fromEntries(steps.map(step => [step.id, step]));
  const nodes = Object.fromEntries([...flow.querySelectorAll('[data-node]')].map(el => [el.dataset.node, el]));
  const [first] = steps;
  const status = flow.querySelector('[data-status]');
  const again = flow.querySelector('[data-again]');
  const hold = flow.querySelector('[data-hold]');
  const ends = [...flow.querySelectorAll('[data-end]')];
  const tops = [...new Set(steps.filter(step => step.top && step !== first).map(step => step.top))];

  let paused = false;
  let visible = false;
  let started = false;
  let turn = 0; // counts the runs: what belongs to an earlier one has no say any more
  let choices = {};
  let inbox = new Map();
  let rounds = new Map();
  let waiting = new Map(); // approval -> what to do with the answer
  const still = () => paused || reduced.matches;
  const light = lightOf(flow, still);

  /* What the picture shows */

  const setNode = (id, state, word) => {
    if (stepOf[id].kind === 'dot') return;
    nodes[id].dataset.state = state;
    const line = nodes[id].querySelector('[data-word]');
    if (line) line.textContent = word;
    if (state === 'running' || state === 'waiting') light.aim(nodes[id], state === 'waiting' ? 1 : 0);
  };

  const setLink = (id, state) => {
    flow.querySelectorAll(`[data-link="${CSS.escape(id)}"], [data-label="${CSS.escape(id)}"]`).forEach(el => { el.dataset.state = state; });
  };

  const count = () => {
    const live = liveSteps({ steps, links }, choices);
    const part = top => steps.filter(step => step.top === top);
    const taken = tops.filter(top => part(top).some(step => live.has(step.id)));
    const finished = taken.filter(top => part(top).every(step => nodes[step.id].dataset.state === 'succeeded'));
    flow.querySelector('[data-finished]').textContent = `${finished.length} of ${taken.length}`;
    flow.querySelector('[data-waiting]').textContent = waiting.size;
  };

  const say = (text, state) => {
    status.textContent = text;
    status.dataset.state = state;
  };

  const sayRunning = () => {
    if (waiting.size) say('Waiting for you', 'waiting');
    else say(Object.values(choices).at(-1) === 'approve' ? 'Approved, running' : 'Running', 'running');
    count();
  };

  /* The run */

  const out = id => links.filter(link => link.from === id);

  const travel = async id => {
    setLink(id, 'active');
    await light.send(id);
    setLink(id, 'done');
  };

  /** Off the path: the step and all that only it leads to. */
  const skip = async id => {
    setNode(id, 'not-taken', 'Not taken');
    await Promise.all(out(id).map(link => pass(link, false)));
  };

  const pass = async (link, live) => {
    if (live) await travel(link.id);
    else setLink(link.id, 'dim');
    const box = inbox.get(link.to);
    box.left -= 1;
    box.live ||= live;
    if (box.left > 0) return;
    await (box.live ? reach(link.to) : skip(link.to));
  };

  const leave = id => {
    const [on, off] = [true, false].map(want => out(id).filter(link => isLive(link, choices) === want));
    const skipped = off.map(link => pass(link, false));
    return Promise.all([...skipped, ...on.map(link => pass(link, true))]);
  };

  const work = async ({ id, kind, busy, done }) => {
    for (const word of busy) {
      setNode(id, 'running', word);
      sayRunning();
      await light.wait(PACE[kind] ?? (busy.length > 1 ? TOOL : 1500));
    }
    setNode(id, 'succeeded', done);
    sayRunning();
  };

  const ask = async id => {
    setNode(id, 'waiting', steps.find(step => step.id === id).waits);
    nodes[id].querySelector('.node-decide').hidden = false;
    const answer = new Promise(resolve => { waiting.set(id, resolve); });
    sayRunning();
    showTheWay(id);
    const choice = await answer;
    choices = { ...choices, [id]: choice };
    setNode(id, choice === 'approve' ? 'succeeded' : 'failed', choice === 'approve' ? 'Approved by you' : 'Rejected by you');
    sayRunning();
    if (choice === 'reject' && !out(id).some(link => link.when === 'reject')) end(id);
  };

  /** Rejected, and nothing leads on from there. */
  const end = id => {
    turn += 1;
    light.clear();
    waiting.clear();
    flow.querySelectorAll('.node-decide').forEach(el => { el.hidden = true; });
    steps.filter(step => nodes[step.id] && ['pending', 'running', 'waiting'].includes(nodes[step.id].dataset.state)).forEach(step => setNode(step.id, 'not-taken', 'Not run'));
    flow.querySelectorAll('[data-link]:is([data-state="idle"], [data-state="active"])').forEach(el => setLink(el.dataset.link, 'dim'));
    light.aim(nodes[id], 1);
    say('Rejected, the run stopped here', 'failed');
    count();
    finish();
  };

  const reach = async id => {
    const step = stepOf[id];
    const mine = turn;
    if (step.kind === 'approval') await ask(id);
    else if (step.busy) await work(step);
    if (mine !== turn) return;
    const loop = loops.find(({ members }) => members.at(-1) === id);
    if (loop && !rounds.has(loop.id)) {
      rounds.set(loop.id, 2);
      setNode(id, 'succeeded', 'Once more');
      await travel(loop.back);
      loop.members.forEach(member => {
        setNode(member, 'pending', 'Pending');
        inbox.set(member, { left: 1, live: false });
      });
      links.filter(link => loop.members.includes(link.from) && loop.members.includes(link.to)).forEach(link => setLink(link.id, 'idle'));
      setLink(loop.back, 'idle');
      await reach(loop.members[0]);
      return;
    }
    await leave(id);
  };

  /** While the run waits, light keeps arriving at the person and goes no further. */
  const showTheWay = async id => {
    const mine = turn;
    const way = [];
    for (let at = id; ;) {
      const link = links.find(({ to, id: name }) => to === at && flow.querySelector(`[data-link="${CSS.escape(name)}"]`).dataset.state === 'done');
      if (!link) break;
      way.unshift(link.id);
      at = link.from;
    }
    while (waiting.has(id) && mine === turn && !still()) {
      await light.wait(1400);
      for (const link of way) {
        if (!waiting.has(id) || mine !== turn || still()) return;
        await light.send(link, true);
        await light.wait(160);
      }
    }
  };

  const finish = () => {
    again.hidden = false;
    if (still()) light.draw();
  };

  const run = async () => {
    turn += 1;
    const mine = turn;
    light.clear();
    choices = {};
    rounds = new Map();
    waiting = new Map();
    inbox = new Map(steps.map(({ id }) => [id, { left: links.filter(link => link.to === id).length, live: false }]));
    steps.slice(1).forEach(({ id }) => setNode(id, 'pending', 'Pending'));
    flow.querySelectorAll('[data-link]').forEach(el => setLink(el.dataset.link, 'idle'));
    flow.querySelectorAll('.node-decide').forEach(el => { el.hidden = true; });
    ends.forEach(el => { delete el.dataset.chosen; });
    if (!again.hasAttribute('data-always')) again.hidden = true;
    sayRunning();
    if (still()) light.draw();
    await reach(first.id);
    if (mine !== turn) return;
    say(Object.values(choices).includes('reject') ? 'Finished, after a no' : 'Succeeded', 'succeeded');
    count();
    finish();
  };

  /* Wiring */

  const onDecide = event => {
    const button = event.target.closest('[data-decide]');
    if (!button) return;
    const node = button.closest('[data-node]');
    const answer = waiting.get(node.dataset.node);
    if (!answer) return;
    waiting.delete(node.dataset.node);
    node.querySelector('.node-decide').hidden = true;
    status.setAttribute('role', 'status');
    node.tabIndex = -1;
    node.focus({ preventScroll: true });
    light.dropVisitors();
    ends.filter(el => el.dataset.of === node.dataset.node).forEach(el => { el.dataset.chosen = el.dataset.end === button.dataset.decide; });
    answer(button.dataset.decide);
    if (still()) setTimeout(light.draw);
  };

  const onAgain = () => {
    if (!again.hasAttribute('data-always')) nodes[first.id].tabIndex = -1, nodes[first.id].focus({ preventScroll: true });
    started = true;
    run();
  };

  const setPaused = value => {
    paused = value;
    if (paused) light.settle();
    light.run(visible);
    if (!paused) [...waiting.keys()].forEach(showTheWay);
    if (hold) hold.textContent = paused ? 'Play motion' : 'Pause motion';
  };
  const onMotion = event => setPaused(event.detail.paused);
  const onHold = () => setPaused(!paused);
  const onReduced = () => {
    if (hold) hold.hidden = reduced.matches;
    if (reduced.matches) light.settle();
    light.run(visible);
  };

  const size = new ResizeObserver(() => { light.measure(); light.draw(); });
  const seen = new IntersectionObserver(entries => {
    const entry = entries.at(-1); // several changes can arrive at once
    visible = entry.isIntersecting;
    light.run(visible);
    const peeks = again.hasAttribute('data-always') && entry.intersectionRect.height > PEEK;
    if (started || !(peeks || entry.intersectionRatio >= START_SHARE)) return;
    started = true;
    run();
  }, { threshold: [0, 0.05, 0.1, 0.15, 0.2, START_SHARE] });

  /** The canvas and its numbers are made only when the flow comes near the screen. */
  const near = new IntersectionObserver(entries => {
    if (!entries.at(-1).isIntersecting) return;
    near.disconnect();
    light.measure();
    size.observe(light.view);
    flow.classList.add('is-lit');
    seen.observe(light.view);
    if (reduced.matches && !started) {
      started = true;
      run();
    }
  }, { rootMargin: '900px' });

  flow.addEventListener('click', onDecide);
  again.addEventListener('click', onAgain);
  hold?.addEventListener('click', onHold);
  addEventListener('skanyxx:motion', onMotion);
  reduced.addEventListener('change', onReduced);
  if (again.hasAttribute('data-always')) again.hidden = false;
  if (hold) hold.hidden = reduced.matches;
  near.observe(light.view);

  return () => {
    turn += 1;
    light.stop();
    [near, seen, size].forEach(observer => observer.disconnect());
    removeEventListener('skanyxx:motion', onMotion);
    reduced.removeEventListener('change', onReduced);
  };
};

const playing = new Map();

export const startFlow = flow => { playing.set(flow, play(flow)); };

export const stopFlow = flow => {
  playing.get(flow)?.();
  playing.delete(flow);
};

document.querySelectorAll('.flow').forEach(startFlow);
