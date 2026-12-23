// The menu works without this; the script only closes it after a choice, on Escape, and on a click elsewhere.
const menu = document.querySelector('.menu');

document.addEventListener('click', event => {
  if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
});

menu.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});
