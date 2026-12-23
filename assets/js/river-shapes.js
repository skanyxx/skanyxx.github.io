// Turns shapes into stars. Runs in the river's worker, in plain loops over typed arrays.

const BOX = 240;
const PAD = 8; // also keeps the edge of the drawing empty, so the loops below never look outside it
const OUTLINE = 9;
export const STAR = 8; // numbers per star: x, y, outline, chance, then four more of the caller's

/** The same numbers on every visit, so the sky never changes between two looks. */
export const randomFrom = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

let ink = null;

const draw = ({ d, stroke, letters, nodes = [], box = 24 }) => {
  if (!ink) {
    ink = new OffscreenCanvas(BOX, BOX).getContext('2d', { willReadFrequently: true });
  }
  const scale = (BOX - 2 * PAD) / box;
  ink.setTransform(1, 0, 0, 1, 0, 0);
  ink.clearRect(0, 0, BOX, BOX);
  ink.setTransform(scale, 0, 0, scale, PAD, PAD);
  if (d) {
    const path = new Path2D(d);
    if (stroke) Object.assign(ink, { lineWidth: stroke, lineCap: 'round', lineJoin: 'round' }).stroke(path);
    else ink.fill(path);
  }
  nodes.forEach(([x, y, radius]) => ink.fill(new Path2D(`M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0`)));
  if (letters) ink.fill(new Path2D(letters));
  return ink.getImageData(0, 0, BOX, BOX).data;
};

/** How far inside the shape each pixel lies (two passes), and the list of the pixels inside. */
const measure = pixels => {
  const depth = new Float32Array(BOX * BOX);
  const inside = new Uint16Array(BOX * BOX);
  let count = 0;
  for (let i = 0; i < depth.length; i++) {
    if (pixels[i * 4 + 3] <= 110) continue;
    depth[i] = Math.min(depth[i - 1] + 1, depth[i - BOX] + 1, depth[i - BOX - 1] + 1.4, depth[i - BOX + 1] + 1.4);
    inside[count++] = i;
  }
  for (let n = count - 1; n >= 0; n--) {
    const i = inside[n];
    depth[i] = Math.min(depth[i], depth[i + 1] + 1, depth[i + BOX] + 1, depth[i + BOX + 1] + 1.4, depth[i + BOX - 1] + 1.4);
  }
  return { depth, inside, count };
};

/**
 * Stars scattered by chance inside the shape, x and y from -0.5 to 0.5, crowded along the outline (outline = 1 at the
 * very edge) so that the shape reads without an even pattern. `parts`: how many stars of each kind, in that order;
 * `place` may give the first of the caller's numbers, else it is chance too.
 */
export const scatter = (shape, parts, random, place = random) => {
  const { depth, inside, count } = measure(draw(shape));
  const stars = new Float32Array(parts.reduce((sum, part) => sum + part.count, 0) * STAR);
  let at = 0;
  parts.forEach(({ count: wanted, kind }) => {
    for (const end = at + wanted * STAR; at < end;) {
      const i = inside[Math.floor(random() * count)];
      const outline = Math.max(0, 1 - (depth[i] - 1) / OUTLINE);
      if (random() > 0.4 + 0.6 * outline * outline) continue;
      const x = (i % BOX + random()) / BOX - 0.5;
      const y = (Math.floor(i / BOX) + random()) / BOX - 0.5;
      stars[at] = x;
      stars[at + 1] = y;
      stars[at + 2] = outline;
      stars[at + 3] = random();
      stars[at + 4] = place(x, y);
      stars[at + 5] = random();
      stars[at + 6] = random();
      stars[at + 7] = kind;
      at += STAR;
    }
  });
  return stars;
};
