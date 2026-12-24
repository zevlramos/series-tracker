import { parseSeries } from './modules/parse-series.js';
import { resolveImage } from './modules/resolve-image.js';
import { summarizeProgress } from './modules/series-progress.js';
import { verbFor } from './modules/status.js';
import { mediumLabel } from './modules/medium-label.js';
import { themeToCssVars } from './modules/theme-mapper.js';
import { esc } from './modules/escape.js';
import { validateTheme } from '../pipeline/validate-theme.js';

// A slow font host must not hold the page back.
const SKIN_TIMEOUT_MS = 1500;
// Sweeping across the marks should not request every cover on the way.
const COVER_DELAY_MS = 120;
// How long the previous cover stands in for a slow one.
const COVER_WAIT_MS = 400;
// Marks the pointer only passes over are not shown.
const POINTER_SETTLE_MS = 60;

export async function initLanding(root) {
  root.classList.add('landing');
  root.innerHTML = '<p class="loading">Loading…</p>';

  try {
    const seriesList = JSON.parse(await fetchText('series.json'));
    const panels = await Promise.all(seriesList.map(buildPanel));

    root.innerHTML = '<header class="landing-header"><h1>Series Tracker</h1></header>';

    if (panels.length === 0) {
      root.insertAdjacentHTML('beforeend', '<p class="landing-empty">No series registered yet.</p>');
      return;
    }

    const main = document.createElement('main');
    main.className = 'landing-panels';
    main.append(...panels);
    root.appendChild(main);
    panels.forEach(startPanel);
  } catch (err) {
    root.innerHTML = `<div class="error"><h2>Failed to load series index</h2><p>${esc(err.message)}</p></div>`;
  }
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

// One failing Series only loses its own details; its panel still links through.
async function buildPanel({ slug, name }) {
  const base = `series/${encodeURIComponent(slug)}`;
  const [summary, theme] = await Promise.all([
    loadSummary(base).catch((err) => {
      console.warn(`Could not load ${slug}:`, err.message);
      return null;
    }),
    loadTheme(base).catch(() => null),
    loadSkin(`${base}/home.css`),
  ]);

  const panel = document.createElement('section');
  panel.className = 'panel';
  panel.dataset.series = slug;
  panel.setAttribute('aria-label', name);
  for (const [prop, value] of Object.entries(theme ? themeToCssVars(theme) : {})) {
    panel.style.setProperty(prop, value);
  }

  panel.innerHTML = `
    <div class="panel-body">
      <div class="panel-art" aria-hidden="true"><div class="art-scene"></div></div>
      <h2 class="panel-name">${esc(name)}</h2>
      ${summary
        ? progressHtml(summary) + detailHtml(summary) + upcomingHtml(summary)
        : '<p class="panel-error">Progress could not be loaded.</p>'}
      <a class="panel-link" href="${esc(base)}/">Open ${esc(name)}</a>
    </div>
  `;

  if (summary) connectEntries(panel, summary);
  return panel;
}

// Entrance animations wait for the panel to be on screen: on a phone the
// second Series starts well below the fold.
function startPanel(panel) {
  new IntersectionObserver(([hit], observer) => {
    if (!hit.isIntersecting) return;
    panel.classList.add('seen');
    observer.disconnect();
  }, { threshold: 0.05 }).observe(panel);

  // home.js is optional and only ever decorates (the ADR-0017 contract).
  import(`../series/${encodeURIComponent(panel.dataset.series)}/home.js`)
    .then(({ enhance }) => {
      try {
        enhance(panel);
      } catch (err) {
        console.error(`home.js failed for ${panel.dataset.series}:`, err);
      }
    }, () => {});
}

// Every mark and upcoming row stands for an Entry. Pointing at one, or moving
// to it with the keyboard, shows that Entry in the detail area; moving away
// goes back to what is next. A click or tap keeps the Entry there.
function connectEntries(panel, { ordered, next }) {
  const byId = new Map(ordered.map(e => [e.id, e]));
  const marks = [...panel.querySelectorAll('.mark')];
  const resting = next ?? ordered.at(-1);
  let shown = null;
  let pinned = null;
  let pointed = null;
  let settling = 0;
  let slid = false;

  function show(entry) {
    clearTimeout(settling);
    if (entry === shown) return;
    shown = entry;
    for (const el of panel.querySelectorAll('[data-entry]')) {
      el.classList.toggle('selected', el.dataset.entry === entry.id && entry !== resting);
    }
    fillDetail(panel, entry, entry === next);
    panel.dispatchEvent(new Event('panel:select'));
  }

  const rest = () => show(pointed ?? pinned ?? resting);
  // On its way to a mark the pointer crosses others, which should not flash by.
  function point(entry) {
    pointed = entry;
    clearTimeout(settling);
    settling = setTimeout(rest, POINTER_SETTLE_MS);
  }
  const entryAt = (target) => byId.get(target?.closest?.('[data-entry]')?.dataset.entry);

  panel.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const entry = entryAt(e.target);
    // Crossing the gap between two marks is not leaving the list.
    if (entry || !e.target.closest('.marks, .panel-upcoming ol')) point(entry);
  });
  panel.addEventListener('pointerleave', () => point(null));
  panel.addEventListener('focusin', (e) => {
    const entry = entryAt(e.target);
    if (entry && e.target.matches(':focus-visible')) show(entry);
  });
  panel.addEventListener('focusout', (e) => {
    // Tab from a mark leads to its Entry's link, which has to stay put. Moving
    // to another mark shows that one, with nothing in between.
    if (!e.relatedTarget?.closest('.panel-detail, [data-entry]')) rest();
  });
  panel.addEventListener('click', (e) => {
    const entry = entryAt(e.target);
    if (!entry) return;
    // A tap that moved a little has already pinned its entry.
    if (!slid) pinned = entry === pinned ? null : entry;
    slid = false;
    show(entry);
  });
  document.addEventListener('pointerdown', (e) => {
    slid = false;
    // The detail area holds the link to the pinned Entry, so using it keeps the pin.
    if (panel.contains(e.target) && e.target.closest('[data-entry], .panel-detail')) return;
    pinned = null;
    if (e.pointerType === 'touch') rest();
  });

  // A finger covers several marks, so let it slide along them.
  const strip = panel.querySelector('.marks');
  strip.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') return;
    const entry = entryAt(document.elementFromPoint(e.clientX, e.clientY));
    if (!entry || entry === pinned) return;
    slid = true;
    pinned = entry;
    show(entry);
  });

  // One tab stop for the strip, arrow keys inside it.
  strip.addEventListener('keydown', (e) => {
    const from = marks.indexOf(document.activeElement);
    const to = { ArrowRight: from + 1, ArrowLeft: from - 1, Home: 0, End: marks.length - 1 }[e.key];
    if (from === -1 || !marks[to]) return;
    e.preventDefault();
    marks[from].tabIndex = -1;
    marks[to].tabIndex = 0;
    marks[to].focus();
  });

  show(resting);
}

async function loadTheme(base) {
  const theme = JSON.parse(await fetchText(`${base}/theme.json`));
  return validateTheme(theme).ok ? theme : null;
}

async function loadSummary(base) {
  const result = parseSeries(await fetchText(`${base}/data.json`));
  if (!result.ok) throw new Error(result.error);
  return summarizeProgress(result.series.entries);
}

// home.css is optional: without it the panel uses the Series' tokens alone.
function loadSkin(href) {
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = link.onerror = resolve;
    setTimeout(resolve, SKIN_TIMEOUT_MS);
    document.head.appendChild(link);
  });
}

function progressHtml({ ordered, done, total, media, next }) {
  const tabStop = next ?? ordered[0];
  const marks = ordered.map((e, i) => {
    const state = e.status ? ' done' : e === next ? ' next' : '';
    const label = `${e.recommendedOrder}. ${e.title}, ${verbFor(e.medium, e.status)}`;
    return `<li><button type="button" class="mark${state}" style="--i:${i}" data-entry="${esc(e.id)}"
      aria-label="${esc(label)}" tabindex="${e === tabStop ? 0 : -1}"></button></li>`;
  }).join('');

  const counts = media.map(m => `
    <div class="medium${m.done ? '' : ' none'}" data-medium="${esc(m.medium)}">
      <dt>${esc(mediumLabel(m.medium, m.total))}</dt>
      <dd>${m.done}/${m.total}</dd>
    </div>`).join('');

  return `
    <div class="panel-progress">
      <p class="progress-count"><strong>${done}</strong> of ${total} finished</p>
      <ol class="marks" aria-label="Every entry, in recommended order">${marks}</ol>
      <dl class="media">${counts}</dl>
    </div>`;
}

function detailHtml({ next, total }) {
  return `
    <div class="panel-detail">
      <div class="cover"></div>
      <div class="detail-text">
        <h3 class="detail-label"></h3>
        <p class="detail-title"><a></a></p>
        <p class="detail-facts"></p>
        <p class="detail-reason"></p>
      </div>
      ${next ? '' : `<p class="all-done">All ${total} finished</p>`}
    </div>`;
}

function fillDetail(panel, entry, isNext) {
  const started = panel.querySelector('.mark.done') !== null;
  const label = isNext ? (started ? 'Next up' : 'Start here') : verbFor(entry.medium, entry.status);

  const year = entry.releaseDate?.slice(0, 4);
  // Many titles already end in their year; don't print it twice.
  const showYear = year && !entry.title.includes(year);

  const detail = panel.querySelector('.panel-detail');
  detail.dataset.medium = entry.medium;
  detail.querySelector('.detail-label').textContent = label;
  const link = detail.querySelector('.detail-title a');
  link.textContent = entry.title;
  link.href = `series/${encodeURIComponent(panel.dataset.series)}/#${encodeURIComponent(entry.id)}`;
  detail.querySelector('.detail-facts').innerHTML = `
    <span class="fact-number">No. ${entry.recommendedOrder}</span>
    <span class="fact-medium">${esc(mediumLabel(entry.medium))}</span>
    ${showYear ? `<span class="fact-year">${esc(year)}</span>` : ''}`;
  detail.querySelector('.detail-reason').textContent = entry.recommendedReason;
  showCover(panel, detail.querySelector('.cover'), entry);
}

function upcomingHtml({ upcoming }) {
  if (upcoming.length === 0) return '';
  const rows = upcoming.map(e => `
    <li>
      <button type="button" class="upcoming" data-entry="${esc(e.id)}" data-medium="${esc(e.medium)}">
        <span class="upcoming-number">${e.recommendedOrder}</span>
        <span class="upcoming-title">${esc(e.title)}</span>
        <span class="upcoming-medium">${esc(mediumLabel(e.medium))}</span>
      </button>
    </li>`).join('');
  return `
    <div class="panel-upcoming">
      <h3>After that</h3>
      <ol>${rows}</ol>
    </div>`;
}

const loadedCovers = new WeakMap(); // Entry -> its <img>

// The previous cover stays until the new one has loaded. A missing, broken or
// slow image gets the blank cover instead.
function showCover(panel, container, entry) {
  clearTimeout(container.loading);
  clearTimeout(container.blanking);
  container.entry = entry;
  const place = (cover) => {
    // Another Entry may have been picked while this one loaded.
    if (container.entry !== entry) return;
    clearTimeout(container.blanking);
    container.replaceChildren(cover);
  };
  const placeBlank = () => place(blankCover(entry));

  const loaded = loadedCovers.get(entry);
  if (loaded) return place(loaded);
  const src = resolveImage(entry);
  if (!src || !container.firstChild) placeBlank();
  else container.blanking = setTimeout(placeBlank, COVER_WAIT_MS);
  if (!src) return;

  container.loading = setTimeout(() => {
    const img = new Image();
    img.className = 'cover-img';
    img.alt = '';
    img.onload = () => {
      loadedCovers.set(entry, img);
      place(img);
    };
    img.onerror = placeBlank;
    // A local `image` path is relative to the Series directory.
    img.src = new URL(src, new URL(`series/${panel.dataset.series}/`, document.baseURI));
  }, COVER_DELAY_MS);
}

function blankCover(entry) {
  const blank = document.createElement('div');
  blank.className = 'cover-blank';
  blank.innerHTML = `
    <span class="cover-blank-title">${esc(entry.title)}</span>
    <span class="cover-blank-medium">${esc(mediumLabel(entry.medium))}</span>`;
  return blank;
}
