// Starts the star river after the page is painted and usable. The sky is made and drawn in a worker; this side only
// tells it where the page is. Until it is ready, and wherever it cannot run, the still picture is the sky.
import { readLayout } from './river-layout.js';

const QUIET_BOXES = 8;

const canvas = document.querySelector('[data-sky]');
const words = [...document.querySelectorAll('[data-quiet]')];
const buttons = [...document.querySelectorAll('[data-motion]')]; // in the header, and in the menu on narrow screens
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;
let worker = null;

const showButtons = () => buttons.forEach(button => {
  button.hidden = reduced.matches || !canvas.isConnected;
  button.textContent = paused ? 'Play motion' : 'Pause motion';
});

const keepStill = reason => {
  console.info(`The sky stays a still picture: ${reason}`);
  document.documentElement.classList.remove('has-sky');
  worker?.terminate();
  worker = null;
  canvas.remove();
  showButtons();
};

/** The words on the screen now (some columns are sticky): behind them the sky is dark. */
const readWords = view => {
  const boxes = new Float32Array(QUIET_BOXES * 4);
  let at = 0;
  for (const word of words) {
    const { left, top, right, bottom } = word.getBoundingClientRect();
    if (bottom < -260 || top > view + 260 || at === boxes.length) continue;
    boxes.set([left, top, right, bottom], at);
    at += 4;
  }
  return boxes;
};

const run = () => {
  let view = canvas.clientHeight; // the largest height of the screen: a phone's address bar must not move the sky
  let size = '';

  const place = () => ({ scroll: scrollY, words: readWords(view) });
  const measure = () => {
    view = canvas.clientHeight;
    size = `${document.documentElement.clientWidth} ${view} ${document.documentElement.scrollHeight}`;
    return { ...place(), layout: readLayout(view), ratio: devicePixelRatio };
  };
  const remeasure = () => {
    if (worker && size !== `${document.documentElement.clientWidth} ${canvas.clientHeight} ${document.documentElement.scrollHeight}`) worker.postMessage(measure());
  };

  worker = new Worker(new URL('./river-worker.js', import.meta.url), { type: 'module' });
  worker.onerror = event => keepStill(event.message ?? 'its worker did not start');
  worker.onmessage = ({ data }) => {
    if (data.ready) document.documentElement.classList.add('has-sky');
    else keepStill(data.still);
  };
  const own = canvas.transferControlToOffscreen();
  worker.postMessage({ ...measure(), canvas: own, paused, reduced: reduced.matches, hidden: document.hidden }, [own]);

  addEventListener('scroll', () => worker?.postMessage(place()), { passive: true });
  addEventListener('resize', remeasure);
  new ResizeObserver(remeasure).observe(document.body);
  document.addEventListener('visibilitychange', () => worker?.postMessage({ hidden: document.hidden }));
};

buttons.forEach(button => button.addEventListener('click', () => {
  paused = !paused;
  showButtons();
  worker?.postMessage({ paused });
  dispatchEvent(new CustomEvent('skanyxx:motion', { detail: { paused } }));
}));
reduced.addEventListener('change', () => {
  showButtons();
  worker?.postMessage({ reduced: reduced.matches });
});
showButtons();

if (!canvas.transferControlToOffscreen || !window.Worker) keepStill('this browser cannot draw it in the background');
else requestAnimationFrame(() => setTimeout(run));
