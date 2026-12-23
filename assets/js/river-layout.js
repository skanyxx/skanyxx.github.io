// Reads the page and says where the river, the icons and the mark belong, in page pixels. The only part of the river
// that touches the document; everything else runs in its worker.

const MARK_NODE = [25 / 32 - 0.5, 7 / 32 - 0.5]; // where the river runs into the mark, from its middle
const PHONE_ICONS = 2; // per section
const NARROW = 900;

export const isNarrow = () => document.documentElement.clientWidth < NARROW;

export const readLayout = view => {
  const width = document.documentElement.clientWidth;
  const narrow = width < NARROW;
  const pageEnd = document.documentElement.scrollHeight;
  const box = el => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return { left, right, top: top + scrollY, bottom: bottom + scrollY };
  };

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

  const header = document.querySelector('.top').offsetHeight;
  const lastScreen = pageEnd - view + header;
  const contact = box(document.getElementById('contact')).top;
  const markSize = Math.min(width * 0.7, 400, Math.max(190, contact - lastScreen - 24));
  const markAt = { x: width / 2, y: contact - Math.max(markSize, contact - lastScreen) / 2 };
  const mouth = { x: markAt.x + MARK_NODE[0] * markSize, y: markAt.y + MARK_NODE[1] * markSize };

  const size = narrow ? Math.max(120, Math.min(width * 0.42, view * 0.2, 200)) : Math.min(width * 0.165, 250);
  const arrivals = sections.flatMap(({ sky: { top, bottom }, side, x, names }) => {
    const shown = narrow ? names.slice(0, PHONE_ICONS) : names;
    const way = Math.max(view * 0.3, bottom - top - view * 0.5);
    return shown.map((name, i) => {
      const y = top + (narrow ? size * 0.35 : view * 0.02) + way * (shown.length > 1 ? i / (shown.length - 1) : 0.3);
      const from = narrow && i % 2 ? -side : side; // on a phone they come from both sides in turn
      const room = side > 0 ? width - x : x;
      const beside = x + side * Math.min(room - size * 0.52, room * 0.6, 340);
      return { name, size, hold: [narrow ? width * (0.5 + from * 0.25) : beside, y], edge: from > 0 ? width + size : -size };
    });
  });
  return {
    width, view, narrow, reaches: reaches.map(({ top, bottom, x }) => ({ top, bottom, x })), arrivals, mouth, markAt, markSize,
    homeScroll: Math.min(pageEnd - view - 30, markAt.y - view * 0.46)
  };
};
