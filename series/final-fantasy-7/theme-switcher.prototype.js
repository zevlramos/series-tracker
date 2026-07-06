// PROTOTYPE — theme-series pitch switcher. Delete when the winner ships.
import { themeToCssVars } from '../../src/modules/theme-mapper.js';

const VARIANTS = [
  { key: 'a', name: 'Under the Plate' },
  { key: 'b', name: 'Lifestream' },
  { key: 'c', name: 'Menu Screen, 1997' },
];

const params = new URLSearchParams(location.search);
const idx = Math.max(0, VARIANTS.findIndex(v => v.key === params.get('variant')));
const current = VARIANTS[idx];

// Surface layer: this variant's css, loaded after style.css and any base theme.css.
const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = `theme.${current.key}.css`;
document.head.appendChild(link);

// Token layer: initShell writes the base theme.json vars exactly once at
// startup and never again, so variant tokens only need to win once, after them.
const variantTheme = await fetch(`theme.${current.key}.json`)
  .then(r => (r.ok ? r.json() : null)).catch(() => null);
const variantVars = variantTheme ? Object.entries(themeToCssVars(variantTheme)) : [];
function applyTokens() {
  for (const [prop, value] of variantVars) {
    document.documentElement.style.setProperty(prop, value);
  }
}
// Covers both orders: first render already happened during our fetch, or is
// still coming (the once-listener fires after initShell's base vars land).
document.addEventListener('shell:render', applyTokens, { once: true });
applyTokens();

// Frame knob: this Series has no base theme.json yet, so initShell never sees
// a frame value during the pitch — replicate its one line here per variant.
if (variantTheme?.frame === 'pinned') {
  document.documentElement.classList.add('frame-pinned');
} else {
  document.documentElement.classList.remove('frame-pinned');
}

// Behavior layer: the variant's theme.js, if the thesis has one.
import(`./theme.${current.key}.js`).catch(() => {});

// Floating switcher bar — obviously not part of the design being judged.
const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);' +
  'z-index:9999;display:flex;gap:12px;align-items:center;padding:8px 16px;' +
  'background:#111;color:#fff;border-radius:999px;font:14px system-ui;' +
  'box-shadow:0 4px 16px rgba(0,0,0,.4)';
bar.innerHTML = `<button id="pv-prev">←</button>` +
  `<span>${current.key.toUpperCase()} — ${current.name}</span>` +
  `<button id="pv-next">→</button>`;
document.body.appendChild(bar);

function go(delta) {
  const next = VARIANTS[(idx + delta + VARIANTS.length) % VARIANTS.length];
  params.set('variant', next.key);
  location.search = params.toString(); // full reload: honest render incl. that variant's theme.js
}
bar.querySelector('#pv-prev').addEventListener('click', () => go(-1));
bar.querySelector('#pv-next').addEventListener('click', () => go(1));
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') go(-1);
  if (e.key === 'ArrowRight') go(1);
});
