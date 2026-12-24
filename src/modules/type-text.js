// Prints an element's text character by character. The full text stays in the
// element throughout, so layout never shifts and screen readers see it whole.
// Calling it again on the same element replaces the run in progress.
const runs = new WeakMap();

export function typeText(el, msPerChar) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const text = el.textContent;
  const typed = document.createTextNode('');
  const rest = document.createElement('span');
  rest.style.opacity = '0';
  rest.textContent = text;
  el.replaceChildren(typed, rest);

  const run = Symbol('run');
  runs.set(el, run);
  const start = performance.now();

  function step(now) {
    // Superseded, or the element has been given new text since.
    if (runs.get(el) !== run || !el.contains(rest)) return;
    const count = Math.floor((now - start) / msPerChar);
    if (count >= text.length) {
      el.textContent = text;
      return;
    }
    typed.data = text.slice(0, count);
    rest.textContent = text.slice(count);
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
