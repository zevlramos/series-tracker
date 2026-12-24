import { reducedMotion } from '../../src/modules/reduced-motion.js';

// The status screen's heart monitor, reading how much of the series is cleared.

export function conditionFor(done, total) {
  const share = total ? done / total : 0;
  if (share >= 0.66) return { name: 'Fine', key: 'fine', rate: 1 };
  if (share >= 0.33) return { name: 'Caution', key: 'caution', rate: 1.5 };
  return { name: 'Danger', key: 'danger', rate: 2.2 };
}

// One heartbeat over 0..1: small rise, sharp spike, dip, recovery.
function beat(t) {
  const bump = (at, width, height) => height * Math.exp(-(((t - at) / width) ** 2));
  return bump(0.2, 0.035, 0.14) - bump(0.33, 0.013, 0.2) + bump(0.37, 0.015, 1) -
    bump(0.41, 0.016, 0.36) + bump(0.6, 0.05, 0.22);
}

const SWEEP_MS = 2600;
const SWEEPS = 3;

// Sweeps a few times, then holds the trace so nothing moves while reading.
export function runMonitor(canvas, { rate }) {
  const g = canvas.getContext('2d');
  let trace = [];
  let h = 0;
  let start = 0;
  let frame = 0;

  // Everything that depends on size, so a frame only strokes.
  function measure() {
    const w = canvas.clientWidth;
    h = canvas.clientHeight;
    const ratio = devicePixelRatio || 1;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.strokeStyle = g.fillStyle = getComputedStyle(canvas).color;
    g.lineWidth = 1.75;
    g.lineJoin = 'round';
    trace = w ? Array.from({ length: w + 1 }, (_, x) =>
      h * 0.68 - beat((x / w * rate * 1.6) % 1) * h * 0.56) : [];
  }

  function draw(head) {
    const w = trace.length - 1;
    g.clearRect(0, 0, w, h);
    for (let x = 1; x <= w; x++) {
      const behind = head === null ? 0 : (head - x / w + 1) % 1;
      g.globalAlpha = head === null ? 0.9 : Math.max(0.1, 1 - behind * 1.15);
      g.beginPath();
      g.moveTo(x - 1, trace[x - 1]);
      g.lineTo(x, trace[x]);
      g.stroke();
    }
    if (head === null) return;
    g.globalAlpha = 1;
    g.beginPath();
    g.arc(head * w, trace[Math.round(head * w)], 2.4, 0, 7);
    g.fill();
  }

  function tick(now) {
    start ||= now;
    const t = (now - start) / SWEEP_MS;
    const over = t >= SWEEPS || !trace.length;
    if (trace.length) draw(over ? null : t % 1);
    frame = over ? 0 : requestAnimationFrame(tick);
  }

  function play() {
    if (frame || !trace.length || reducedMotion()) return;
    start = 0;
    frame = requestAnimationFrame(tick);
  }

  canvas.parentElement.addEventListener('pointerenter', play);
  let played = false;
  new ResizeObserver(() => {
    measure();
    if (!trace.length) return;
    if (!frame) draw(null);
    if (!played) play();
    played = true;
  }).observe(canvas);
}
