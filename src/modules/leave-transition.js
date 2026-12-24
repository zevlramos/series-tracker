// Plays a short animation before following a link. `play(event)` returns the
// element it added and a promise for the end of the animation. Modified clicks
// (new tab, new window) and reduced motion skip straight to the browser.
export function onLeave(link, play) {
  link.addEventListener('click', async (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();

    const { layer, finished } = play(e);
    // Coming back with the browser's Back button restores this page as it was
    // left, so take the animation off again.
    window.addEventListener('pageshow', () => layer.remove(), { once: true });
    const skip = new Promise((resolve) => {
      layer.addEventListener('pointerdown', resolve, { once: true });
      window.addEventListener('keydown', resolve, { once: true });
    });
    await Promise.race([finished, skip]);
    location.href = link.href;
  });
}
