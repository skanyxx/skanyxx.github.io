// Chapters that jump, and on narrow screens the caption as text under the player with a button for full screen.

const seek = (player, seconds) => {
  const go = () => {
    player.currentTime = seconds;
    player.play();
  };
  if (player.readyState > 0) { go(); return; }
  player.addEventListener('loadedmetadata', go, { once: true });
  player.preload = 'auto';
  player.load();
};

// A chapter link opens the file at its moment; here it moves the player on the page instead.
document.addEventListener('click', event => {
  const link = event.target.closest('[data-seek]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  const player = document.getElementById(link.dataset.player);
  seek(player, Number(link.dataset.seek));
  player.scrollIntoView({ block: 'nearest' });
});

const openFull = async player => {
  if (!player.requestFullscreen) { player.webkitEnterFullscreen(); return; } // iPhone
  await player.requestFullscreen();
  // Turning the screen is a wish: many browsers allow it only by hand.
  await screen.orientation?.lock?.('landscape').catch(() => {});
};

document.querySelectorAll('.watch-video').forEach(frame => {
  const player = frame.querySelector('video');
  const caption = Object.assign(document.createElement('p'), { className: 'watch-caption' });
  const full = Object.assign(document.createElement('button'), { type: 'button', className: 'watch-full', textContent: 'Full screen' });
  full.addEventListener('click', async () => {
    await openFull(player);
    player.play();
  });
  frame.append(caption, full);

  const track = player.textTracks[0];
  track.addEventListener('cuechange', () => {
    const cue = track.activeCues?.[0];
    if (cue) caption.replaceChildren(cue.getCueAsHTML());
  });
  // Loads the captions only once the video is wanted; "hidden" means read by this script, not drawn over the picture.
  player.addEventListener('play', () => { if (track.mode === 'disabled') track.mode = 'hidden'; }, { once: true });
});
