// The door between rooms. Opening an entry from the list plays it once; any key
// or tap skips it, and the entry is already on the page underneath.

const PLACES = [
  // Ids first, for places a date can't tell apart.
  { door: 'bulkhead', ids: /revelations-2012|gaiden|dead-aim|liberty/ },
  { door: 'plank', ids: /resident-evil-4-|village|shadows-of-rose|heavenly-island|marhawa/ },
  { door: 'mansion', ids: /resident-evil-zero|hd-remaster|umbrella-conspiracy|biohazard-2017|umbrella-chronicles/ },
  { door: 'station', from: '1998-08', to: '1998-10-99' },
  { door: 'mansion', from: '0', to: '1998-07-99' }
];

export function doorFor(entry) {
  const date = entry.loreDate ?? '';
  return PLACES.find(p => (p.ids ? p.ids.test(entry.id) : date >= p.from && date <= p.to))?.door ?? 'lab';
}

const panel = (x, y, w, h) => `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#0007"/>
  <path d="M${x} ${y + h}V${y}H${x + w}" fill="none" stroke="#000a" stroke-width="4"/>
  <path d="M${x + w} ${y}V${y + h}H${x}" fill="none" stroke="#fff2" stroke-width="3"/>
  <rect x="${x + 16}" y="${y + 16}" width="${w - 32}" height="${h - 32}" fill="url(#face)"/>
  <path d="M${x + 16} ${y + h - 16}V${y + 16}H${x + w - 16}" fill="none" stroke="#fff3" stroke-width="2"/>
  <path d="M${x + w - 16} ${y + 16}V${y + h - 16}H${x + 16}" fill="none" stroke="#0008" stroke-width="3"/>`;

const knob = (x, y) => `
  <rect x="${x - 13}" y="${y - 42}" width="26" height="100" rx="4" fill="#5d4520"/>
  <rect x="${x - 13}" y="${y - 42}" width="26" height="100" rx="4" fill="none" stroke="#d9b36a" stroke-opacity=".5"/>
  <path d="M${x} ${y + 30}a5 5 0 1 1 .1 0l3 14h-6z" fill="#120c05"/>
  <circle cx="${x}" cy="${y}" r="16" fill="url(#brass)"/>`;

const rivets = (points) => points.map(([x, y]) =>
  `<circle cx="${x}" cy="${y}" r="5" fill="#0008"/><circle cx="${x - 1}" cy="${y - 1.5}" r="3.6" fill="#fff3"/>`).join('');

const DOORS = {
  mansion: {
    face: ['#5a2f1a', '#3a1c0f'],
    art: () => panel(34, 40, 104, 236) + panel(162, 40, 104, 236) + panel(34, 316, 232, 74) +
      panel(34, 430, 104, 170) + panel(162, 430, 104, 170) + knob(276, 352)
  },
  station: {
    face: ['#39463d', '#222c26'],
    art: () => `
      <rect x="50" y="52" width="200" height="232" fill="#0009"/>
      <rect x="58" y="60" width="184" height="216" fill="url(#glass)"/>
      <path d="M58 132H242M58 204H242M119 60V276M181 60V276" stroke="#1a221d" stroke-width="7"/>
      <path d="M70 262 206 66" stroke="#fff" stroke-opacity=".12" stroke-width="20"/>
      ${panel(50, 418, 200, 180)}
      <rect x="30" y="336" width="240" height="26" rx="4" fill="url(#brass)"/>
      <rect x="30" y="354" width="240" height="8" fill="#0006"/>`
  },
  plank: {
    face: ['#4a3a29', '#2c2117'],
    art: () => `
      <path d="M60 0V640M121 0V640M179 0V640M240 0V640" stroke="#0b0805" stroke-width="5"/>
      <path d="M63.500 0V640M124.500 0V640M182.500 0V640M243.500 0V640" stroke="#fff" stroke-opacity=".08" stroke-width="2"/>
      <path d="M20 90q12 120-2 240M90 30q10 200-4 320M150 210q-12 190 4 360M210 60q8 160-6 260M268 260q-9 150 2 330M96 440q8 90 0 170" stroke="#000" stroke-opacity=".4" stroke-width="2" fill="none"/>
      ${[96, 500].map(y => `<path d="M0 ${y}H250l22 20-22 20H0z" fill="#17181a" stroke="#fff" stroke-opacity=".14"/>${rivets([[28, y + 20], [90, y + 20], [150, y + 20], [210, y + 20]])}`).join('')}
      <circle cx="262" cy="336" r="24" fill="none" stroke="#0a0a0b" stroke-width="13"/>
      <circle cx="262" cy="336" r="24" fill="none" stroke="#4d5054" stroke-width="7"/>
      <circle cx="262" cy="310" r="9" fill="#33363a"/>`
  },
  bulkhead: {
    face: ['#56625f', '#323b3a'],
    art: () => `
      <rect x="20" y="20" width="260" height="600" rx="60" fill="none" stroke="#0007" stroke-width="7"/>
      <rect x="24" y="24" width="252" height="592" rx="56" fill="none" stroke="#fff2" stroke-width="2"/>
      ${rivets([[44, 110], [44, 220], [44, 420], [44, 530], [256, 110], [256, 220], [256, 420], [256, 530], [110, 38], [190, 38], [110, 602], [190, 602]])}
      <circle cx="150" cy="146" r="50" fill="#1b2120"/><circle cx="150" cy="146" r="37" fill="url(#glass)"/>
      <g fill="none" stroke-linecap="round"><g stroke="#0008" stroke-width="20"><circle cx="150" cy="352" r="72"/></g>
      <g stroke="#7a2a22" stroke-width="13"><circle cx="150" cy="350" r="72"/><path d="M150 278V422M88 314 212 386M212 314 88 386"/></g></g>
      <circle cx="150" cy="350" r="17" fill="#48150f"/>
      <path d="M60 500q8 60-4 110M232 180q-6 70 4 130" stroke="#7b4a2a" stroke-opacity=".5" stroke-width="9" fill="none"/>`
  },
  lab: {
    face: ['#8b9294', '#555c5f'],
    art: () => `
      <rect x="22" y="22" width="256" height="596" fill="none" stroke="#0006" stroke-width="5"/>
      <rect x="112" y="86" width="76" height="190" fill="#14191b"/><rect x="120" y="94" width="60" height="174" fill="url(#glass)"/>
      <path d="M22 330H278M22 392H278" stroke="#0007" stroke-width="3"/>
      <rect x="22" y="332" width="256" height="58" fill="#c9971f"/>
      <path d="${Array.from({ length: 6 }, (_, i) => `M${22 + i * 40} 390l30-58h18l-30 58z`).join('')}" fill="#17191a"/>
      <rect x="236" y="424" width="26" height="92" rx="4" fill="#25292b"/><rect x="243" y="432" width="12" height="60" rx="3" fill="#aeb5b7"/>
      <circle cx="249" cy="504" r="4" fill="#d5392c"/>
      <path d="M50 440h120M50 456h84M50 472h100" stroke="#0005" stroke-width="5"/>`
  }
};

function leafSvg(kind) {
  const { face, art } = DOORS[kind];
  return `<svg viewBox="0 0 300 640" preserveAspectRatio="none">
    <defs>
      <linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${face[0]}"/><stop offset="1" stop-color="${face[1]}"/></linearGradient>
      <radialGradient id="brass" cx=".35" cy=".3" r=".8"><stop stop-color="#f3d792"/><stop offset=".5" stop-color="#b08439"/><stop offset="1" stop-color="#4d3512"/></radialGradient>
      <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#93a59a" stop-opacity=".5"/><stop offset="1" stop-color="#2a3a35"/></linearGradient>
      <radialGradient id="light" cx=".5" cy=".42" r=".75"><stop stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>
    </defs>
    <rect width="300" height="640" fill="url(#face)"/>${art()}
    <rect width="300" height="640" fill="url(#light)"/></svg>`;
}

export function openDoor(entry) {
  const kind = doorFor(entry);
  const scene = document.createElement('div');
  scene.className = 'door-scene';
  scene.dataset.door = kind;
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = `<div class="door-camera"><div class="door-frame"></div>
    <div class="door-leaf">${leafSvg(kind)}<div class="door-edge"></div><div class="door-shade"></div></div></div>`;
  document.body.append(scene);

  const part = cls => scene.querySelector(cls);
  const ease = 'cubic-bezier(.45,.05,.35,1)';
  const parts = [
    part('.door-leaf').animate(
      [{ transform: 'rotateY(0)' }, { transform: 'rotateY(0)', offset: 0.18, easing: ease }, { transform: 'rotateY(86deg)' }],
      { duration: 1050, fill: 'both' }),
    part('.door-shade').animate([{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 0.6 }], { duration: 1050, fill: 'both' }),
    part('.door-camera').animate(
      [{ transform: 'translateZ(0)' }, { transform: 'translateZ(60px)', offset: 0.35, easing: 'cubic-bezier(.5,0,.8,.6)' }, { transform: 'translateZ(820px)' }],
      { duration: 1250, fill: 'both' }),
    scene.animate([{ opacity: 1 }, { opacity: 1, offset: 0.76 }, { opacity: 0 }], { duration: 1300, fill: 'both' })
  ];

  const close = () => {
    removeEventListener('keydown', skipKey, true);
    parts.forEach(a => a.cancel());
    scene.remove();
  };
  // The input that skips the door must not also act on the page behind it.
  const skipKey = (e) => {
    close();
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
  };
  addEventListener('keydown', skipKey, true);
  // A press hides the door at once, but the scene stays to catch the click.
  scene.addEventListener('pointerdown', () => {
    parts.forEach(a => a.cancel());
    scene.style.opacity = '0';
  });
  scene.addEventListener('click', close);
  scene.addEventListener('pointercancel', close);
  parts.at(-1).finished.then(close, () => {});
  // Timers still run in a background tab, where animations may not finish.
  setTimeout(close, 1800);
  return { close };
}
