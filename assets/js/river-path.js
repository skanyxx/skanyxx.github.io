// Where the river runs. The page says on which side each section leaves room (data-river); this turns that into one
// smooth course, sampled into a table that the shaders read.

export const SAMPLES = 1024;
const ABOVE = 700; // the course starts above the page, so the first screen never shows its beginning

const smooth = t => t * t * (3 - 2 * t);
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

const interpolate = (points, y) => {
  const after = points.findIndex(point => point[0] >= y);
  if (after === 0) return points[0][1];
  if (after < 0) return points.at(-1)[1];
  const [y0, a] = points[after - 1];
  const [y1, b] = points[after];
  return a + (b - a) * smooth((y - y0) / (y1 - y0));
};

const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

/**
 * `reaches`: { top, bottom, x } per section, x in pixels. `joins`: { y, tint } per icon. `mouth`: { x, y } where it ends.
 * Two rows of SAMPLES: [x, half width, brightness, length so far] and [tint red, green, blue, amount].
 */
export const buildCourse = ({ width, view, reaches, joins, mouth }) => {
  const bends = reaches.flatMap(({ top, bottom, x }) => {
    const middle = (top + bottom) / 2;
    const hold = Math.max(0, (bottom - top - view) / 2);
    return hold > 0 ? [[middle - hold, x], [middle + hold, x]] : [[middle, x]];
  });
  const start = -ABOVE;
  const end = mouth.y;
  const narrow = width < 900;
  const spring = narrow ? [view * 0.2, width * 0.6] : [view * 0.42, width * 0.66];
  const points = [[-ABOVE, width * 1.12], spring, ...bends, [mouth.y, mouth.x]];
  const base = narrow ? width * 0.17 : clamp(width * 0.088, 90, 170);
  const source = narrow ? width * 0.36 : clamp(width * 0.2, 220, 420);
  const tints = joins.map(join => ({ ...join, rgb: hexToRgb(join.tint) }));

  const course = new Float32Array(SAMPLES * 4);
  const colour = new Float32Array(SAMPLES * 4);
  let length = 0;
  let before = null;

  for (let i = 0; i < SAMPLES; i++) {
    const y = start + (end - start) * i / (SAMPLES - 1);
    const left = clamp((end - y) / 900, 0, 1);
    const meander = (Math.sin(y / 171 + 1.3) * 0.016 + Math.sin(y / 67) * 0.005) * width * left;
    const x = interpolate(points, y) + meander;
    const joined = tints.reduce((sum, join) => sum + smooth(clamp((y - join.y) / 420, 0, 1)), 0) / Math.max(1, tints.length);
    const near = Math.exp(-(((y - spring[0]) / (view * (narrow ? 0.4 : 0.72))) ** 2));
    const half = (base * (1 + 0.55 * joined) + (source - base) * near) * (0.07 + 0.93 * smooth(left));
    const bright = 0.72 + 0.34 * joined + 0.42 * near;

    if (before) length += Math.hypot(x - before[0], y - before[1]);
    before = [x, y];
    course.set([x, half, bright, length], i * 4);

    const fresh = tints.filter(join => y >= join.y - 60).map(join => ({ rgb: join.rgb, share: smooth(clamp((y - join.y + 60) / 200, 0, 1)) * Math.exp(-(y - join.y) / 520) }));
    const total = fresh.reduce((sum, { share }) => sum + share, 0);
    const mixed = [0, 1, 2].map(c => fresh.reduce((sum, { rgb, share }) => sum + rgb[c] * share, 0) / (total || 1));
    colour.set([...mixed, clamp(total, 0, 1)], i * 4);
  }

  const at = y => {
    const f = clamp((y - start) / (end - start), 0, 1) * (SAMPLES - 1);
    const i = Math.min(SAMPLES - 2, Math.floor(f));
    return course[i * 4] + (course[i * 4 + 4] - course[i * 4]) * (f - i);
  };
  const table = new Float32Array(SAMPLES * 8);
  table.set(course);
  table.set(colour, SAMPLES * 4);
  return { table, start, end, at };
};
