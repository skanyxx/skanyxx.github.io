// The hero's example run. The page already shows the run as a still picture, waiting for a person;
// this plays it, lets the visitor decide, and draws the light that travels along the links.
(() => {
  const LIME = [205, 250, 76];
  const AMBER = [255, 184, 77];
  const DOT_GAP = 24;
  const LIGHT_REACH = 130;
  const LIGHT_SPEED = 0.34; // CSS pixels per millisecond
  const TRAIL = 110;
  const MAX_FRAME = 50;
  const START_SHARE = 0.25; // of the canvas in view before the run starts

  const flow = document.getElementById('flow');
  const view = flow.querySelector('.flow-view');
  const stage = flow.querySelector('.stage');
  const canvas = view.querySelector('canvas');
  const ink = canvas.getContext('2d');
  const status = flow.querySelector('[data-status]');
  const again = flow.querySelector('[data-again]');
  const decide = flow.querySelector('.node-decide');
  const nodes = Object.fromEntries([...flow.querySelectorAll('[data-node]')].map(el => [el.dataset.node, el]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let paused = false;
  let visible = false;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let timers = [];
  let lights = [];
  let paths = {};
  let dots = null;
  let size = { width: 0, height: 0 };
  let glow = { x: 0, y: 0, tx: 0, ty: 0, warm: 1, target: 1 };

  const still = () => reduced.matches || paused;

  /* The run */

  const wait = ms => (still() ? Promise.resolve() : new Promise(resolve => { timers.push({ at: clock + ms, resolve }); }));

  const setNode = (id, state, word) => {
    nodes[id].dataset.state = state;
    nodes[id].querySelector('[data-word]').textContent = word;
    aim(id, state);
  };

  const setLink = (id, state) => {
    flow.querySelectorAll(`[data-link="${id}"], [data-label="${id}"]`).forEach(el => { el.dataset.state = state; });
  };

  const setRun = (text, state, finished, waiting) => {
    status.textContent = text;
    status.dataset.state = state;
    flow.querySelector('[data-finished]').textContent = `${finished} of 6`;
    flow.querySelector('[data-waiting]').textContent = waiting;
  };

  const travel = async id => {
    setLink(id, 'active');
    if (!still()) await new Promise(resolve => { lights.push({ id, at: 0, resolve }); });
    setLink(id, 'done');
  };

  const work = async (id, ms, word, done = 'Succeeded') => {
    setNode(id, 'running', word);
    await wait(ms);
    setNode(id, 'succeeded', done);
  };

  const reset = () => {
    ['memory', 'review', 'branch', 'approval', 'note', 'notes', 'rollback', 'report'].forEach(id => setNode(id, 'pending', 'Pending'));
    flow.querySelectorAll('[data-link]').forEach(el => setLink(el.dataset.link, 'idle'));
    again.hidden = true;
    decide.hidden = true;
  };

  const openDecision = () => {
    setNode('approval', 'waiting', 'Waiting');
    setRun('Waiting for you', 'waiting', 3, 1);
    decide.hidden = false;
  };

  const runToDecision = async () => {
    reset();
    setRun('Running', 'running', 0, 0);
    await travel('start-memory');
    await work('memory', 900, 'Searching', 'Found 3 cards');
    setRun('Running', 'running', 1, 0);
    await travel('memory-review');
    await work('review', 1500, 'Calling read_file');
    setRun('Running', 'running', 2, 0);
    await travel('review-branch');
    await work('branch', 500, 'Reading', 'Took RISKY');
    setNode('note', 'not-taken', 'Not taken');
    ['branch-note', 'note-join'].forEach(id => setLink(id, 'dim'));
    await travel('branch-approval');
    openDecision();
  };

  const finish = async () => {
    setNode('approval', 'succeeded', 'Approved by you');
    setRun('Approved, running', 'running', 4, 0);
    await travel('approval-join');
    await Promise.all([['notes', 1300, 'Writing'], ['rollback', 1800, 'Checking']].map(async ([id, ms, word]) => {
      await travel(`join-${id}`);
      await work(id, ms, word);
    }));
    setRun('Approved, running', 'running', 5, 0);
    await Promise.all(['notes-report', 'rollback-report'].map(travel));
    await work('report', 600, 'Writing', 'Ready');
    setRun('Succeeded', 'succeeded', 6, 0);
  };

  const stop = () => {
    setNode('approval', 'failed', 'Rejected by you');
    ['notes', 'rollback', 'report'].forEach(id => setNode(id, 'not-taken', 'Not run'));
    ['approval-join', 'join-notes', 'join-rollback', 'notes-report', 'rollback-report'].forEach(id => setLink(id, 'dim'));
    aim('approval', 'failed');
    setRun('Rejected, the run stopped here', 'failed', 3, 0);
  };

  /** While the run waits, light keeps arriving at the person and goes no further. */
  const keepArriving = async () => {
    while (nodes.approval.dataset.state === 'waiting' && !still()) {
      await wait(1400);
      if (nodes.approval.dataset.state !== 'waiting') return;
      for (const id of ['start-memory', 'memory-review', 'review-branch', 'branch-approval']) {
        if (still()) return;
        await new Promise(resolve => { lights.push({ id, at: 0, resolve }); });
        await wait(160);
      }
    }
  };

  /* The light */

  const colour = (rgb, alpha) => `rgb(${rgb.join(' ')} / ${alpha})`;

  /** Points the soft light at a step; it warms while a person is awaited. */
  function aim(id, state) {
    if (state !== 'running' && state !== 'waiting') return;
    const box = nodes[id].getBoundingClientRect();
    const frameBox = view.getBoundingClientRect();
    glow = { ...glow, tx: box.x - frameBox.x + box.width / 2, ty: box.y - frameBox.y + box.height / 2, target: state === 'waiting' ? 1 : 0 };
    if (still()) glow = { ...glow, x: glow.tx, y: glow.ty, warm: glow.target };
  }

  /** Even steps along a link, straight from its one curve (asking the browser for each point is slow). */
  const tracePath = (d, scale, left, top) => {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = d.match(/-?[\d.]+/g).map(Number);
    const on = t => {
      const u = 1 - t;
      const [a, b, c, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      return [(a * x0 + b * x1 + c * x2 + e * x3) * scale + left, (a * y0 + b * y1 + c * y2 + e * y3) * scale + top];
    };
    const fine = Array.from({ length: 65 }, (_, i) => on(i / 64));
    const step = 3 * scale;
    const points = [fine[0]];
    let length = 0;
    for (let i = 1; i < fine.length; i++) {
      const [ax, ay] = fine[i - 1];
      const part = Math.hypot(fine[i][0] - ax, fine[i][1] - ay);
      while (points.length * step <= length + part) {
        const share = (points.length * step - length) / part;
        points.push([ax + (fine[i][0] - ax) * share, ay + (fine[i][1] - ay) * share]);
      }
      length += part;
    }
    return { points, step, length };
  };

  let measured = '';
  const measure = () => {
    const box = view.getBoundingClientRect();
    const stageBox = stage.getBoundingClientRect();
    if (measured === `${box.width} ${box.height}`) return;
    measured = `${box.width} ${box.height}`;
    const ratio = Math.min(devicePixelRatio, box.width < 700 ? 1.5 : 2);
    size = { width: box.width, height: box.height };
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);

    const svg = [...stage.querySelectorAll('.links')].find(el => getComputedStyle(el).display !== 'none');
    const scale = stageBox.width / svg.viewBox.baseVal.width;
    paths = Object.fromEntries([...svg.querySelectorAll('[data-link]')].map(el => {
      return [el.dataset.link, tracePath(el.getAttribute('d'), scale, stageBox.x - box.x, stageBox.y - box.y)];
    }));

    dots = document.createElement('canvas');
    dots.width = canvas.width;
    dots.height = canvas.height;
    const sheet = dots.getContext('2d');
    sheet.setTransform(ratio, 0, 0, ratio, 0, 0);
    sheet.fillStyle = 'rgb(233 244 215 / 0.2)';
    for (let x = DOT_GAP / 2; x < size.width; x += DOT_GAP)
      for (let y = DOT_GAP / 2; y < size.height; y += DOT_GAP) sheet.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);

    aim('approval', nodes.approval.dataset.state);
  };

  const pointAt = (path, distance) => path.points[Math.min(path.points.length - 1, Math.max(0, Math.round(distance / path.step)))];

  const drawGlow = () => {
    const rgb = LIME.map((value, i) => Math.round(value + (AMBER[i] - value) * glow.warm));
    const reach = Math.min(560, Math.max(320, size.width * 0.4));
    const soft = ink.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, reach);
    soft.addColorStop(0, colour(rgb, 0.13));
    soft.addColorStop(0.45, colour(rgb, 0.045));
    soft.addColorStop(1, colour(rgb, 0));
    ink.fillStyle = soft;
    ink.fillRect(0, 0, size.width, size.height);
  };

  /** The dots of the sheet brighten as a light passes over them. */
  const lightDots = ([lx, ly]) => {
    const first = v => Math.ceil((v - LIGHT_REACH) / DOT_GAP) * DOT_GAP + DOT_GAP / 2;
    for (let x = first(lx); x < lx + LIGHT_REACH; x += DOT_GAP)
      for (let y = first(ly); y < ly + LIGHT_REACH; y += DOT_GAP) {
        const near = 1 - Math.hypot(x - lx, y - ly) / LIGHT_REACH;
        if (near <= 0) continue;
        ink.fillStyle = colour(LIME, near * near * 0.9);
        ink.fillRect(x - 1, y - 1, 2, 2);
      }
  };

  const drawLight = light => {
    const path = paths[light.id];
    const head = pointAt(path, light.at);
    lightDots(head);
    ink.lineCap = 'round';
    for (let back = 0; back < Math.min(TRAIL, light.at); back += 6) {
      const strength = (1 - back / TRAIL) ** 2;
      ink.strokeStyle = colour(LIME, strength);
      ink.lineWidth = 1 + 2.2 * strength;
      ink.beginPath();
      ink.moveTo(...pointAt(path, light.at - back));
      ink.lineTo(...pointAt(path, light.at - back - 6));
      ink.stroke();
    }
    const halo = ink.createRadialGradient(...head, 0, ...head, 26);
    halo.addColorStop(0, colour(LIME, 0.75));
    halo.addColorStop(0.2, colour(LIME, 0.28));
    halo.addColorStop(1, colour(LIME, 0));
    ink.fillStyle = halo;
    ink.fillRect(head[0] - 26, head[1] - 26, 52, 52);
    ink.fillStyle = '#fbffe9';
    ink.beginPath();
    ink.arc(...head, 2.4, 0, 2 * Math.PI);
    ink.fill();
  };

  const draw = () => {
    ink.clearRect(0, 0, size.width, size.height);
    drawGlow();
    ink.drawImage(dots, 0, 0, size.width, size.height);
    lights.forEach(drawLight);
  };

  const advance = elapsed => {
    clock += elapsed;
    const ease = 1 - Math.exp(-elapsed / 420);
    glow = {
      ...glow,
      x: glow.x + (glow.tx - glow.x) * ease,
      y: glow.y + (glow.ty - glow.y) * ease,
      warm: glow.warm + (glow.target - glow.warm) * ease
    };
    const moved = lights.map(light => ({ ...light, at: light.at + elapsed * LIGHT_SPEED }));
    const arrived = moved.filter(light => light.at >= paths[light.id].length);
    lights = moved.filter(light => light.at < paths[light.id].length);
    const due = timers.filter(timer => timer.at <= clock);
    timers = timers.filter(timer => timer.at > clock);
    [...arrived, ...due].forEach(item => item.resolve());
  };

  const tick = now => {
    advance(Math.min(now - last, MAX_FRAME));
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  };

  const update = () => {
    cancelAnimationFrame(frame);
    if (still() || !visible) { draw(); return; }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  /** Without motion nothing may stay half way: every light and pause ends at once. */
  const settle = () => {
    const open = [...lights, ...timers];
    lights = [];
    timers = [];
    open.forEach(item => item.resolve());
  };

  /* Wiring */

  const play = async () => {
    await runToDecision();
    keepArriving();
  };

  decide.addEventListener('click', async event => {
    const choice = event.target.closest('[data-decide]')?.dataset.decide;
    if (!choice) return;
    decide.hidden = true;
    status.setAttribute('role', 'status');
    nodes.approval.tabIndex = -1;
    nodes.approval.focus({ preventScroll: true });
    lights = [];
    if (choice === 'approve') await finish();
    else stop();
    again.hidden = false;
    if (still()) draw();
  });

  again.addEventListener('click', async () => {
    nodes.approval.focus({ preventScroll: true });
    await play();
    if (still()) draw();
  });

  addEventListener('skanyxx:motion', event => {
    paused = event.detail.paused;
    if (paused) settle();
    update();
    if (!paused) keepArriving();
  });

  reduced.addEventListener('change', () => {
    if (reduced.matches) settle();
    update();
  });

  /** The canvas and its numbers are made only when the flow comes near the screen. */
  const begin = () => {
    new ResizeObserver(() => { measure(); draw(); }).observe(view);
    measure();
    flow.classList.add('is-lit');
    glow = { ...glow, x: glow.tx, y: glow.ty };

    if (reduced.matches) openDecision();
    let started = reduced.matches;
    new IntersectionObserver(entries => {
      const entry = entries.at(-1); // several changes can arrive at once
      visible = entry.isIntersecting;
      update();
      if (entry.intersectionRatio < START_SHARE || started) return;
      started = true;
      play();
    }, { threshold: [0, START_SHARE] }).observe(view);
  };

  const near = new IntersectionObserver(entries => {
    if (!entries.at(-1).isIntersecting) return;
    near.disconnect();
    begin();
  }, { rootMargin: '900px' });
  near.observe(view);
})();
