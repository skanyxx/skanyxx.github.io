/**
 * Gives every step a place in two pictures: `wide` runs left to right like the canvas of the product, `tall` runs top to
 * bottom for narrow screens. Places are [x, y, width, height] in units of the picture; the style sheet scales a unit.
 */
import { lineCount, textWidth } from './text-fit.mjs';
import { sayings } from './flow-words.mjs';

const WIDE = 1360;
const TALL = 360;
const PAD = 11;
const ICON = 28;
const GAP = 9;
const TITLE = 14;
const SMALL = 12.5;
const LABEL = 12;
const FRAME = { top: 32, side: 14, between: 16, chained: 28, loop: 30 };

const labelWidth = text => text.length * LABEL * 0.6 + 14;

/* The size of one step */

/** Too narrow for icon and text side by side: the icon goes on top. */
export const isStacked = (kind, width) => width < 158 && kind !== 'start' && kind !== 'output';

const heightOf = (node, width) => {
  if (node.kind === 'start') return Math.max(44, 20 + lineCount(node.title, TITLE, 600, width - 24) * 17.5);
  const pill = node.kind === 'output';
  const beside = pill || isStacked(node.kind, width) ? 0 : ICON + GAP;
  const room = width - (pill ? 36 : 2 * PAD) - beside - 3;
  const words = Math.max(...sayings(node).map(text => lineCount(text, SMALL, 400, room - 13)));
  const text = lineCount(node.title, TITLE, 600, room) * 17.5 + (node.sub ? lineCount(node.sub, SMALL, 400, room) * 16.9 : 0) + words * 16.9;
  const icon = isStacked(node.kind, width) ? ICON + 5 : 0;
  const buttons = node.kind === 'approval' ? 39 : 0;
  return Math.round(Math.max(pill ? 64 : 72, 20 + icon + text + buttons));
};

/* Columns (or rows): how far each step is from the start, with a free lane for links that pass others */

const layersOf = ({ tops, outer }) => {
  const depth = new Map();
  tops.forEach(id => depth.set(id, Math.max(0, ...outer.filter(link => link.to === id).map(link => depth.get(link.from) + 1))));
  const layers = Array.from({ length: Math.max(...depth.values()) + 1 }, () => []);
  tops.forEach(id => layers[depth.get(id)].push({ id }));
  const lanes = new Map();
  const near = outer.flatMap(link => {
    const passes = [];
    for (let at = depth.get(link.from) + 1; at < depth.get(link.to); at++) {
      const lane = { id: `${link.from}>${link.to}@${at}`, lane: true };
      layers[at].push(lane);
      passes.push(lane.id);
    }
    lanes.set(link, passes);
    const stops = [link.from, ...passes, link.to];
    return stops.slice(1).map((to, i) => [stops[i], to]);
  });
  return { layers, lanes, near, depth };
};

const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length;

/** Puts the members of each layer in an order with few crossings: beside what they come from. */
const untangle = ({ layers, near }) => {
  const place = new Map();
  layers.forEach(layer => {
    const wish = item => {
      const from = near.filter(([, to]) => to === item.id).map(([source, to]) => {
        const siblings = near.filter(([other]) => other === source);
        return place.get(source) + siblings.findIndex(([, target]) => target === to) / (siblings.length + 1) * 0.9;
      });
      return from.length ? mean(from) : 0;
    };
    const wishes = new Map(layer.map(item => [item, wish(item)]));
    layer.sort((a, b) => wishes.get(a) - wishes.get(b));
    layer.forEach((item, i) => place.set(item.id, i));
  });
};

/** Centres across the flow: each step close to its neighbours, none on top of another. */
const spread = ({ layers, near }, sizeOf, gap) => {
  const at = new Map();
  const room = (a, b) => (sizeOf(a) + sizeOf(b)) / 2 + gap;
  const settle = (layer, wishes) => {
    const spots = [];
    layer.forEach((item, i) => spots.push(i ? Math.max(wishes[i], spots[i - 1] + room(layer[i - 1], item)) : wishes[i]));
    const shift = mean(wishes) - mean(spots);
    layer.forEach((item, i) => at.set(item.id, spots[i] + shift));
  };
  layers.forEach(layer => settle(layer, layer.map(() => 0)));
  for (let round = 0; round < 60; round++) {
    const back = round % 2 === 1;
    (back ? [...layers].reverse() : layers).forEach(layer => settle(layer, layer.map(item => {
      const others = near.filter(pair => pair.includes(item.id)).map(([from, to]) => at.get(from === item.id ? to : from));
      return others.length ? mean(others) * 0.8 + at.get(item.id) * 0.2 : at.get(item.id);
    })));
  }
  return at;
};

/* The two pictures */

const wideBoxes = graph => {
  const { steps, frames, dots, outer } = graph;
  const node = id => steps.find(step => step.id === id);
  const frame = id => frames.find(item => item.id === id);
  const flow = layersOf(graph);
  untangle(flow);
  const { layers, depth } = flow;

  const gaps = layers.slice(1).map((layer, i) => {
    const labels = outer.filter(link => link.label && depth.get(link.from) === i).map(link => labelWidth(link.label) + 28);
    const dot = layer.some(item => dots.some(({ before }) => before === item.id)) ? 26 : 0;
    return Math.max(40, ...labels) + dot;
  });
  const startWidth = Math.min(150, Math.max(92, textWidth(node(graph.tops[0]).title, TITLE, 600) + 40));
  const rest = layers.slice(1);
  const share = (WIDE - startWidth - gaps.reduce((sum, gap) => sum + gap, 0) - frames.length * 30) / rest.length;
  const usual = Math.min(188, Math.max(130, share));
  const widthOf = id => {
    const inner = frame(id);
    if (inner) return Math.max(150, usual) + 2 * FRAME.side + (inner.kind === 'loop' ? FRAME.loop : 0);
    const step = node(id);
    if (step.kind === 'start') return startWidth;
    if (step.kind === 'approval') return Math.max(182, usual);
    if (step.kind === 'output') return Math.min(usual, Math.max(104, textWidth(step.title, TITLE, 600) + 44, ...sayings(step).map(text => textWidth(text, SMALL) + 54)));
    return usual;
  };
  const inner = id => frame(id).members.map(member => heightOf(node(member), Math.max(150, usual)));
  const between = id => (frame(id).inner.length ? FRAME.chained : FRAME.between);
  const highOf = id => (frame(id)
    ? FRAME.top + FRAME.side + inner(id).reduce((sum, high) => sum + high, 0) + between(id) * (frame(id).members.length - 1)
    : heightOf(node(id), widthOf(id)));

  const columns = layers.map(layer => Math.max(...layer.map(item => (item.lane ? 0 : widthOf(item.id)))));
  const used = [...columns, ...gaps].reduce((sum, value) => sum + value, 0);
  const extra = Math.max(0, Math.min(34, (WIDE - used) / Math.max(1, gaps.length)));
  const width = Math.max(WIDE, used);
  const at = spread(flow, item => (item.lane ? 12 : highOf(item.id)), 26);

  const boxes = {};
  const lanes = {};
  let x = (width - used - extra * gaps.length) / 2;
  layers.forEach((layer, i) => {
    layer.forEach(item => {
      if (item.lane) { lanes[item.id] = [[x, at.get(item.id)], [x + columns[i], at.get(item.id)]]; return; }
      const [w, h] = [widthOf(item.id), highOf(item.id)];
      const left = x + (columns[i] - w) / 2;
      boxes[item.id] = [left, at.get(item.id) - h / 2, w, h];
      if (!frame(item.id)) return;
      let y = at.get(item.id) - h / 2 + FRAME.top;
      frame(item.id).members.forEach((member, n) => {
        boxes[member] = [left + FRAME.side, y, Math.max(150, usual), inner(item.id)[n]];
        y += inner(item.id)[n] + between(item.id);
      });
    });
    x += columns[i] + (gaps[i] ?? 0) + extra;
  });
  const spots = Object.fromEntries(dots.map(({ id, before }) => {
    const [left, top, , h] = boxes[before];
    return [id, [left - 24, top + h / 2]];
  }));
  return { width, boxes, lanes, spots, lanesOf: flow.lanes };
};

const tallBoxes = graph => {
  const { steps, frames, dots, outer } = graph;
  const node = id => steps.find(step => step.id === id);
  const frame = id => frames.find(item => item.id === id);
  const flow = layersOf(graph);
  untangle(flow);
  const { layers, depth } = flow;

  const widths = new Map();
  layers.forEach(layer => {
    const solid = layer.filter(item => !item.lane);
    const free = TALL - layer.filter(item => item.lane).length * 26 - (solid.length - 1) * 14;
    const framed = solid.filter(item => frame(item.id));
    solid.forEach(({ id }) => {
      const alone = solid.length === 1;
      if (framed.length && !alone) widths.set(id, frame(id) ? (free - (solid.length - framed.length) * 124) / framed.length : 124);
      else if (frame(id)) widths.set(id, free);
      else widths.set(id, Math.min(free / solid.length, node(id).kind === 'start' ? 150 : node(id).kind === 'approval' ? 214 : 194));
    });
  });
  const rows = id => {
    const { members, inner, kind } = frame(id);
    const room = widths.get(id) - 2 * FRAME.side + 4 - (kind === 'loop' ? 2 * FRAME.loop : 0);
    const twoUp = !inner.length && widths.get(id) > 300;
    const width = twoUp ? (room - 12) / 2 : Math.min(room, 214);
    const list = twoUp ? Array.from({ length: Math.ceil(members.length / 2) }, (_, i) => members.slice(i * 2, i * 2 + 2)) : members.map(member => [member]);
    return list.map(row => ({ row, width, high: Math.max(...row.map(member => heightOf(node(member), width))) }));
  };
  const between = id => (frame(id).inner.length ? FRAME.chained : FRAME.between);
  const highOf = id => (frame(id)
    ? FRAME.top + FRAME.side + rows(id).reduce((sum, row) => sum + row.high, 0) + between(id) * (rows(id).length - 1)
    : heightOf(node(id), widths.get(id)));

  const at = spread(flow, item => (item.lane ? 12 : widths.get(item.id)), 14);
  layers.forEach(layer => { // nothing may leave the narrow picture
    const half = item => (item.lane ? 6 : widths.get(item.id) / 2);
    const low = at.get(layer[0].id) - half(layer[0]);
    const high = at.get(layer.at(-1).id) + half(layer.at(-1));
    const shift = layer.length === 1 && !layer[0].lane ? -at.get(layer[0].id) : Math.min(TALL / 2 - high, Math.max(-TALL / 2 - low, 0));
    layer.forEach(item => at.set(item.id, at.get(item.id) + shift + TALL / 2));
  });

  const boxes = {};
  const lanes = {};
  let y = 0;
  layers.forEach((layer, i) => {
    const high = Math.max(...layer.map(item => (item.lane ? 0 : highOf(item.id))));
    layer.forEach(item => {
      const middle = at.get(item.id);
      if (item.lane) { lanes[item.id] = [[middle, y], [middle, y + high]]; return; }
      const w = widths.get(item.id);
      boxes[item.id] = [middle - w / 2, y, w, highOf(item.id)];
      if (!frame(item.id)) return;
      let top = y + FRAME.top;
      rows(item.id).forEach(({ row, width, high: tall }) => {
        row.forEach((member, n) => {
          boxes[member] = [middle + (n - (row.length - 1) / 2) * (width + 12) - width / 2, top, width, tall];
        });
        top += tall + between(item.id);
      });
    });
    const labelled = outer.some(link => link.label && depth.get(link.from) === i);
    const dotted = layers[i + 1]?.some(item => dots.some(({ before }) => before === item.id));
    y += high + (labelled ? 52 : 34) + (dotted ? 20 : 0);
  });
  const spots = Object.fromEntries(dots.map(({ id, before }) => {
    const [left, top, w] = boxes[before];
    return [id, [left + w / 2, top - 24]];
  }));
  return { width: TALL, boxes, lanes, spots, lanesOf: flow.lanes };
};

/* Links */

const round = value => Math.round(value * 10) / 10;
const bend = ([x1, y1], [x2, y2], across) => {
  const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
  return (across ? [mx, y1, mx, y2, x2, y2] : [x1, my, x2, my, x2, y2]).map(round).join(' ');
};

/** Paths and labels for places that are known already. */
export const linkUp = (graph, { boxes, spots, ways = {}, lanes = {}, lanesOf }, across) => {
  const side = (id, out, along) => {
    if (spots[id]) return spots[id];
    const [x, y, w, h] = boxes[id];
    return along ? [out ? x + w : x, y + h / 2] : [x + w / 2, out ? y + h : y];
  };
  const paths = {};
  const labels = {};
  graph.links.forEach(link => {
    const along = across && !link.inside;
    const passes = ways[link.id] ?? (link.outer && lanesOf?.get(link.outer) || []).flatMap(id => lanes[id]);
    const stops = [side(link.from, true, along), ...passes, side(link.to, false, along)];
    paths[link.id] = `M${stops[0].map(round).join(' ')}${stops.slice(1).map((to, i) => `C${bend(stops[i], to, along)}`).join('')}`;
    if (!link.label) return;
    const [[x1, y1], [x2, y2]] = stops;
    labels[link.id] = across ? [(x1 + x2) / 2, (y1 + y2) / 2] : [x1 + (x2 - x1) * 0.8, (y1 + y2) / 2];
  });
  graph.loops.forEach(({ members, back }) => {
    const [x1, y1, w1, h1] = boxes[members.at(-1)];
    const [x2, y2, w2, h2] = boxes[members[0]];
    const out = Math.max(x1 + w1, x2 + w2) + 34;
    paths[back] = `M${[x1 + w1, y1 + h1 * 0.72].map(round).join(' ')}C${[out, y1 + h1 * 0.72, out, y2 + h2 * 0.28, x2 + w2, y2 + h2 * 0.28].map(round).join(' ')}`;
  });
  return { paths, labels };
};

/** Labels in one row of the tall picture may not lie on each other. */
const separate = (labels, links) => {
  const rows = Object.groupBy(links.filter(link => labels[link.id]), link => Math.round(labels[link.id][1]));
  Object.values(rows).forEach(row => {
    row.sort((a, b) => labels[a.id][0] - labels[b.id][0]);
    const half = link => labelWidth(link.label) / 2;
    const spots = [];
    row.forEach((link, i) => spots.push(i ? Math.max(labels[link.id][0], spots[i - 1] + half(row[i - 1]) + half(link) + 6) : Math.max(half(link), labels[link.id][0])));
    const over = Math.max(0, spots.at(-1) + half(row.at(-1)) - TALL);
    row.forEach((link, i) => { labels[link.id][0] = spots[i] - over; });
  });
};

const frameUp = (graph, picture, across) => {
  const drawn = linkUp(graph, picture, across);
  if (!across) separate(drawn.labels, graph.links);
  const numbers = `${Object.values(drawn.paths).join(' ')}`.match(/-?[\d.]+/g).map(Number);
  const ys = [...Object.values(picture.boxes).flatMap(([, y, , h]) => [y, y + h]), ...numbers.filter((_, i) => i % 2 === 1)];
  const top = Math.min(...ys);
  const down = value => round(value - top);
  const move = d => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${x} ${down(Number(y))}`);
  const mapped = (object, change) => Object.fromEntries(Object.entries(object).map(([id, value]) => [id, change(value)]));
  return {
    size: [round(picture.width), round(Math.max(...ys) - top)],
    boxes: mapped(picture.boxes, ([x, y, w, h]) => [round(x), down(y), round(w), round(h)]),
    spots: mapped(picture.spots, ([x, y]) => [round(x), down(y)]),
    paths: mapped(drawn.paths, move),
    labels: mapped(drawn.labels, ([x, y]) => [round(x), down(y)])
  };
};

export const layOut = graph => ({ wide: frameUp(graph, wideBoxes(graph), true), tall: frameUp(graph, tallBoxes(graph), false) });
