// Turns shapes into stars: draws a shape small, then keeps points on an even, slightly shaken grid inside it.

const BOX = 240;
const PAD = 8;

/** The same numbers on every visit, so the sky never changes between two looks. */
export const randomFrom = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const draw = ({ d, stroke, text, font, nodes = [], box = 24 }) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = BOX;
  const ink = canvas.getContext('2d', { willReadFrequently: true });
  ink.translate(PAD, PAD);
  ink.scale((BOX - 2 * PAD) / box, (BOX - 2 * PAD) / box);
  if (d) {
    const path = new Path2D(d);
    if (stroke) Object.assign(ink, { lineWidth: stroke, lineCap: 'round', lineJoin: 'round' }).stroke(path);
    else ink.fill(path);
  }
  nodes.forEach(([x, y, radius]) => ink.fill(new Path2D(`M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0`)));
  if (text) {
    ink.font = `700 ${font}px "Schibsted Grotesk", sans-serif`;
    Object.assign(ink, { textAlign: 'center', textBaseline: 'alphabetic' });
    const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = ink.measureText(text);
    ink.fillText(text, 12, 12 + (up - down) / 2);
  }
  return ink.getImageData(0, 0, BOX, BOX).data;
};

/** How far inside the shape each pixel lies, in pixels (two passes over the drawing). */
const depths = pixels => {
  const depth = Float32Array.from({ length: BOX * BOX }, (_, i) => (pixels[i * 4 + 3] > 110 ? 1e3 : 0));
  const relax = (i, steps) => steps.forEach(([to, cost]) => { depth[i] = Math.min(depth[i], (depth[i + to] ?? 0) + cost); });
  for (let i = 0; i < depth.length; i++) if (depth[i]) relax(i, [[-1, 1], [-BOX, 1], [-BOX - 1, 1.4], [-BOX + 1, 1.4]]);
  for (let i = depth.length - 1; i >= 0; i--) if (depth[i]) relax(i, [[1, 1], [BOX, 1], [BOX + 1, 1.4], [BOX - 1, 1.4]]);
  return depth;
};

const OUTLINE = 9;

/**
 * `count` stars [x, y, outline] scattered by chance inside the shape, x and y from -0.5 to 0.5. They crowd along the
 * outline (outline = 1 at the very edge), so the shape reads without an even pattern.
 */
export const sample = (shape, count, random) => {
  const depth = depths(draw(shape));
  const inside = [...depth.keys()].filter(i => depth[i] > 0);
  const stars = [];
  while (stars.length < count) {
    const i = inside[Math.floor(random() * inside.length)];
    const outline = Math.max(0, 1 - (depth[i] - 1) / OUTLINE);
    if (random() > 0.4 + 0.6 * outline * outline) continue;
    stars.push([(i % BOX + random()) / BOX - 0.5, (Math.floor(i / BOX) + random()) / BOX - 0.5, outline]);
  }
  return stars;
};
