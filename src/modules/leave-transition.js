const LONGEST_MS = 1500;

// Plays a short animation before any link in `panel` is followed. `build()`
// returns the full-screen layer to show, and `ms` is how long it runs. Modified
// clicks (new tab, new window) and reduced motion go straight to the browser.
export function onLeave(panel, build, ms) {
  panel.addEventListener('click', async (e) => {
    const link = e.target.closest('a');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let layer;
    try {
      layer = build();
    } catch (err) {
      console.warn('leave transition:', err);
      return; // the browser follows the link as usual
    }
    e.preventDefault();
    document.body.appendChild(layer);
    // Coming back with the browser's Back button restores this page as it was
    // left, so take the animation off again.
    window.addEventListener('pageshow', () => layer.remove(), { once: true });
    await new Promise((resolve) => {
      setTimeout(resolve, Math.min(ms, LONGEST_MS));
      layer.addEventListener('pointerdown', resolve, { once: true });
      window.addEventListener('keydown', resolve, { once: true });
    });
    location.href = link.href;
  });
}
