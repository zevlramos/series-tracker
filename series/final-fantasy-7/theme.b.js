// series/final-fantasy-7/theme.b.js — Experiential behavior (ADR-0017).
// Contract: enhance only. The page must work identically with this file deleted.
// shell:render is the ONLY hook — no polling, no Shell-internal imports, no
// navigation interception, no data reads/writes. CSS-first: the ambient glow
// and currents live in theme.b.css; this file only stirs motes on page flips,
// which needs per-render randomized positions CSS cannot express.

const MAX_MOTES = 48;

document.addEventListener('shell:render', () => {
  try {
    stir();
  } catch (err) {
    console.warn('theme.js degraded to CSS-only:', err);
  }
});

function stir() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Own atmosphere layer, appended to <body> — never touches Shell DOM.
  let layer = document.getElementById('lifestream-motes');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'lifestream-motes';
    document.body.appendChild(layer);
  }

  const room = MAX_MOTES - layer.childElementCount;
  const count = Math.min(room, 7 + Math.floor(Math.random() * 6));
  for (let i = 0; i < count; i++) {
    const mote = document.createElement('span');
    mote.className = 'lifestream-mote';
    const size = 3 + Math.random() * 6;
    mote.style.width = size + 'px';
    mote.style.height = size + 'px';
    mote.style.left = (Math.random() * 100).toFixed(2) + 'vw';
    mote.style.animationDuration = (7 + Math.random() * 8).toFixed(2) + 's';
    mote.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's';
    mote.addEventListener('animationend', () => mote.remove());
    layer.appendChild(mote);
  }
}
