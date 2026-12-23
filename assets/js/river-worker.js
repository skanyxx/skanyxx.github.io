// The live sky, drawn in a worker so that the page never waits for it. The page sends its layout, its scroll position
// and where its words are. Everything shown follows from the scroll position; time only adds a slow drift.
import { ICONS } from './river-icons.js';
import { buildPrograms, makePoints, makeTexture, wait } from './river-gl.js';
import { SAMPLES, buildCourse } from './river-path.js';
import { STAR, randomFrom, scatter } from './river-shapes.js';
import { COPY, FULLSCREEN, STAR_LIGHT, icon, mark, nebula, stars as starry } from './river-shaders.js';

const MARK = { d: 'M23 7H13.5a4.5 4.5 0 0 0 0 9h5a4.5 4.5 0 0 1 0 9H9', stroke: 2.6, nodes: [[25, 7, 3.5], [7, 25, 3.5]], box: 32 };
const STREAM = 0;
const SINGLE = 1;
const HAZE = 2;
const LIFE = 1.95; // screens of scroll from an icon's first light until it is lost in the river
const AHEAD = 1.2; // an icon's stars are made this many screens before it appears
const CARRY = 0.42; // an icon is carried down by this part of what the visitor scrolls
const SHADES = 6;
const DRIFT = 9; // page pixels per second
const DRIFT_BY_SCROLL = 0.16;

// `soft` is the resolution of the soft light, `rest` the pause between two frames while nobody scrolls.
const LARGE = { stars: 130000, shape: 5200, haze: 80, stream: 500, mark: 9000, ratio: 2, soft: 0.5, rest: 0, light: false };
const SMALL = { stars: 22000, shape: 1500, haze: 36, stream: 140, mark: 2800, ratio: 1.5, soft: 0.34, rest: 30, light: true };

// When frames stay slow, the sky gets simpler step by step, and in the end still.
const STEPS = [{ stars: 1, ratio: 1 }, { stars: 0.6, ratio: 0.8 }, { stars: 0.35, ratio: 0.66 }];
const FRAMES_WATCHED = 40;
const SLOW = 27; // milliseconds between frames
const TOO_SLOW = 48;

const makeStars = count => {
  const random = randomFrom(7);
  const open = Math.round(count * 0.05);
  const data = new Float32Array((count + open) * STAR);
  for (let i = 0; i < count + open; i++) {
    const at = i * STAR;
    const inRiver = i % 21 !== 0; // stars of the open sky are spread evenly, so a part of the list is still a whole sky
    data[at] = random();
    data[at + 1] = inRiver ? Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(6.2832 * random()) * (random() < 0.62 ? 0.36 : 0.82) : random();
    data[at + 2] = Math.max(inRiver ? 0.0012 : 0.004, random());
    data[at + 3] = random();
    data[at + 4] = inRiver ? random() ** 1.6 : random();
    data[at + 5] = random();
    data[at + 6] = random();
    data[at + 7] = inRiver ? 1 : 0;
  }
  return data;
};

const makeIcon = (shape, { shape: single, haze, stream }, random) => {
  const body = scatter(shape, [{ count: haze, kind: HAZE }, { count: single, kind: SINGLE }], random);
  const data = new Float32Array(stream * STAR + body.length);
  for (let i = 0; i < stream * STAR; i++) data[i] = i % STAR < 3 || i % STAR === 7 ? STREAM : random();
  data.set(body, stream * STAR);
  return data;
};

/** A point on the S, from the end at the river (0) to the far end (1): two bends between three straight parts. */
const onMark = share => {
  const bend = Math.PI * 4.5;
  const parts = [
    [9.5, at => [23 - 9.5 * at, 7]],
    [bend, at => [13.5 - 4.5 * Math.sin(Math.PI * at), 11.5 - 4.5 * Math.cos(Math.PI * at)]],
    [5, at => [13.5 + 5 * at, 16]],
    [bend, at => [18.5 + 4.5 * Math.sin(Math.PI * at), 20.5 - 4.5 * Math.cos(Math.PI * at)]],
    [9.5, at => [18.5 - 9.5 * at, 25]]
  ];
  let left = share * parts.reduce((sum, [length]) => sum + length, 0);
  let part = 0;
  while (part < parts.length - 1 && left > parts[part][0]) left -= parts[part++][0];
  const [length, point] = parts[part];
  return point(Math.min(1, left / length));
};

/** Each star of the mark knows its place along the S, so that light can run through it. */
const makeMark = ({ mark: single, haze }, random) => {
  const steps = 40;
  const middle = new Float32Array((steps + 1) * 2);
  for (let i = 0; i <= steps; i++) {
    const [x, y] = onMark(i / steps);
    middle.set([x / MARK.box - 0.5, y / MARK.box - 0.5], i * 2);
  }
  const along = (x, y) => {
    let nearest = Infinity;
    let place = 0;
    for (let i = 0; i <= steps; i++) {
      const away = (middle[i * 2] - x) ** 2 + (middle[i * 2 + 1] - y) ** 2;
      if (away < nearest) { nearest = away; place = i; }
    }
    return place / steps;
  };
  return scatter(MARK, [{ count: haze, kind: HAZE }, { count: single, kind: SINGLE }], random, along);
};

const ease = (low, high, value) => {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
};

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

const start = async (canvas, first) => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no WebGL 2');
  const plan = first.layout.narrow ? SMALL : LARGE;

  const attributes = ['aPlace', 'aKind'];
  const shapeAttributes = ['aShape', 'aLuck'];
  const programs = await buildPrograms(gl, {
    nebula: { vertex: FULLSCREEN, fragment: nebula(plan.light) },
    copy: { vertex: FULLSCREEN, fragment: COPY },
    stars: { vertex: starry(plan.light), fragment: STAR_LIGHT, attributes },
    icon: { vertex: icon(plan.light), fragment: STAR_LIGHT, attributes: shapeAttributes },
    mark: { vertex: mark(plan.light), fragment: STAR_LIGHT, attributes: shapeAttributes }
  });

  const courseTable = makeTexture(gl, 0, gl.NEAREST, gl.CLAMP_TO_EDGE);
  makeTexture(gl, 1, gl.LINEAR, gl.REPEAT);
  const noise = new Uint8Array(65536);
  const chance = randomFrom(3);
  for (let i = 0; i < noise.length; i++) noise[i] = chance() * 256;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise);
  const image = makeTexture(gl, 2, gl.LINEAR, gl.CLAMP_TO_EDGE);
  const target = gl.createFramebuffer();
  const plain = gl.createVertexArray();
  const sky = makePoints(gl, makeStars(plan.stars));

  const shades = new Float32Array(SHADES * 4);
  let layout = null;
  let course = null;
  let page = first; // the last word from the page: scroll, words, paused, reduced, hidden
  let step = 0;
  let clock = 0;
  let last = 0;
  let drawnAt = null;
  let drawnTime = 0;
  let over = false;

  const still = () => page.paused || page.reduced;

  /* Shapes are made one at a time, shortly before they are needed */

  const shapes = new Map();
  const random = randomFrom(11);
  const need = (name, make) => {
    if (shapes.has(name)) return;
    shapes.set(name, makePoints(gl, make()));
    drawnAt = null;
  };

  /** Screens scrolled since the icon appeared; it appears a little above the lower edge of the screen. */
  const progressOf = ({ hold }, scroll) => (scroll + 0.86 * layout.view - hold[1]) / layout.view;
  const shownProgress = (arrival, scroll) => {
    const progress = progressOf(arrival, scroll);
    return page.reduced ? Math.min(progress, 0.36) : progress;
  };

  const prepare = scroll => {
    const next = layout.arrivals.find(arrival => {
      const progress = progressOf(arrival, scroll);
      return progress > -AHEAD && progress < LIFE && !shapes.has(arrival.name);
    });
    if (next) need(next.name, () => makeIcon(ICONS[next.name], plan, random));
    else if (layout.markAt.y - scroll < 2.4 * layout.view) need('mark', () => makeMark(plan, random));
  };

  /* Size and place */

  const resize = () => {
    const { width, view } = layout;
    const ratio = Math.min(page.ratio, plan.ratio) * STEPS[step].ratio;
    const soft = [Math.round(width * plan.soft), Math.round(view * plan.soft)];
    layout = { ...layout, ratio, soft };
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(view * ratio);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, image);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ...soft, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
    drawnAt = null;
  };

  const settle = next => {
    layout = next;
    const { width, view, reaches, mouth, arrivals } = next;
    const joins = arrivals.map(({ name, hold }) => ({ y: hold[1] + CARRY * view * 0.8, tint: ICONS[name].tint }));
    course = buildCourse({ width, view, reaches, mouth, joins });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, courseTable);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, SAMPLES, 2, 0, gl.RGBA, gl.FLOAT, course.table);
    resize();
  };

  /* Drawing */

  /** Icons that ride in the river: dust gathers round them, so their shape stays readable. */
  const readShades = scroll => {
    shades.fill(0);
    let at = 0;
    for (const arrival of layout.arrivals) {
      const progress = shownProgress(arrival, scroll);
      if (progress < 0.05 || progress > 1.5 || at === shades.length) continue;
      const y = arrival.hold[1] + CARRY * layout.view * progress;
      const river = course.at(y);
      const crowded = Math.abs(river - arrival.hold[0]) < arrival.size * 0.9;
      const strength = 0.74 * (crowded ? ease(0.05, 0.3, progress) : ease(0.45, 0.8, progress)) * (1 - ease(1.05, 1.5, progress));
      shades.set([arrival.hold[0] + (river - arrival.hold[0]) * ease(0.3, 0.85, progress), y - scroll, arrival.size * 0.72, strength], at);
      at += 4;
    }
  };

  const use = ({ id, uniforms }, scroll) => {
    const { width, view, ratio } = layout;
    gl.useProgram(id);
    gl.uniform1i(uniforms.uCourse, 0);
    gl.uniform1i(uniforms.uNoise, 1);
    if (uniforms.uImage) gl.uniform1i(uniforms.uImage, 2);
    gl.uniform2f(uniforms.uView, width, view);
    gl.uniform2f(uniforms.uCourseEnds, course.start, course.end);
    gl.uniform1f(uniforms.uScroll, scroll);
    gl.uniform1f(uniforms.uDrift, clock * DRIFT + scroll * DRIFT_BY_SCROLL);
    gl.uniform1f(uniforms.uTime, clock);
    gl.uniform1f(uniforms.uRatio, ratio);
    gl.uniform4fv(uniforms.uQuiet, page.words);
    gl.uniform4fv(uniforms.uShade, shades);
    return uniforms;
  };

  const drawPoints = ({ array, count }, share = 1) => {
    gl.bindVertexArray(array);
    gl.drawArrays(gl.POINTS, 0, Math.round(count * share));
  };

  const drawIcons = scroll => {
    let uniforms = null;
    for (const arrival of layout.arrivals) {
      const progress = shownProgress(arrival, scroll);
      const shape = shapes.get(arrival.name);
      if (progress <= 0 || progress > LIFE || !shape) continue;
      uniforms ??= use(programs.icon, scroll);
      gl.uniform2f(uniforms.uHold, ...arrival.hold);
      gl.uniform1f(uniforms.uEdge, arrival.edge);
      gl.uniform1f(uniforms.uCarry, CARRY * layout.view);
      gl.uniform3f(uniforms.uTint, ...rgb(ICONS[arrival.name].tint));
      gl.uniform1f(uniforms.uProgress, progress);
      gl.uniform1f(uniforms.uSize, arrival.size);
      drawPoints(shape);
    }
  };

  const drawMark = scroll => {
    const { view, markAt, markSize, homeScroll } = layout;
    const progress = Math.min(1, 1 - (homeScroll - scroll) / (0.8 * view));
    const shape = shapes.get('mark');
    if (progress <= 0 || !shape) return;
    const uniforms = use(programs.mark, scroll);
    gl.uniform2f(uniforms.uMark, markAt.x, markAt.y);
    gl.uniform1f(uniforms.uSize, markSize);
    gl.uniform1f(uniforms.uProgress, progress);
    drawPoints(shape);
  };

  const draw = scroll => {
    const { soft } = layout;
    readShades(scroll);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(plain);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, ...soft);
    gl.uniform2f(use(programs.nebula, scroll).uTarget, ...soft);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(programs.copy.id);
    gl.uniform1i(programs.copy.uniforms.uImage, 2);
    gl.uniform2f(programs.copy.uniforms.uTarget, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    use(programs.stars, scroll);
    drawPoints(sky, STEPS[step].stars);
    drawIcons(scroll);
    drawMark(scroll);
    drawnAt = scroll;
  };

  /* Quality follows the speed of the device */

  let watched = [];
  const watch = elapsed => {
    if (still() || elapsed > 400) return; // a hidden tab or a pause, not a slow frame
    watched.push(elapsed);
    if (watched.length < FRAMES_WATCHED) return;
    const typical = watched.sort((a, b) => a - b)[FRAMES_WATCHED >> 1];
    watched = [];
    if (typical < SLOW) return;
    if (step < STEPS.length - 1) {
      step += 1;
      resize();
    } else if (typical > TOO_SLOW) {
      over = true;
      postMessage({ still: 'this device draws it too slowly' });
    }
  };

  const tick = now => {
    if (over || page.hidden) { last = 0; return; }
    requestAnimationFrame(tick);
    const elapsed = last ? now - last : 0;
    last = now;
    watch(elapsed);
    const { scroll } = page;
    prepare(scroll);
    if (!still()) clock += Math.min(elapsed, 50) / 1000;
    if (drawnAt === scroll && (still() || now - drawnTime < plan.rest)) return;
    drawnTime = now;
    draw(scroll);
  };

  canvas.addEventListener('webglcontextlost', () => {
    over = true;
    postMessage({ still: 'the graphics context was lost' });
  });

  settle(first.layout);
  prepare(first.scroll);
  draw(first.scroll);
  postMessage({ ready: true });
  requestAnimationFrame(tick);

  return news => {
    const wasHidden = page.hidden;
    if ('reduced' in news || 'paused' in news) drawnAt = null;
    page = { ...page, ...news };
    if (news.layout) settle(news.layout);
    if (wasHidden && !page.hidden) requestAnimationFrame(tick);
  };
};

let tell = null;
const early = []; // news that arrives while the sky is being made

onmessage = async ({ data }) => {
  if (tell) { tell(data); return; }
  if (!data.canvas) { early.push(data); return; }
  try {
    const { canvas, ...first } = data;
    tell = await start(canvas, first);
    early.forEach(news => tell(news));
  } catch (error) {
    postMessage({ still: error.message });
  }
};
