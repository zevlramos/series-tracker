// Resident Evil's behavior on the home page. Decoration only: the panel works
// the same with this file deleted (ADR-0017).
import { typeText } from '../../src/modules/type-text.js';
import { onLeave } from '../../src/modules/leave-transition.js';

const DOOR_MS = 1500;

export function enhance(panel) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  panel.querySelector('.art-scene').innerHTML = `
    <div class="re-window lower"></div>
    <div class="re-window upper"><div class="re-figure"></div></div>
    <div class="re-lightning"></div>`;

  if (matchMedia('(hover: hover)').matches) addTorch(panel, calm);

  panel.addEventListener('panel:select', () => {
    // No two prints land at quite the same angle.
    const tilt = (Math.random() * 5 - 2.5).toFixed(1);
    panel.querySelector('.cover').style.setProperty('--tilt', `${tilt}deg`);
    if (!calm) typeText(panel.querySelector('.detail-title a'), 11);
  });

  for (const link of panel.querySelectorAll('a')) onLeave(link, openDoor);
}

// The desk goes dark and the pointer carries the light, lagging a little the
// way a hand-held torch does.
function addTorch(panel, calm) {
  const torch = document.createElement('div');
  torch.className = 're-torch';
  panel.appendChild(torch);

  let x = 0, y = 0, targetX = 0, targetY = 0, frame = 0;

  function follow() {
    x += (targetX - x) * 0.18;
    y += (targetY - y) * 0.18;
    torch.style.transform = `translate(${x}px, ${y}px)`;
    const settled = Math.abs(targetX - x) + Math.abs(targetY - y) < 0.5;
    frame = settled ? 0 : requestAnimationFrame(follow);
  }

  panel.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const box = panel.getBoundingClientRect();
    targetX = e.clientX - box.left;
    targetY = e.clientY - box.top;
    if (calm || !torch.classList.contains('on')) {
      x = targetX;
      y = targetY;
      torch.classList.add('on');
    }
    frame ||= requestAnimationFrame(follow);
  });
  panel.addEventListener('pointerleave', () => torch.classList.remove('on'));
}

// The door between rooms.
function openDoor() {
  const layer = document.createElement('div');
  layer.className = 're-door';
  layer.innerHTML = `
    <div class="re-door-frame">
      <div class="re-door-leaf"><div class="re-door-handle"></div></div>
    </div>`;
  document.body.appendChild(layer);
  return { layer, finished: new Promise(resolve => setTimeout(resolve, DOOR_MS)) };
}
