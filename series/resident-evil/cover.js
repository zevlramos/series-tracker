import { reducedMotion } from '../../src/modules/reduced-motion.js';

// The cover as an object you can pick up: drag to turn it, or press the button
// to see the back.

const DEPTH = { game: 24, film: 22, show: 30, novel: 38, comic: 8, audio: 16, stagePlay: 6 };
const REST = 24;
const TILT = 4;

// Steam's store banner is a wide strip. The same folder usually holds the
// upright box art, so that is tried first.
export function coverSources(src) {
  if (!src) return [];
  const steam = src.match(/^https:\/\/cdn\.cloudflare\.steamstatic\.com\/steam\/apps\/(\d+)\/header\.jpg$/);
  return steam ? [`https://cdn.cloudflare.steamstatic.com/steam/apps/${steam[1]}/library_600x900.jpg`, src] : [src];
}

export function createCover({ src, medium, label, back, done }) {
  const el = document.createElement('div');
  el.className = `cover${done ? ' is-done' : ''}`;
  el.innerHTML = `
    <div class="cover-stage">
      <div class="cover-box">
        <div class="face face-back"></div>
        <div class="face face-spine"><span></span></div>
        <div class="face face-edge"></div>
        <div class="face face-top"></div><div class="face face-bottom"></div>
        <div class="face face-front"><span class="cover-label"></span><i class="cover-sheen"></i></div>
      </div>
    </div>
    <button class="cover-turn" type="button">Turn over</button>`;
  const stage = el.querySelector('.cover-stage');
  const box = el.querySelector('.cover-box');
  const front = el.querySelector('.face-front');
  const button = el.querySelector('.cover-turn');
  el.querySelector('.cover-label').textContent = label;
  el.querySelector('.face-spine span').textContent = label;
  el.querySelector('.face-back').append(back);
  box.dataset.medium = medium;
  box.style.setProperty('--d', `${DEPTH[medium] ?? 20}px`);

  let ry = REST;
  let rx = TILT;
  let toY = REST;
  let velocity = 0;
  let frame = 0;
  let drag = null;

  function shape(ratio) {
    // Same visual area whatever the format, within the stage.
    const max = Math.min(stage.clientWidth * 0.84 || 280, 320);
    const maxH = (stage.clientHeight || 420) * 0.92;
    const area = max * max * 1.35;
    let w = Math.min(max, Math.sqrt(area * ratio));
    if (w / ratio > maxH) w = maxH * ratio;
    box.style.setProperty('--w', `${Math.round(w)}px`);
    box.style.setProperty('--h', `${Math.round(w / ratio)}px`);
  }

  function paint() {
    box.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    const facing = Math.cos(ry * Math.PI / 180);
    box.style.setProperty('--dim', (0.62 * (1 - Math.abs(facing))).toFixed(3));
    box.style.setProperty('--sheen', `${(ry * 2.4 + 50).toFixed(1)}%`);
  }

  function step() {
    if (!drag) {
      velocity = (velocity + (toY - ry) * 0.022) * 0.84;
      ry += velocity;
      rx += (TILT - rx) * 0.1;
    }
    paint();
    const still = !drag && Math.abs(toY - ry) < 0.05 && Math.abs(velocity) < 0.02 && Math.abs(TILT - rx) < 0.05;
    frame = still || !el.isConnected ? 0 : requestAnimationFrame(step);
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(step); };

  // Rest angles repeat every half turn: front at REST, back at REST + 180.
  const turns = () => Math.round((toY - REST) / 180);
  function settle(half) {
    toY = REST + half * 180;
    if (reducedMotion()) { ry = toY; rx = TILT; }
    button.textContent = half % 2 ? 'See the front' : 'Turn over';
    wake();
  }

  button.addEventListener('click', () => settle(turns() + 1));

  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    velocity = 0;
    stage.setPointerCapture(e.pointerId);
    wake();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    velocity = dx * 0.55;
    ry += velocity;
    rx = Math.max(-38, Math.min(38, rx - (e.clientY - drag.y) * 0.35));
    drag.moved += Math.abs(dx);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  const drop = (e) => {
    if (!drag) return;
    const tapped = drag.moved < 4 && e.type === 'pointerup';
    drag = null;
    // A flick carries on to the face it was heading for.
    if (tapped) settle(turns() + 1);
    else settle(Math.round((ry + velocity * 7 - REST) / 180));
  };
  stage.addEventListener('pointerup', drop);
  stage.addEventListener('pointercancel', drop);

  const sources = coverSources(src);
  function tryNext() {
    const next = sources.shift();
    if (!next) return;
    const img = new Image();
    img.className = 'entry-cover-img';
    img.alt = '';
    img.draggable = false;
    img.onload = () => {
      front.classList.add('has-cover');
      front.prepend(img);
      box.style.setProperty('--art', `url("${next.replace(/["\\\n]/g, '\\$&')}")`);
      shape(Math.max(0.55, Math.min(2.2, img.naturalWidth / img.naturalHeight)));
    };
    img.onerror = tryNext;
    img.src = next;
  }

  return {
    el,
    // `from` is the side the object swings in from.
    enter(from) {
      shape(medium === 'audio' ? 1 : 0.7);
      if (from && !reducedMotion()) {
        ry = REST + from * 130;
        rx = 14;
      }
      paint();
      tryNext();
      wake();
    }
  };
}
