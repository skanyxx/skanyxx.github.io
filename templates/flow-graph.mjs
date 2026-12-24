/**
 * Turns the data of a flow (content/scenarios.json) into what is drawn and played: single steps, the frames around a
 * group, sub-flow or loop, the dots where links meet, and every link between them.
 */
export const REJECTED = 'Rejected';

const running = (ids, links) => {
  const order = [];
  const left = new Map(ids.map(id => [id, links.filter(link => link.to === id).length]));
  while (order.length < ids.length) {
    const next = ids.find(id => left.get(id) === 0 && !order.includes(id));
    if (!next) throw new Error('the links go round in a circle');
    order.push(next);
    links.filter(link => link.from === next).forEach(link => left.set(link.to, left.get(link.to) - 1));
  }
  return order;
};

export const graphOf = ({ nodes, links, path, decision }) => {
  const childrenOf = id => nodes.filter(node => node.parent === id);
  const frames = nodes.filter(node => childrenOf(node.id).length > 0).map(node => {
    const members = childrenOf(node.id).map(child => child.id);
    const inner = links.filter(link => members.includes(link.from) && members.includes(link.to));
    const chained = node.kind === 'loop'
      ? members.slice(1).map((to, i) => ({ from: members[i], to }))
      : inner;
    return {
      id: node.id, kind: node.kind, title: node.title, members, inner: chained,
      first: members.filter(id => !chained.some(link => link.to === id)),
      last: members.filter(id => !chained.some(link => link.from === id))
    };
  });
  const frameOf = id => frames.find(frame => frame.id === id);
  const kindOf = id => nodes.find(node => node.id === id).kind;
  const forks = id => links.some(link => link.from === id && link.label === REJECTED);
  // "Approved" says something only where a rejection leads on too.
  const outer = links.filter(link => !nodes.find(node => node.id === link.from).parent)
    .map(link => (kindOf(link.from) === 'approval' && !forks(link.from) ? { from: link.from, to: link.to } : link));
  const tops = running(nodes.filter(node => !node.parent).map(node => node.id), outer);

  // Several links that lead to one place, or one that fans out inside a frame, meet in a dot.
  const dots = tops.filter(id => outer.filter(link => link.to === id).length > 1 || (frameOf(id)?.first.length ?? 1) > 1)
    .map(id => ({ id: `${id}~in`, before: id }));

  const when = ({ from, to, label }) => {
    if (kindOf(from) === 'branch') return path.takes.includes(to) ? undefined : 'never';
    if (kindOf(from) === 'approval' && forks(from)) return label === REJECTED ? 'reject' : 'approve';
    return undefined;
  };

  const drawn = outer.flatMap(link => {
    const into = dots.some(dot => dot.before === link.to) ? [`${link.to}~in`] : frameOf(link.to)?.first ?? [link.to];
    return (frameOf(link.from)?.last ?? [link.from]).flatMap((from, i) => into.map(to => ({
      from, to, when: when(link), label: i === 0 ? link.label : undefined, outer: link
    })));
  });
  const fromDots = dots.flatMap(dot => (frameOf(dot.before)?.first ?? [dot.before]).map(to => ({ from: dot.id, to })));
  const inside = frames.flatMap(frame => frame.inner.map(link => ({ ...link, inside: frame.id })));
  const all = [...drawn, ...fromDots, ...inside].map(link => ({ ...link, id: `${link.from}>${link.to}` }));

  const single = nodes.filter(node => !frameOf(node.id));
  const order = running([...single.map(node => node.id), ...dots.map(dot => dot.id)], all);
  const steps = order.map(id => {
    const node = single.find(item => item.id === id);
    if (!node) return { id, kind: 'dot' };
    return { ...node, top: node.parent ?? node.id, sub: node.sub ?? (node.id === decision?.node ? decision.who : undefined) };
  });
  const loops = frames.filter(frame => frame.kind === 'loop')
    .map(frame => ({ id: frame.id, members: frame.members, back: `${frame.members.at(-1)}>>${frame.members[0]}` }));
  return { steps, links: all, frames, dots, loops, tops, outer };
};
