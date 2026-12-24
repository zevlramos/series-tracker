import { reducedMotion } from '../../src/modules/reduced-motion.js';
import { countDone, verbFor } from '../../src/modules/status.js';
import { planFloors, pointAt, weightOf } from './floorplan.js';

const NS = 'http://www.w3.org/2000/svg';
const PAD = 4;

const svg = (tag, attrs = {}, cls) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (cls) el.setAttribute('class', cls);
  return el;
};

// The map: red rooms still have something in them, blue rooms are cleared. The
// marker walks from door to door to whichever room it is sent to.
export function createMap(host, { onPreview }) {
  const root = svg('svg', { 'aria-hidden': 'true' }, 'plan');
  const layers = Object.fromEntries(['shell', 'rooms', 'links', 'labels', 'over'].map(name => {
    const g = svg('g', {}, `plan-${name}`);
    root.append(g);
    return [name, g];
  }));
  const objective = svg('rect', {}, 'plan-objective');
  const marker = svg('g', {}, 'plan-marker');
  marker.append(svg('circle', { r: 11 }, 'plan-marker-glow'), svg('path', { d: 'M0-8 6.5 7 0 3.6-6.5 7Z' }));
  layers.over.append(objective, marker);
  host.append(root);

  const rooms = new Map();
  let plan = null;
  let near;
  let model = null;
  let at = 0;
  let target = 0;
  let frame = 0;
  let heading = 90;
  let visible = true;
  let drawn = '';
  let standalone = false;

  // Beside the list the map repeats it, so it is hidden from assistive tech and
  // Tab. As a sheet it covers the list, and has to stand on its own.
  function setStandalone(next) {
    if (next === standalone) return;
    standalone = next;
    if (next) root.removeAttribute('aria-hidden');
    else root.setAttribute('aria-hidden', 'true');
    for (const { id } of model?.entries ?? []) {
      const a = rooms.get(id);
      a?.setAttribute('tabindex', next ? 0 : -1);
      if (a && next) layers.rooms.append(a); // Tab follows the current order
    }
  }

  function roomFor(entry) {
    let a = rooms.get(entry.id);
    if (!a) {
      a = svg('a', { tabindex: -1 }, 'room');
      a.append(svg('rect'), svg('text'));
      a.addEventListener('pointerenter', () => onPreview(entry.id));
      a.addEventListener('pointerleave', () => onPreview(null));
      rooms.set(entry.id, a);
      layers.rooms.append(a);
    }
    return a;
  }

  function layout() {
    const { clientWidth, clientHeight } = host;
    if (!model || !visible || !clientWidth || !clientHeight) return;
    const drawing = `${model.order} ${clientWidth} ${clientHeight}`;
    if (drawing === drawn) return;
    // Rooms glide to a new order, but follow a resize at once.
    root.classList.toggle('is-resizing', drawn.startsWith(`${model.order} `));
    drawn = drawing;
    plan = planFloors(
      model.sections.map(s => ({
        rooms: s.entries.map(e => ({ id: e.id, weight: weightOf(e) }))
      })),
      clientWidth - PAD * 2,
      clientHeight - PAD * 2
    );
    root.setAttribute('viewBox', `${-PAD} ${-PAD} ${clientWidth} ${clientHeight}`);

    layers.shell.replaceChildren();
    layers.labels.replaceChildren();
    layers.links.replaceChildren();

    plan.rooms.forEach((r, i) => {
      const entry = model.entries[i];
      const a = roomFor(entry);
      a.setAttribute('href', model.href(entry.id));
      a.setAttribute('aria-label', `${i + 1}. ${entry.title}, ${verbFor(entry.medium, entry.status)}`);
      a.classList.toggle('is-done', Boolean(entry.status));
      a.classList.toggle('is-side', entry.branch !== 'mainline');
      const [rect, text] = a.children;
      Object.assign(rect.style, { x: `${r.x}px`, y: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
      text.textContent = r.w > 15 && r.h > 12 ? i + 1 : '';
      text.style.transform = `translate(${r.x + 5}px, ${r.y + 12}px)`;
      layers.shell.append(svg('rect', { x: r.x, y: r.y, width: r.w, height: r.h }));
      if (entry.id === model.objectiveId) {
        for (const [k, v] of Object.entries({ x: r.x + 1.5, y: r.y + 1.5, width: r.w - 3, height: r.h - 3 })) objective.setAttribute(k, v);
      }
    });
    objective.style.display = model.objectiveId ? '' : 'none';

    for (const l of plan.links) {
      if (l.kind === 'door') {
        const d = l.wall === 'vertical' ? `M${l.x} ${l.y - 5}v10` : `M${l.x - 5} ${l.y}h10`;
        layers.links.append(svg('path', { d }, 'plan-door'));
        continue;
      }
      let d = `M${l.x - 7} ${l.y}V${l.to}M${l.x + 7} ${l.y}V${l.to}`;
      for (let y = l.y + 4; y < l.to - 1; y += 4) d += `M${l.x - 7} ${y}h14`;
      layers.links.append(svg('path', { d }, 'plan-stairs'));
    }

    plan.floors.forEach((f, i) => {
      const s = model.sections[i];
      const end = f.labelSide === 'end';
      const text = svg('text', { x: end ? clientWidth - PAD * 2 : 0, y: f.y + 12, 'text-anchor': end ? 'end' : 'start' });
      const count = svg('tspan', { dx: 8 }, 'plan-count');
      count.textContent = `${countDone(s.entries)}/${s.entries.length}`;
      text.append(s.name, count);
      layers.labels.append(text);
    });
    place();
  }

  function place() {
    if (!plan?.rooms.length) return;
    const p = pointAt(plan, at);
    if (at !== target) heading = target > at ? p.heading : p.heading + 180;
    marker.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${heading})`);
  }

  function step() {
    const gap = target - at;
    // Far rooms are reached in about the same time as near ones.
    at = Math.abs(gap) < 0.01 ? target : at + gap * 0.16;
    place();
    frame = at === target ? 0 : requestAnimationFrame(step);
  }

  new ResizeObserver(layout).observe(host);

  return {
    show(next) {
      model = next;
      layout();
    },
    walkTo(index, { instant = false } = {}) {
      target = index;
      if (instant || !visible || reducedMotion()) at = target;
      if (!frame) frame = requestAnimationFrame(step);
    },
    highlight(id) {
      if (near === rooms.get(id)) return;
      near?.classList.remove('is-near');
      near = rooms.get(id);
      near?.classList.add('is-near');
    },
    setStandalone,
    setVisible(next) {
      visible = next;
      layout();
    }
  };
}
