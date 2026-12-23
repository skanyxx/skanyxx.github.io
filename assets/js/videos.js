// A chapter link opens the file at its moment; here it moves the player on the page instead.
document.addEventListener('click', event => {
  const link = event.target.closest('[data-seek]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  const player = document.getElementById(link.dataset.player);
  const go = () => {
    player.currentTime = Number(link.dataset.seek);
    player.play();
  };
  if (player.readyState > 0) go();
  else {
    player.addEventListener('loadedmetadata', go, { once: true });
    player.preload = 'auto';
    player.load();
  }
  player.scrollIntoView({ block: 'nearest' });
});
