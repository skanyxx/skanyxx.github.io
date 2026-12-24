// A tap on a screenshot opens it large, at the place that was tapped. Without this script the link opens the file.
const viewer = document.createElement('dialog');
viewer.className = 'viewer';
viewer.innerHTML = '<div class="viewer-sheet" tabindex="0"><img alt=""></div><form method="dialog"><button class="btn btn-line">Close</button></form>';
document.body.append(viewer);
const sheet = viewer.querySelector('.viewer-sheet');
const large = viewer.querySelector('img');

document.addEventListener('click', event => {
  const link = event.target.closest('.shot a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  const small = link.querySelector('img');
  const box = small.getBoundingClientRect();
  Object.assign(large, { src: link.href, alt: small.alt, width: small.width, height: small.height });
  viewer.setAttribute('aria-label', link.closest('.shot').querySelector('figcaption').textContent);
  viewer.showModal();
  sheet.focus();
  const byKeyboard = event.detail === 0;
  const middle = (at, start, length, whole, seen) => (byKeyboard ? 0 : (at - start) / length * whole - seen / 2);
  sheet.scrollTo(
    middle(event.clientX, box.left, box.width, sheet.scrollWidth, sheet.clientWidth),
    middle(event.clientY, box.top, box.height, sheet.scrollHeight, sheet.clientHeight)
  );
});
