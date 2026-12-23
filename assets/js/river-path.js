// Where the river runs. The page says on which side each section leaves room (data-river); this turns that into one
// smooth course, sampled into a table that the shaders read.

export const SAMPLES = 1024;
const ABOVE = 700; // the course starts above the page, so the first screen never shows its beginning

const smooth = t => t * t * (3 - 2 * t);
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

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
  let segment = 1;
  let beforeX = 0;
  let beforeY = 0;

  // A plain loop: this runs on the main thread each time the page changes its size.
  for (let i = 0; i < SAMPLES; i++) {
    const y = start + (end - start) * i / (SAMPLES - 1);
    const left = clamp((end - y) / 900, 0, 1);
    while (segment < points.length - 1 && points[segment][0] < y) segment++;
    const [y0, x0] = points[segment - 1];
    const [y1, x1] = points[segment];
    const meander = (Math.sin(y / 171 + 1.3) * 0.016 + Math.sin(y / 67) * 0.005) * width * left;
    const x = x0 + (x1 - x0) * smooth(clamp((y - y0) / Math.max(1, y1 - y0), 0, 1)) + meander;

    let joined = 0;
    let total = 0;
    let red = 0;
    let green = 0;
    let blue = 0;
    for (const join of tints) {
      const below = y - join.y;
      joined += smooth(clamp(below / 420, 0, 1));
      if (below < -60 || below > 4000) continue;
      const share = smooth(clamp((below + 60) / 200, 0, 1)) * Math.exp(-below / 520);
      total += share;
      red += join.rgb[0] * share;
      green += join.rgb[1] * share;
      blue += join.rgb[2] * share;
    }
    joined /= Math.max(1, tints.length);
    const near = Math.exp(-(((y - spring[0]) / (view * (narrow ? 0.4 : 0.72))) ** 2));

    if (i) length += Math.hypot(x - beforeX, y - beforeY);
    beforeX = x;
    beforeY = y;
    const c = i * 4;
    course[c] = x;
    course[c + 1] = (base * (1 + 0.55 * joined) + (source - base) * near) * (0.07 + 0.93 * smooth(left));
    course[c + 2] = 0.72 + 0.34 * joined + 0.42 * near;
    course[c + 3] = length;
    colour[c] = red / (total || 1);
    colour[c + 1] = green / (total || 1);
    colour[c + 2] = blue / (total || 1);
    colour[c + 3] = clamp(total, 0, 1);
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
