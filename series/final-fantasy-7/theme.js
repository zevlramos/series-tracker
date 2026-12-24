// Final Fantasy 7 behaviour on top of the Shell (ADR-0017): the list cursor,
// the portrait window, the typed dialogue box, menu sounds and Config.
// Deleting this file leaves a complete, navigable page.

const app = document.getElementById('app');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// A handler that fails costs its decoration, never the page (ADR-0017).
const guarded = (fn) => (...args) => {
  try {
    return fn(...args);
  } catch (err) {
    console.warn('theme.js:', err);
  }
};
const listen = (target, type, fn) => target.addEventListener(type, guarded(fn));

// ---- Saved settings ------------------------------------------------------

const STORE_KEY = 'ff7-config';
const CORNERS = [
  ['ul', 'Upper left'],
  ['ur', 'Upper right'],
  ['ll', 'Lower left'],
  ['lr', 'Lower right'],
];
const PRESETS = {
  'Original': { ul: [0, 88, 176], ur: [0, 0, 80], ll: [0, 0, 128], lr: [0, 0, 32] },
  'Mako': { ul: [0, 122, 92], ur: [0, 44, 40], ll: [0, 74, 66], lr: [0, 16, 20] },
  'Shinra': { ul: [150, 16, 22], ur: [60, 0, 8], ll: [84, 4, 12], lr: [18, 0, 4] },
  'Gold Saucer': { ul: [146, 86, 8], ur: [92, 8, 70], ll: [104, 34, 20], lr: [36, 0, 40] },
};
const CHANNELS = ['Red', 'Green', 'Blue'];
const CHANNEL_MAX = 176;

const isColour = (c) => Array.isArray(c) && c.length === 3 &&
  c.every((n) => Number.isInteger(n) && n >= 0 && n <= CHANNEL_MAX);

const config = loadConfig();

function loadConfig() {
  const fresh = { sound: false, window: structuredClone(PRESETS.Original) };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    fresh.sound = saved?.sound === true;
    if (CORNERS.every(([key]) => isColour(saved?.window?.[key]))) fresh.window = saved.window;
  } catch { /* unreadable or blocked storage: use the defaults */ }
  return fresh;
}

function saveConfig() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(config));
  } catch { /* storage blocked: the change lasts for this visit */ }
}

function applyWindowColour() {
  for (const [key] of CORNERS) {
    document.documentElement.style.setProperty(`--win-${key}`, config.window[key].join(' '));
  }
}

// ---- Sound (off until turned on in Config) -------------------------------

const TONES = {
  move: [[1568, 0, 0.035]],
  confirm: [[1175, 0, 0.05], [1760, 0.05, 0.09]],
  cancel: [[880, 0, 0.05], [587, 0.05, 0.08]],
};
let audio = null;

function play(name) {
  if (!config.sound) return;
  try {
    audio ??= new AudioContext();
    audio.resume();
    for (const [frequency, delay, length] of TONES[name]) {
      const start = audio.currentTime + delay;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.type = 'triangle';
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + length);
    }
  } catch { /* no audio available */ }
}

// ---- The cursor ----------------------------------------------------------

let rememberedId = null;
const preview = buildPreview();

const rows = () => [...app.querySelectorAll('.toc-entry')];

function setCursor(row, { silent = false } = {}) {
  if (!row || row.classList.contains('cursor')) return;
  app.querySelector('.toc-entry.cursor')?.classList.remove('cursor');
  row.classList.add('cursor');
  rememberedId = row.dataset.entryId;
  showPreview(row);
  if (!silent) play('move');
}

function restoreCursor() {
  const all = rows();
  setCursor(all.find((row) => row.dataset.entryId === rememberedId) ?? all[0], { silent: true });
}

// Mouse only: a finger lands on a row to scroll as often as to choose it.
// Browsers also send a motionless move when the list scrolls under a resting
// mouse, which must not steal the cursor from the arrow keys.
listen(app, 'pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY)) return;
  const row = e.target.closest('.toc-entry');
  if (!row || row.classList.contains('cursor')) return;
  setCursor(row);
  // Focus on a row follows the hand, so Enter opens the row it points at.
  if (document.activeElement.closest('.toc-entry')) row.querySelector('a')?.focus({ preventScroll: true });
});
listen(app, 'focusin', (e) => setCursor(e.target.closest('.toc-entry'), { silent: true }));

listen(app, 'click', (e) => {
  if (e.target.closest('.jump-menu-toggle')) play('confirm');
  // Tapping a dialogue box finishes the line.
  e.target.closest('.entry-reason')?.classList.add('typed');
});

listen(document, 'keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (document.querySelector('dialog[open], :popover-open')) return;
  const inPlay = e.target === document.body || e.target.closest?.('.viewport, .sort-bar');
  if (!inPlay) return;

  const all = rows();
  if (!all.length) return;
  const at = all.findIndex((row) => row.classList.contains('cursor'));
  if (e.key === 'Enter' && e.target === document.body) {
    all[at]?.querySelector('a')?.click();
    return;
  }
  const to = {
    ArrowDown: (at + 1) % all.length,
    ArrowUp: (at - 1 + all.length) % all.length,
    Home: 0,
    End: all.length - 1,
  }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  setCursor(all[to]);
  all[to].querySelector('a')?.focus({ preventScroll: true });
  all[to].scrollIntoView({ block: 'nearest' });
});

// ---- Portrait window -----------------------------------------------------

function buildPreview() {
  const el = document.createElement('aside');
  el.className = 'ff7-preview';
  // Repeats what the row and its page already say.
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="ff7-preview-art"></div><dl></dl>';
  return el;
}

// Covers load only when the window is on screen and the hand has settled, so
// a sweep down the list doesn't fetch every one.
const wide = matchMedia('(min-width: 861px)');
let coverTimer = 0;
listen(wide, 'change', () => {
  const row = app.querySelector('.toc-entry.cursor');
  if (row) showPreview(row);
});

function showPreview(row) {
  clearTimeout(coverTimer);
  if (!wide.matches) return;
  coverTimer = setTimeout(guarded(showCover), 80, row);
  const { medium, releaseDate, loreDate } = row.dataset;
  preview.dataset.medium = medium ?? '';

  const facts = [['Released', releaseDate], ['Set in', loreDate, 'ff7-lore-date']];
  preview.querySelector('dl').replaceChildren(...facts.filter(([, value]) => value).flatMap(([label, value, className = '']) => {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    dd.className = className;
    return [dt, dd];
  }));
}

function showCover(row) {
  const { cover } = row.dataset;
  const orb = document.createElement('div');
  orb.className = 'ff7-orb';
  const art = preview.querySelector('.ff7-preview-art');
  if (cover) {
    const img = document.createElement('img');
    img.alt = '';
    listen(img, 'error', () => img.replaceWith(orb));
    img.src = cover;
    art.replaceChildren(img);
  } else {
    art.replaceChildren(orb);
  }
}

// ---- Dialogue box --------------------------------------------------------

function typeReason() {
  const reason = app.querySelector('.entry-reason');
  if (!reason || reducedMotion.matches) return;
  const text = reason.textContent;

  // Whole words stay unbreakable so splitting letters can't change the wrap,
  // and screen readers get the untouched sentence.
  const spoken = document.createElement('span');
  spoken.className = 'ff7-sr';
  spoken.append(...reason.childNodes); // moved, not replaced: the text is the Shell's
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  let i = 0;
  for (const part of text.split(/(\s+)/)) {
    if (!part.trim()) {
      shown.append(part);
      i += 1;
      continue;
    }
    const word = document.createElement('span');
    word.style.whiteSpace = 'nowrap';
    for (const char of part) {
      const letter = document.createElement('span');
      letter.className = 'ff7-char';
      letter.style.setProperty('--i', i++);
      letter.textContent = char;
      word.append(letter);
    }
    shown.append(word);
  }
  reason.append(spoken, shown);
}

// ---- Config --------------------------------------------------------------

function buildConfig() {
  const dialog = document.createElement('dialog');
  dialog.className = 'ff7-config';
  dialog.setAttribute('aria-labelledby', 'ff7-config-title');
  dialog.innerHTML = `
    <h2 id="ff7-config-title">Config</h2>
    <h3>Window color</h3>
    <div class="ff7-config-row" data-group="presets"></div>
    <div class="ff7-corners"></div>
    <div data-group="channels"></div>
    <h3>Sound</h3>
    <div class="ff7-config-row" data-group="sound"></div>
    <div class="ff7-config-row ff7-config-end"><button type="button" data-close>Close</button></div>
  `;

  let corner = 'ul';
  const button = (label, onClick) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = label;
    listen(el, 'click', () => {
      onClick();
      applyWindowColour();
      saveConfig();
      sync();
      play('confirm');
    });
    return el;
  };

  const presets = Object.entries(PRESETS).map(([name, colours]) =>
    [button(name, () => { config.window = structuredClone(colours); }), colours]);
  const corners = CORNERS.map(([key, label]) => [button(label, () => { corner = key; }), key]);
  const sounds = [['Off', false], ['On', true]].map(([label, on]) =>
    [button(label, () => { config.sound = on; }), on]);

  const channels = CHANNELS.map((name, i) => {
    const label = document.createElement('label');
    label.innerHTML = `<span>${name}</span><input type="range" min="0" max="${CHANNEL_MAX}"><output></output>`;
    const input = label.querySelector('input');
    listen(input, 'input', () => {
      config.window[corner][i] = Number(input.value);
      applyWindowColour();
      sync();
    });
    listen(input, 'change', saveConfig);
    return [label, input, label.querySelector('output')];
  });

  dialog.querySelector('[data-group="presets"]').append(...presets.map(([el]) => el));
  dialog.querySelector('.ff7-corners').append(...corners.map(([el]) => el));
  dialog.querySelector('[data-group="channels"]').append(...channels.map(([el]) => el));
  dialog.querySelector('[data-group="sound"]').append(...sounds.map(([el]) => el));

  function sync() {
    const current = JSON.stringify(config.window);
    for (const [el, colours] of presets) el.setAttribute('aria-pressed', JSON.stringify(colours) === current);
    for (const [el, key] of corners) el.setAttribute('aria-pressed', key === corner);
    for (const [el, on] of sounds) el.setAttribute('aria-pressed', on === config.sound);
    channels.forEach(([, input, output], i) => {
      input.value = config.window[corner][i];
      output.textContent = config.window[corner][i];
    });
  }
  sync();

  listen(dialog.querySelector('[data-close]'), 'click', () => dialog.close());
  listen(dialog, 'click', (e) => { if (e.target === dialog) dialog.close(); });
  listen(dialog, 'close', () => play('cancel'));
  return dialog;
}

function addConfig() {
  const bar = app.querySelector('.sort-bar');
  if (!bar) return;
  const dialog = buildConfig();
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'ff7-config-open';
  open.textContent = 'Config';
  listen(open, 'click', () => {
    dialog.showModal();
    play('confirm');
  });
  bar.append(open);
  document.body.append(dialog);
}

// ---- Start ---------------------------------------------------------------

let lastMode = null;

const onRender = guarded(({ detail } = {}) => {
  if (detail) {
    if (detail.mode === 'page') rememberedId = detail.entryId;
    else if (lastMode === 'toc') rememberedId = null; // new order, start at the top
    if (lastMode) play(detail.mode === 'toc' && lastMode === 'page' ? 'cancel' : 'confirm');
  }
  lastMode = app.dataset.view;
  if (!preview.isConnected) {
    app.append(preview);
    addConfig();
  }
  restoreCursor();
  typeReason();
});

applyWindowColour();
app.addEventListener('shell:render', onRender);
// The Shell may have rendered before this module ran.
if (app.querySelector('.viewport')?.childElementCount) onRender();
