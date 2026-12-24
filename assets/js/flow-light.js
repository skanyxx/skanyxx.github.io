// The light of a flow: a soft glow at the step that works, and lights that travel along the links. It keeps its own
// clock, so that a flow off the screen, or a paused one, stands still.
const LIME = [205, 250, 76];
const AMBER = [255, 184, 77];
const DOT_GAP = 24;
const LIGHT_REACH = 130;
const LIGHT_SPEED = 0.34; // CSS pixels per millisecond
const TRAIL = 110;
const MAX_FRAME = 50;

const colour = (rgb, alpha) => `rgb(${rgb.join(' ')} / ${alpha})`;

const curvePoint = ([x0, y0, x1, y1, x2, y2, x3, y3], t) => {
  const u = 1 - t;
  const [a, b, c, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [a * x0 + b * x1 + c * x2 + e * x3, a * y0 + b * y1 + c * y2 + e * y3];
};

/** Even steps along a link, straight from its curves (asking the browser for each point is slow). */
const tracePath = (d, scale, left, top) => {
  const [start, ...curves] = d.slice(1).split('C').map(part => part.trim().split(/[ ,]+/).map(Number));
  let from = start;
  const fine = [start, ...curves.flatMap(curve => {
    const all = [...from, ...curve];
    from = curve.slice(4);
    return Array.from({ length: 64 }, (_, i) => curvePoint(all, (i + 1) / 64));
  })].map(([x, y]) => [x * scale + left, y * scale + top]);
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

const pointAt = (path, distance) => path.points[Math.min(path.points.length - 1, Math.max(0, Math.round(distance / path.step)))];

/** `still()` says whether nothing may move. */
export const lightOf = (flow, still) => {
  const view = flow.querySelector('.flow-view');
  const stage = flow.querySelector('.stage');
  const canvas = view.querySelector('canvas');
  const ink = canvas.getContext('2d');
  let frame = 0;
  let last = 0;
  let clock = 0;
  let timers = [];
  let lights = [];
  let paths = {};
  let dots = null;
  let size = { width: 0, height: 0 };
  let measured = '';
  let aimed = null;
  let glow = null;

  const wait = ms => (still() ? Promise.resolve() : new Promise(resolve => { timers.push({ at: clock + ms, resolve }); }));

  /** A light on its way along a link. A `visitor` only shows the way while the run waits. */
  const send = (id, visitor = false) => (still() ? Promise.resolve()
    : new Promise(resolve => { lights.push({ id, at: 0, visitor, resolve }); }));

  const clear = () => { lights = []; timers = []; };
  const dropVisitors = () => { lights = lights.filter(light => !light.visitor); };

  /** Points the soft light at a step; it warms while a person is awaited. */
  const aim = (node, warm) => {
    aimed = [node, warm];
    const box = node.getBoundingClientRect();
    const frameBox = view.getBoundingClientRect();
    const [tx, ty] = [box.x - frameBox.x + box.width / 2, box.y - frameBox.y + box.height / 2];
    glow = glow && !still() ? { ...glow, tx, ty, target: warm } : { x: tx, y: ty, tx, ty, warm, target: warm };
  };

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
    paths = Object.fromEntries([...svg.querySelectorAll('[data-link]')]
      .map(el => [el.dataset.link, tracePath(el.getAttribute('d'), scale, stageBox.x - box.x, stageBox.y - box.y)]));

    dots = document.createElement('canvas');
    dots.width = canvas.width;
    dots.height = canvas.height;
    const sheet = dots.getContext('2d');
    sheet.setTransform(ratio, 0, 0, ratio, 0, 0);
    sheet.fillStyle = 'rgb(233 244 215 / 0.2)';
    for (let x = DOT_GAP / 2; x < size.width; x += DOT_GAP)
      for (let y = DOT_GAP / 2; y < size.height; y += DOT_GAP) sheet.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);

    if (aimed) aim(...aimed);
  };

  const drawGlow = () => {
    if (!glow) return;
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
    if (glow) glow = {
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

  const run = visible => {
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

  const stop = () => {
    cancelAnimationFrame(frame);
    clear();
  };

  return { view, wait, send, aim, clear, dropVisitors, measure, draw, run, settle, stop };
};
