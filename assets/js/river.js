// The star river behind the home page. Everything it shows follows from the scroll position; time only adds a slow drift.
import { ICONS } from './river-icons.js';
import { SAMPLES, buildCourse } from './river-path.js';
import { randomFrom, sample } from './river-shapes.js';
import { COPY, FULLSCREEN, ICON, MARK as MARK_STARS, NEBULA, STARS, STAR_LIGHT } from './river-shaders.js';

const MARK = { d: 'M23 7H13.5a4.5 4.5 0 0 0 0 9h5a4.5 4.5 0 0 1 0 9H9', stroke: 2.6, nodes: [[25, 7, 3.5], [7, 25, 3.5]], box: 32 };
const ICON_STREAM = 500;
const HAZE_POINTS = 80;
const ICON_LIFE = 1.95; // screens of scroll from first light to lost in the river
const CARRY = 0.42; // an icon is carried down by this part of what the visitor scrolls
const SHADES = 6;
const PHONE_ICONS = 3; // per section
const QUIET_BOXES = 8;
const DRIFT = 9; // page pixels per second
const DRIFT_BY_SCROLL = 0.16;
const NEBULA_SCALE = 0.5; // the soft light needs fewer pixels than the stars

const canvas = document.querySelector('[data-sky]');
const buttons = [...document.querySelectorAll('[data-motion]')]; // in the header, and in the menu on narrow screens
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });

const compile = (type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
};

const program = (vertex, fragment, attributes = []) => {
  const id = gl.createProgram();
  gl.attachShader(id, compile(gl.VERTEX_SHADER, vertex));
  gl.attachShader(id, compile(gl.FRAGMENT_SHADER, fragment));
  attributes.forEach((name, i) => gl.bindAttribLocation(id, i, name));
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
  const count = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS);
  const uniforms = Object.fromEntries(Array.from({ length: count }, (_, i) => {
    const { name } = gl.getActiveUniform(id, i);
    return [name.replace('[0]', ''), gl.getUniformLocation(id, name)];
  }));
  return { id, uniforms };
};

/** Points with one or two vec4 per star. */
const points = (data, vectors) => {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  Array.from({ length: vectors }, (_, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, vectors * 16, i * 16);
  });
  return { array, count: data.length / (vectors * 4) };
};

const texture = (unit, filter, wrap) => {
  const id = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, id);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return id;
};

const makeStars = count => {
  const random = randomFrom(7);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const river = Array.from({ length: count }, () => {
    const across = bell() * (random() < 0.62 ? 0.36 : 0.82);
    return [random(), across, Math.max(0.0012, random()), random(), random() ** 1.6, random(), random(), 1];
  });
  const open = Array.from({ length: Math.round(count * 0.05) }, () =>
    [random(), random(), Math.max(0.004, random()), random(), random(), random(), random(), 0]);
  return points([...river, ...open].flat(), 2);
};

/** Stars of a shape and the haze behind them. `luck` adds four more numbers per star; the last one is its kind. */
const scatter = (shape, count, random, luck) => [
  ...sample(shape, HAZE_POINTS, random).flatMap(([x, y]) => [x, y, 0, random(), ...luck(x, y), 2]),
  ...sample(shape, count, random).flatMap(([x, y, outline]) => [x, y, outline, random(), ...luck(x, y), 1])
];

const makeIcon = (shape, count, random) => {
  const luck = () => [random(), random(), random()];
  const stream = Array.from({ length: ICON_STREAM }, () => [0, 0, 0, random(), ...luck(), 0]).flat();
  return points([...stream, ...scatter(shape, count, random, luck)], 2);
};

/** Each star of the mark knows its place along the S, so that light can run through it. */
const makeMark = (count, random) => {
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('d', MARK.d);
  const steps = 80;
  const middle = Array.from({ length: steps + 1 }, (_, i) => line.getPointAtLength(line.getTotalLength() * i / steps));
  const along = (x, y) => {
    const away = middle.map(point => Math.hypot(point.x / MARK.box - 0.5 - x, point.y / MARK.box - 0.5 - y));
    return away.indexOf(Math.min(...away)) / steps;
  };
  return points(scatter(MARK, count, random, (x, y) => [along(x, y), random(), random()]), 2);
};

const makeNoise = () => {
  const random = randomFrom(3);
  const id = texture(1, gl.LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from({ length: 65536 }, () => random() * 256));
  return id;
};

const start = async () => {
  await document.fonts.load('700 20px "Schibsted Grotesk"');
  const phone = innerWidth < 900;
  const random = randomFrom(11);
  const attributes = ['aPlace', 'aKind'];
  const nebula = program(FULLSCREEN, NEBULA);
  const copy = program(FULLSCREEN, COPY);
  const starLight = program(STARS, STAR_LIGHT, attributes);
  const iconLight = program(ICON, STAR_LIGHT, ['aShape', 'aLuck']);
  const markLight = program(MARK_STARS, STAR_LIGHT, ['aShape', 'aLuck']);

  const courseTable = texture(0, gl.NEAREST, gl.CLAMP_TO_EDGE);
  makeNoise();
  const image = texture(2, gl.LINEAR, gl.CLAMP_TO_EDGE);
  const target = gl.createFramebuffer();
  const plain = gl.createVertexArray();

  const stars = makeStars(phone ? 34000 : 130000);
  const icons = Object.fromEntries([...document.querySelectorAll('[data-icons]')].flatMap(el => el.dataset.icons.split(' '))
    .map(name => [name, { ...makeIcon(ICONS[name], phone ? 2200 : 5200, random), tint: ICONS[name].tint }]));
  const mark = makeMark(phone ? 4000 : 9000, random);

  const words = [...document.querySelectorAll('[data-quiet]')];
  let quietBoxes = null; // where the words are on the screen now; some columns are sticky
  let layout = null;
  let paused = false;
  let frame = 0;
  let clock = 0;
  let last = 0;
  let drawnAt = null;

  const still = () => paused || reduced.matches;

  /* Where things are on the page */

  const measure = () => {
    const width = document.documentElement.clientWidth;
    const view = innerHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    const box = el => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return { left, right, top: top + scrollY, bottom: bottom + scrollY };
    };
    const narrow = width < 900;
    // On a narrow screen the words take the whole width: the river keeps to the edge beside them and crosses the
    // middle in the open sky below, where the icons are.
    const sections = [...document.querySelectorAll('[data-river]')].map(el => {
      const share = Number(el.dataset.river);
      const side = share > 0.5 ? 1 : -1;
      const whole = box(el);
      const names = el.dataset.icons?.split(' ') ?? [];
      const sky = narrow ? { ...whole, top: box(el.querySelector('.words')).bottom } : whole;
      return { ...whole, sky, side, names, x: narrow ? width * (0.5 + side * 0.4) : width * share };
    });
    const reaches = narrow
      ? sections.flatMap(({ top, x, side, sky, names }) => [{ top, bottom: sky.top, x }, ...(names.length ? [{ ...sky, x: width * (0.5 - side * 0.12) }] : [])])
      : sections;
    const pageEnd = document.documentElement.scrollHeight;
    const header = document.querySelector('.top').offsetHeight;
    const lastScreen = pageEnd - view + header;
    const contact = box(document.getElementById('contact')).top;
    const markSize = Math.min(width * 0.7, 400, Math.max(190, contact - lastScreen - 24));
    const markAt = { x: width / 2, y: contact - Math.max(markSize, contact - lastScreen) / 2 };
    const node = [(MARK.nodes[0][0] / MARK.box - 0.5) * markSize, (MARK.nodes[0][1] / MARK.box - 0.5) * markSize];
    const mouth = { x: markAt.x + node[0], y: markAt.y + node[1] };
    const size = narrow ? Math.max(120, Math.min(width * 0.42, view * 0.2, 200)) : Math.min(width * 0.165, 250);

    const drafts = sections.flatMap(({ sky: { top, bottom }, side, x, names }) => {
      const shown = narrow ? names.slice(0, PHONE_ICONS) : names;
      const way = Math.max(view * 0.3, bottom - top - view * (narrow ? 0.72 : 0.5));
      return shown.map((name, i) => {
        const y = top + (narrow ? size * 0.5 : view * 0.02) + way * (shown.length > 1 ? i / (shown.length - 1) : 0.3);
        const from = narrow && i % 2 ? -side : side; // on a phone they come from both sides in turn
        const room = side > 0 ? width - x : x;
        const beside = x + side * Math.min(room - size * 0.52, room * 0.6, 340);
        return { name, size, hold: [narrow ? width * (0.5 + from * 0.25) : beside, y], edge: from > 0 ? width + size : -size };
      });
    });
    const joinY = draft => draft.hold[1] + CARRY * view * 0.8;
    const course = buildCourse({ width, view, reaches, mouth, joins: drafts.map(draft => ({ y: joinY(draft), tint: ICONS[draft.name].tint })) });

    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(view * ratio);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, courseTable);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, SAMPLES, 2, 0, gl.RGBA, gl.FLOAT, course.table);
    const soft = [Math.round(width * NEBULA_SCALE), Math.round(view * NEBULA_SCALE)];
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, image);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ...soft, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);

    layout = { width, view, ratio, soft, course, arrivals: drafts, markAt, markSize, homeScroll: Math.min(pageEnd - view - 30, markAt.y - view * 0.46) };
    drawnAt = null;
  };

  /* Drawing */

  /** Screens scrolled since the icon appeared; it appears a little above the lower edge of the screen. */
  const progressOf = ({ hold }, scroll) => {
    const progress = (scroll + 0.86 * layout.view - hold[1]) / layout.view;
    return reduced.matches ? Math.min(progress, 0.36) : progress;
  };

  const ease = (low, high, value) => {
    const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
    return share * share * (3 - 2 * share);
  };

  /** Icons that ride in the river: dust gathers round them, so their shape stays readable. */
  const ridingIcons = scroll => layout.arrivals.flatMap(icon => {
    const progress = progressOf(icon, scroll);
    const y = icon.hold[1] + CARRY * layout.view * progress;
    const river = layout.course.at(y);
    const crowded = Math.abs(river - icon.hold[0]) < icon.size * 0.9;
    const strength = 0.74 * (crowded ? ease(0.05, 0.3, progress) : ease(0.45, 0.8, progress)) * (1 - ease(1.05, 1.5, progress));
    if (strength <= 0) return [];
    return [[icon.hold[0] + (river - icon.hold[0]) * ease(0.3, 0.85, progress), y - scroll, icon.size * 0.72, strength]];
  });

  const use = ({ id, uniforms }, scroll) => {
    const { width, view, ratio, course } = layout;
    const shades = new Float32Array(SHADES * 4);
    ridingIcons(scroll).slice(0, SHADES).forEach((shade, i) => shades.set(shade, i * 4));
    gl.useProgram(id);
    gl.uniform1i(uniforms.uCourse, 0);
    gl.uniform1i(uniforms.uNoise, 1);
    gl.uniform2f(uniforms.uView, width, view);
    gl.uniform2f(uniforms.uCourseEnds, course.start, course.end);
    gl.uniform1f(uniforms.uScroll, scroll);
    gl.uniform1f(uniforms.uDrift, clock * DRIFT + scroll * DRIFT_BY_SCROLL);
    gl.uniform1f(uniforms.uTime, clock);
    gl.uniform1f(uniforms.uRatio, ratio);
    gl.uniform4fv(uniforms.uQuiet, quietBoxes);
    gl.uniform4fv(uniforms.uShade, shades);
    return uniforms;
  };

  const drawIcons = scroll => {
    const { view, arrivals } = layout;
    const uniforms = use(iconLight, scroll);
    arrivals.forEach(icon => {
      const progress = progressOf(icon, scroll);
      if (progress <= 0 || progress > ICON_LIFE) return;
      const { array, count, tint } = icons[icon.name];
      gl.uniform2f(uniforms.uHold, ...icon.hold);
      gl.uniform1f(uniforms.uEdge, icon.edge);
      gl.uniform1f(uniforms.uCarry, CARRY * view);
      gl.uniform3f(uniforms.uTint, ...[1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16) / 255));
      gl.uniform1f(uniforms.uProgress, progress);
      gl.uniform1f(uniforms.uSize, icon.size);
      gl.bindVertexArray(array);
      gl.drawArrays(gl.POINTS, 0, count);
    });
  };

  const drawMark = scroll => {
    const { view, markAt, markSize, homeScroll } = layout;
    const progress = Math.min(1, 1 - (homeScroll - scroll) / (0.8 * view));
    if (progress <= 0) return;
    const uniforms = use(markLight, scroll);
    gl.uniform2f(uniforms.uMark, markAt.x, markAt.y);
    gl.uniform1f(uniforms.uSize, markSize);
    gl.uniform1f(uniforms.uProgress, progress);
    gl.bindVertexArray(mark.array);
    gl.drawArrays(gl.POINTS, 0, mark.count);
  };

  const draw = () => {
    const scroll = scrollY;
    quietBoxes = new Float32Array(QUIET_BOXES * 4);
    words.map(word => word.getBoundingClientRect())
      .filter(({ top, bottom }) => bottom > -260 && top < layout.view + 260)
      .slice(0, QUIET_BOXES)
      .forEach(({ left, top, right, bottom }, i) => quietBoxes.set([left, top, right, bottom], i * 4));
    const { soft } = layout;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(plain);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, ...soft);
    gl.uniform2f(use(nebula, scroll).uTarget, ...soft);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(copy.id);
    gl.uniform1i(copy.uniforms.uImage, 2);
    gl.uniform2f(copy.uniforms.uTarget, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    use(starLight, scroll);
    gl.bindVertexArray(stars.array);
    gl.drawArrays(gl.POINTS, 0, stars.count);
    drawIcons(scroll);
    drawMark(scroll);
    drawnAt = scroll;
  };

  const tick = now => {
    const elapsed = Math.min(now - last, 50) / 1000;
    last = now;
    if (!still()) clock += elapsed;
    if (!still() || drawnAt !== scrollY) draw();
    frame = requestAnimationFrame(tick);
  };

  /* Wiring */

  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  });
  new ResizeObserver(measure).observe(document.body);
  addEventListener('resize', measure);
  reduced.addEventListener('change', () => { drawnAt = null; });
  addEventListener('skanyxx:motion', event => { paused = event.detail.paused; });

  measure();
  document.documentElement.classList.add('has-sky');
  last = performance.now();
  frame = requestAnimationFrame(tick);
};

let motionPaused = false;
const showButtons = () => buttons.forEach(button => {
  button.hidden = reduced.matches || !gl;
  button.textContent = motionPaused ? 'Play motion' : 'Pause motion';
});
buttons.forEach(button => button.addEventListener('click', () => {
  motionPaused = !motionPaused;
  showButtons();
  dispatchEvent(new CustomEvent('skanyxx:motion', { detail: { paused: motionPaused } }));
}));
reduced.addEventListener('change', showButtons);
showButtons();

if (gl) start();
else document.documentElement.classList.add('no-sky');
