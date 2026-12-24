// The list of scenarios: filters, search, and the flow that plays above it. The address holds the choice, so that a link
// or the Back button brings it back. Another flow is taken from the scenario's own page, which has it ready.
import { startFlow, stopFlow } from './flow.js';

const stage = document.querySelector('[data-stage]');
const turn = document.querySelector('[data-turn]');
const form = document.querySelector('[data-filters]');
const cards = [...document.querySelectorAll('[data-card]')];
const cardOf = id => cards.find(card => card.dataset.card === id);
const first = stage.querySelector('[data-scenario]').dataset.scenario;
const pages = new Map();
let shown = first;

const wordsOf = new Map(cards.map(card => [card, `${card.textContent} ${card.dataset.words}`.toLowerCase()]));
const visible = () => cards.filter(card => !card.hidden);
const titleOf = card => card.querySelector('strong').textContent;

/* The flow above the list */

const pageOf = id => {
  if (!pages.has(id)) {
    pages.set(id, fetch(cardOf(id).querySelector('a').href).then(answer => answer.text()).then(text => {
      const article = new DOMParser().parseFromString(text, 'text/html').querySelector('[data-scenario]');
      const title = article.querySelector('h1');
      const smaller = document.createElement('h2');
      smaller.id = title.id;
      smaller.tabIndex = -1;
      smaller.append(...title.childNodes);
      title.replaceWith(smaller);
      return article;
    }));
  }
  return pages.get(id);
};

/** Next and previous go round the scenarios that the filters leave. */
const beside = step => {
  const list = visible().length ? visible() : cards;
  const at = list.indexOf(cardOf(shown));
  return list[at < 0 ? 0 : (at + step + list.length) % list.length];
};

const mark = () => {
  cards.forEach(card => {
    const link = card.querySelector('a');
    if (card.dataset.card === shown) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  turn.querySelector('[data-open]').href = cardOf(shown).querySelector('a').href;
  turn.querySelector('[data-next] b').textContent = titleOf(beside(1));
};

const show = async (id, { focus = true } = {}) => {
  if (id === shown) return;
  shown = id;
  mark();
  let article;
  try {
    article = await pageOf(id);
  } catch {
    location.assign(cardOf(id).querySelector('a').href); // its own page shows the same flow, or says what is wrong
    return;
  }
  if (shown !== id) return; // another one was chosen meanwhile
  const old = stage.querySelector('.flow');
  stopFlow(old);
  // A fresh copy each time: the flow starts from its still picture.
  const fresh = document.importNode(article, true);
  stage.replaceChildren(fresh);
  startFlow(fresh.querySelector('.flow'));
  if (focus) {
    fresh.querySelector('h2').focus({ preventScroll: true });
    stage.scrollIntoView({ block: 'start' });
  }
  pageOf(beside(1).dataset.card).catch(() => pages.clear()); // only ahead of time, so a failure can wait
};

/* The choice and the address */

const read = () => new URLSearchParams(location.search);

const filter = () => {
  const { q, area, needs } = Object.fromEntries(new FormData(form));
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  cards.forEach(card => {
    card.hidden = !((!area || card.dataset.area === area) && (!needs || card.dataset.level === needs) && words.every(word => wordsOf.get(card).includes(word)));
  });
  document.querySelectorAll('[data-group]').forEach(group => { group.hidden = !group.querySelector('[data-card]:not([hidden])'); });
  const count = visible().length;
  form.querySelector('[data-count]').textContent = count === cards.length ? `${count} scenarios` : count ? `${count} of ${cards.length} scenarios` : 'Nothing fits this choice.';
  form.querySelector('[data-clear]').hidden = !(q || area || needs);
  mark();
};

const address = () => {
  const words = new URLSearchParams([...new FormData(form)].filter(([, value]) => value));
  if (shown !== first) words.set('show', shown);
  return words.size ? `?${words}` : location.pathname;
};

const restore = () => {
  const wanted = read();
  form.elements.q.value = wanted.get('q') ?? '';
  ['area', 'needs'].forEach(name => {
    const value = wanted.get(name) ?? '';
    const radio = [...form.elements[name]].find(input => input.value === value) ?? form.elements[name][0];
    radio.checked = true;
  });
  filter();
  const narrowed = visible().length < cards.length && visible()[0]?.dataset.card;
  const id = wanted.get('show') ?? (narrowed || first);
  show(cardOf(id) ? id : first, { focus: false });
};

const choose = id => {
  show(id);
  history.pushState(null, '', address());
};

form.addEventListener('input', () => {
  filter();
  history.replaceState(null, '', address());
});
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('reset', () => setTimeout(() => {
  filter();
  history.replaceState(null, '', address());
  form.elements.q.focus();
}));
addEventListener('popstate', restore);

document.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  const link = event.target.closest('[data-card] a');
  if (!link) return;
  event.preventDefault();
  const { card } = link.closest('[data-card]').dataset;
  if (card === shown) stage.scrollIntoView({ block: 'start' });
  else choose(card);
});
turn.querySelector('[data-previous]').addEventListener('click', () => choose(beside(-1).dataset.card));
turn.querySelector('[data-next]').addEventListener('click', () => choose(beside(1).dataset.card));

form.hidden = false;
turn.hidden = false;
restore();
