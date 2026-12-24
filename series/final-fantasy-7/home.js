// Final Fantasy 7's behavior on the home page. Decoration only: the panel
// works the same with this file deleted (ADR-0017).
import { typeText } from '../../src/modules/type-text.js';
import { onLeave } from '../../src/modules/leave-transition.js';

const SWIRL_MS = 850;

// Reactor mouths in home-art.svg, in its 960 by 400 coordinates.
const REACTORS = [
  { x: 118, y: 215, size: 1 },
  { x: 250, y: 194, size: 0.65 },
  { x: 712, y: 194, size: 0.65 },
  { x: 842, y: 215, size: 1 },
];

export function enhance(panel) {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const art = panel.querySelector('.panel-art');
    const scene = panel.querySelector('.art-scene');
    const pan = panWithPointer(panel, art, scene);
    const mako = riseMako(scene);
    whileVisible(art, (now) => {
      pan(now);
      mako(now);
    });
  }

  panel.addEventListener('panel:select', () => {
    typeText(panel.querySelector('.detail-title a'), 14);
    typeText(panel.querySelector('.detail-reason'), 6);
  });

  onLeave(panel, swirl, SWIRL_MS);
}

// Runs `draw` every frame, but only while `el` is on screen.
function whileVisible(el, draw) {
  let frame = 0;
  const loop = (now) => {
    draw(now);
    frame = requestAnimationFrame(loop);
  };
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) frame = requestAnimationFrame(loop);
  }).observe(el);
}

// The field camera: the scene slides against the pointer, and drifts slowly
// by itself when there is no pointer to follow.
function panWithPointer(panel, art, scene) {
  let aim = null;
  let at = 0;
  let spare = 0;
  new ResizeObserver(() => {
    spare = (scene.offsetWidth - art.offsetWidth) / 2;
  }).observe(art);
  panel.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const box = panel.getBoundingClientRect();
    aim = 1 - 2 * ((e.clientX - box.left) / box.width);
  });
  panel.addEventListener('pointerleave', () => { aim = null; });

  return (now) => {
    const goal = aim ?? Math.sin(now / 9000);
    at += (goal - at) * 0.04;
    scene.style.transform = `translateX(calc(-50% + ${(at * spare).toFixed(2)}px))`;
  };
}

function riseMako(scene) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ff-mako';
  canvas.width = 960;
  canvas.height = 400;
  scene.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const glow = document.createElement('canvas');
  glow.width = glow.height = 32;
  const g = glow.getContext('2d');
  const shade = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  shade.addColorStop(0, 'rgba(225, 255, 238, 1)');
  shade.addColorStop(0.25, 'rgba(110, 255, 180, 0.7)');
  shade.addColorStop(1, 'rgba(60, 255, 150, 0)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 32, 32);

  const motes = REACTORS.flatMap(reactor => Array.from({ length: 16 }, () => ({
    reactor,
    offset: Math.random(),
    seconds: 3 + Math.random() * 4,
    sway: Math.random() * 6.28,
    spread: (Math.random() - 0.5) * 22,
    size: 4 + Math.random() * 9,
  })));

  return (now) => {
    ctx.clearRect(0, 0, 960, 400);
    ctx.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const life = (now / 1000 / m.seconds + m.offset) % 1;
      const { x, y, size } = m.reactor;
      const px = x + (m.spread * (0.5 + life) + Math.sin(m.sway + life * 5) * 12) * size;
      const py = y - life * 175 * size;
      const d = m.size * size * (1 - life * 0.5);
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.9;
      ctx.drawImage(glow, px - d / 2, py - d / 2, d, d);
    }
    ctx.globalAlpha = 1;
  };
}

// The spin into a battle, made from copies of the page as it looks now.
function swirl() {
  const layer = document.createElement('div');
  layer.className = 'ff-swirl';
  const page = document.getElementById('app').cloneNode(true);
  page.removeAttribute('id');
  page.inert = true;
  // A cloned canvas is blank anyway.
  page.querySelectorAll('canvas').forEach(el => el.remove());
  for (let i = 0; i < 3; i++) {
    const copy = page.cloneNode(true);
    copy.style.top = `${-scrollY}px`;
    copy.style.transformOrigin = `50% ${scrollY + innerHeight / 2}px`;
    copy.style.opacity = 1 - i * 0.35;
    copy.style.animationDelay = `${i * 45}ms`;
    layer.appendChild(copy);
  }
  return layer;
}
