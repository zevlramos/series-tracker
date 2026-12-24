import { parseSeries } from './modules/parse-series.js';
import { availableSorts, sortEntries, visibleEntries } from './modules/sort-engine.js';
import { presentEntry } from './modules/present-entry.js';
import { themeToCssVars } from './modules/theme-mapper.js';
import { validateTheme } from '../pipeline/validate-theme.js';
import { buildJumpMenu, updateJumpMenu } from './modules/jump-menu.js';
import { esc } from './modules/escape.js';
import { reducedMotion } from './modules/reduced-motion.js';
import { countDone } from './modules/status.js';
import { parseRoute, buildRoute, resolveRoute } from './modules/route.js';

const REPO_COORDS = { owner: 'zevlramos', repo: 'series-tracker', branch: 'main' };

// `loadView` imports a Series' own view.js (ADR-0019). The Shell keeps the data,
// the URL, history, keys, focus and scroll; the view only draws. Without one,
// the Shell draws the Paged layout itself.
export async function initShell(root, seriesPath, { loadView } = {}) {
  root.innerHTML = '<p class="loading">Loading…</p>';

  const [dataResult, themeResult, viewModule] = await Promise.all([
    fetchJson(`${seriesPath}/data.json`),
    fetchJson(`${seriesPath}/theme.json`).catch(() => null),
    loadView?.().catch(reportView)
  ]);

  if (!dataResult.ok) {
    root.innerHTML = `<div class="error"><h2>Failed to load series data</h2><p>${esc(dataResult.error)}</p></div>`;
    return;
  }

  const result = parseSeries(dataResult.text);
  if (!result.ok) {
    root.innerHTML = `<div class="error"><h2>Invalid series data</h2><p>${esc(result.error)}</p></div>`;
    return;
  }

  const series = result.series;
  // Single reader chokepoint: drop excluded entries before anything consumes the
  // set, so availableSorts, progress counts, and every sort toggle see only the
  // visible entries (ADR-0014).
  series.entries = visibleEntries(series.entries);

  let pageTurn3d = false;
  let framePinned = false;
  let jumpMenu = false;
  if (themeResult && themeResult.ok) {
    try {
      const theme = JSON.parse(themeResult.text);
      const valid = validateTheme(theme);
      if (!valid.ok) {
        root.innerHTML = `<div class="error"><h2>Invalid theme</h2><p>${esc(valid.error)}</p></div>`;
        return;
      }
      applyTheme(theme);
      pageTurn3d = theme.pageTurn === '3d';
      framePinned = theme.frame === 'pinned';
      jumpMenu = theme.jumpIndex === 'menu';
    } catch (e) {
      console.warn('Invalid theme.json, using defaults:', e.message);
    }
  }
  const sorts = availableSorts(series);
  const ordered = Object.fromEntries(sorts.map(mode => [mode, sortEntries(series.entries, mode)]));
  const ids = new Set(series.entries.map(e => e.id));
  const pageTitle = document.title;

  const resolveState = () => {
    const { entryId, order } = resolveRoute(parseRoute(location.hash), {
      orders: sorts,
      hasEntry: id => ids.has(id)
    });
    const entries = ordered[order];
    const index = entryId ? entries.findIndex(e => e.id === entryId) : -1;
    return { mode: entryId ? 'page' : 'toc', order, entries, index, entry: entries[index] ?? null };
  };

  const ctx = {
    series,
    sorts,
    present: entry => presentEntry(entry, REPO_COORDS, series.slug),
    href: buildRoute,
    go: route => { location.hash = buildRoute(route); }
  };

  let state = null;
  let view = null;
  const mount = (create) => {
    root.innerHTML = '';
    view = create(root, ctx);
  };
  const mountPaged = () => mount(() => createPagedView(root, ctx, { pageTurn3d, framePinned, jumpMenu }));
  // List scroll offsets survive opening an entry, Back, and a refresh.
  const scrollKey = order => `scroll:${location.pathname}:${order}`;
  const scroller = () => view.scroller ?? document.scrollingElement;
  const rememberScroll = () => {
    if (state?.mode !== 'toc') return;
    try { sessionStorage.setItem(scrollKey(state.order), String(scroller().scrollTop)); } catch { /* storage blocked */ }
  };
  const recallScroll = order => {
    try { return Number(sessionStorage.getItem(scrollKey(order))) || 0; } catch { return 0; }
  };
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('pagehide', rememberScroll);

  // The document has already scrolled by the time hashchange fires in some
  // browsers, so the offset is recorded as it changes, not on the way out.
  let scrollTimer = 0;
  window.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(rememberScroll, 80);
  }, { passive: true, capture: true });

  function update() {
    const prev = state;
    const next = resolveState();
    if (prev && prev.mode === next.mode && prev.order === next.order && prev.entry === next.entry) return;
    clearTimeout(scrollTimer);
    rememberScroll();
    state = next;

    root.dataset.view = next.mode;
    document.title = next.entry ? `${next.entry.title} — ${pageTitle}` : pageTitle;
    view.render(next, prev);

    // Back, Forward, refresh and leaving an entry return to where the list was.
    // A fresh visit or a newly chosen order starts at the top. The browser
    // keeps history.state per history item, so a marked one was here before.
    const returning = history.state?.visited || prev?.mode === 'page';
    scroller().scrollTop = next.mode === 'toc' && returning ? recallScroll(next.order) : 0;
    history.replaceState({ visited: true }, '');

    if (prev) moveFocus(next, prev);

    // The signal a Series' theme.js listens for (ADR-0017); the Shell must
    // never depend on whether anyone is listening.
    root.dispatchEvent(new CustomEvent('shell:render', {
      bubbles: true,
      detail: {
        mode: next.mode,
        entryId: next.entry?.id ?? null,
        index: next.index,
        total: next.entries.length
      }
    }));
  }

  function moveFocus(next, prev) {
    if (next.mode === 'page') {
      root.querySelector('.entry-title')?.focus({ preventScroll: true });
      return;
    }
    if (prev.mode !== 'page') return;
    const row = root.querySelector(`.toc-entry[data-entry-id="${CSS.escape(prev.entry.id)}"]`);
    if (!row) return;
    row.querySelector('a')?.focus({ preventScroll: true });
    // Paging through entries can end far from the row the reader left.
    const box = row.getBoundingClientRect();
    const frame = view.scroller?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight };
    if (box.top < frame.top || box.bottom > frame.bottom) row.scrollIntoView({ block: 'center' });
  }

  window.addEventListener('hashchange', update);

  // Left/Right page through entries and Escape returns to the contents. A
  // widget that wants these keys for itself calls preventDefault.
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (state.mode !== 'page' || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    // An open dialog or popover has the keys, wherever focus is.
    if (document.querySelector('dialog[open], :popover-open')) return;
    const { entries, index, order } = state;
    if (e.key === 'Escape') ctx.go({ order });
    else if (e.key === 'ArrowLeft' && index > 0) ctx.go({ entryId: entries[index - 1].id, order });
    else if (e.key === 'ArrowRight' && index < entries.length - 1) ctx.go({ entryId: entries[index + 1].id, order });
    else return;
    e.preventDefault();
  });

  if (viewModule) {
    try {
      mount(viewModule.createView);
      update();
      return;
    } catch (err) {
      reportView(err);
      state = null;
    }
  }
  if (loadView) {
    // The Series' theme.css styles its own view's markup, not this one's.
    document.querySelector('link[href="theme.css"]')?.remove();
  }
  mountPaged();
  update();
}

function reportView(err) {
  console.error('view.js failed, using the standard layout:', err);
}

// The Paged layout: a contents list, one entry per page, and a jump index (a
// bookmark strip, or a menu with jumpIndex: "menu").
function createPagedView(root, ctx, { pageTurn3d, framePinned, jumpMenu }) {
  const { series, sorts } = ctx;
  if (pageTurn3d) root.classList.add('page-turn-3d');
  // On <html>, not #app: the pinned frame's overscroll rule only works on the
  // root element (overscroll-behavior does not propagate up from descendants).
  if (framePinned) document.documentElement.classList.add('frame-pinned');

  const jumpIndex = jumpMenu
    ? { build: buildJumpMenu, update: updateJumpMenu, scroller: nav => nav.querySelector('.jump-menu-list') }
    : { build: buildBookmarkBar, update: updateBookmarkBar, scroller: bar => bar };

  let state = null;

  const header = document.createElement('header');
  header.className = 'series-header';
  header.innerHTML = `<a class="series-home" href="../../">All series</a><h1>${esc(series.name)}</h1>`;

  const progressEl = document.createElement('div');
  progressEl.className = 'series-progress';
  updateProgress(progressEl, series);
  header.appendChild(progressEl);

  root.appendChild(header);

  // Publish the header's rendered height so sticky chrome can stack beneath
  // the sticky header (the base sort bar pins to it; themes can too).
  const measureHeader = () => root.style.setProperty('--header-height', header.offsetHeight + 'px');
  new ResizeObserver(measureHeader).observe(header);
  measureHeader();

  let sortBar = null;
  if (sorts.length > 1) {
    sortBar = buildSortBar(sorts, mode => ctx.go({ entryId: state.entry?.id, order: mode }));
    root.appendChild(sortBar);
  }

  const bookmarkContainer = document.createElement('div');
  bookmarkContainer.className = 'jump-index';
  root.appendChild(bookmarkContainer);

  const viewport = document.createElement('div');
  viewport.className = 'viewport';
  root.appendChild(viewport);

  let flipping = false;

  const bookmarkBar = () => bookmarkContainer.firstElementChild;
  const syncBookmarks = () => {
    const bar = bookmarkBar();
    if (bar) jumpIndex.update(bar, state);
  };

  const go = entryId => ctx.go({ entryId, order: state.order });
  const href = entryId => ctx.href({ entryId, order: state.order });

  function showOrder() {
    sortBar?.querySelectorAll('.sort-btn').forEach(btn => {
      const active = btn.dataset.sortMode === state.order;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    bookmarkContainer.innerHTML = '';
    bookmarkContainer.appendChild(jumpIndex.build(state, href));
  }

  function flipDir(prev, cur) {
    if (!prev || (prev.mode === cur.mode && prev.index === cur.index)) return null;
    if (cur.mode === 'toc') return 'backward';
    if (prev.mode === 'toc') return 'forward';
    return cur.index > prev.index ? 'forward' : 'backward';
  }

  function renderContent() {
    if (state.mode === 'toc') renderTOC(viewport, ctx, state, href);
    else renderPage(viewport, ctx, state, go);
  }

  function render(next, prev) {
    state = next;
    if (state.order !== prev?.order) showOrder();

    const dir = pageTurn3d && !reducedMotion() ? flipDir(prev, state) : null;

    if (dir && !flipping) {
      if (dir === 'forward') {
        const clone = viewport.cloneNode(true);
        const rect = flipRect();
        renderContent();
        startFlip(clone, rect, 'ds-flip-forward');
      } else {
        renderContent();
        startFlip(viewport.cloneNode(true), flipRect(), 'ds-flip-backward');
      }
      return;
    }

    renderContent();
    syncBookmarks();
    if (pageTurn3d) return;
    viewport.classList.remove('flip-ready');
    viewport.classList.add('flipping');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      viewport.classList.remove('flipping');
      viewport.classList.add('flip-ready');
    }));
  }

  function flipRect() {
    const vr = viewport.getBoundingClientRect();
    const ar = root.getBoundingClientRect();
    return { top: vr.top, left: vr.left, width: vr.width, height: ar.bottom - vr.top };
  }

  function startFlip(clone, rect, animName) {
    flipping = true;
    pinAndFlip(clone, rect, animName, () => {
      flipping = false;
      syncBookmarks();
    });
  }

  // Themes may turn the viewport and/or the bookmark bar into their own
  // scroll containers instead of scrolling the document. Native wheel
  // handling only reaches the container under the pointer, so wheel events
  // landing in dead zones (the margins around the content) are routed to the
  // tab bar, so the strip stays reachable however long the page is; if the
  // tabs all fit, the paper gets the scroll instead. Wheel over the content
  // itself is never rerouted: a too-short page scrolling a sibling widget
  // reads as broken, so it just does nothing.
  window.addEventListener('wheel', (e) => {
    if (e.defaultPrevented || e.ctrlKey) return;
    const doc = document.scrollingElement;
    if (doc && doc.scrollHeight > doc.clientHeight + 1) return;
    const bar = jumpIndex.scroller(bookmarkBar());
    const over = (el) => !!el && el.contains(e.target);
    if (over(viewport) || (over(bar) && scrollsY(bar))) return;
    const target = [bar, viewport].find(scrollsY);
    if (target) target.scrollTop += toPixelDelta(e, target);
  }, { passive: true });

  return { render, scroller: framePinned ? viewport : null };
}

function pinAndFlip(cloneEl, rect, animName, onComplete) {
  cloneEl.classList.add('ds-flip-overlay');
  cloneEl.style.top = rect.top + 'px';
  cloneEl.style.left = rect.left + 'px';
  cloneEl.style.width = rect.width + 'px';
  cloneEl.style.height = rect.height + 'px';
  cloneEl.style.animation = `${animName} 0.5s cubic-bezier(0.4, 0.0, 0.2, 1) forwards`;
  document.body.appendChild(cloneEl);
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    cloneEl.remove();
    onComplete();
  }
  cloneEl.addEventListener('animationend', finish);
  setTimeout(finish, 600);
}

async function fetchJson(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return { ok: true, text };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function applyTheme(theme) {
  const vars = themeToCssVars(theme);
  for (const [prop, value] of Object.entries(vars)) {
    document.documentElement.style.setProperty(prop, value);
  }
  if (vars['--hero-image']) {
    document.documentElement.style.setProperty('--hero-display', 'block');
  }
}

function updateProgress(el, series) {
  const done = countDone(series.entries);
  const total = series.entries.length;
  el.textContent = `${done} / ${total} completed`;
  el.dataset.done = done;
  el.dataset.total = total;
  el.toggleAttribute('data-complete', total > 0 && done === total);
  el.style.setProperty('--progress', total ? done / total : 0);
}

function buildSortBar(sorts, onSort) {
  const bar = document.createElement('div');
  bar.className = 'sort-bar';

  const LABELS = { recommended: 'Recommended', release: 'Release Date', chronological: 'Chronological' };

  for (const mode of sorts) {
    const btn = document.createElement('button');
    btn.className = 'sort-btn';
    btn.textContent = LABELS[mode] || mode;
    btn.dataset.sortMode = mode;
    btn.addEventListener('click', () => onSort(mode));
    bar.appendChild(btn);
  }

  return bar;
}

// `href(entryId)` links to an entry in the current order; no id means contents.
function buildBookmarkBar({ entries }, href) {
  const nav = document.createElement('nav');
  nav.className = 'bookmark-bar';
  nav.setAttribute('aria-label', 'Entries');

  const tocTab = document.createElement('a');
  tocTab.href = href(null);
  tocTab.className = 'bookmark-tab bookmark-toc';
  tocTab.textContent = 'Contents';
  nav.appendChild(tocTab);

  for (const entry of entries) {
    const tab = document.createElement('a');
    tab.href = href(entry.id);
    tab.className = 'bookmark-tab';
    tab.dataset.entryId = entry.id;
    tab.textContent = entry.title;
    nav.appendChild(tab);
  }

  return nav;
}

// True when the element is an overflow scroll container with content to
// scroll (the +1 absorbs sub-pixel layout rounding).
const scrollsY = (el) => !!el && el.scrollHeight > el.clientHeight + 1 &&
  /auto|scroll/.test(getComputedStyle(el).overflowY);

const WHEEL_LINE_PX = 24;
function toPixelDelta(e, target) {
  if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) return e.deltaY * WHEEL_LINE_PX;
  if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) return e.deltaY * target.clientHeight;
  return e.deltaY;
}

function updateBookmarkBar(bar, { mode, entry }) {
  for (const tab of bar.querySelectorAll('.bookmark-tab')) {
    tab.classList.remove('active');
    tab.removeAttribute('aria-current');
  }
  let activeTab = null;
  if (mode === 'toc') activeTab = bar.querySelector('.bookmark-toc');
  else activeTab = bar.querySelector(`[data-entry-id="${CSS.escape(entry.id)}"]`);
  if (activeTab) {
    activeTab.classList.add('active');
    activeTab.setAttribute('aria-current', 'true');
    // Only when the bar is its own scroll container: keep the active tab in
    // view. Otherwise 'nearest' would chase the tab by scrolling the document
    // on every page flip.
    if (scrollsY(bar)) activeTab.scrollIntoView({ block: 'nearest' });
  }
}

function renderTOC(container, ctx, { entries }, href) {
  container.innerHTML = '';

  const hero = document.createElement('div');
  hero.className = 'toc-hero';
  container.appendChild(hero);

  const list = document.createElement('ol');
  list.className = 'toc-list';

  for (const entry of entries) {
    const view = ctx.present(entry);
    const li = document.createElement('li');
    li.className = 'toc-entry' + (view.statusDone ? ' done' : '');
    li.dataset.entryId = view.id;
    li.dataset.medium = view.medium;
    li.dataset.branch = view.branch;
    if (view.imageSrc) li.dataset.cover = view.imageSrc;
    if (view.releaseDateLabel) li.dataset.releaseDate = view.releaseDateLabel;
    if (view.loreDateLabel) li.dataset.loreDate = view.loreDateLabel;
    li.innerHTML = `
      <div class="toc-entry-main">
        <a class="toc-title" href="${esc(href(view.id))}">${esc(view.title)}</a>
        <span class="toc-reason">${esc(view.recommendedReason)}</span>
      </div>
      <div class="toc-entry-meta">
        <span class="toc-medium">${esc(view.medium)}</span>
        <span class="toc-status ${view.statusDone ? 'status-done' : 'status-pending'}">${esc(view.statusLabel)}</span>
      </div>
    `;
    list.appendChild(li);
  }

  container.appendChild(list);
}

function renderPage(container, ctx, { entry, entries, index }, go) {
  const view = ctx.present(entry);

  const page = document.createElement('article');
  page.className = 'entry-page';
  page.dataset.medium = view.medium;
  page.dataset.branch = view.branch;

  page.innerHTML = `
    <div class="entry-layout">
      <div class="entry-cover${view.imageSrc ? '' : ' cover-missing'}">
        ${view.imageSrc ? `<img src="${esc(view.imageSrc)}" alt="${esc(view.title)}" class="entry-cover-img" />` : ''}
      </div>
      <div class="entry-details">
        <h2 class="entry-title" tabindex="-1">${esc(view.title)}</h2>
        <div class="entry-badges">
          <span class="entry-medium badge">${esc(view.medium)}</span>
          <span class="entry-branch badge badge-${esc(view.branch)}">${esc(view.branch)}</span>
          <span class="entry-status badge ${view.statusDone ? 'status-done' : 'status-pending'}">${esc(view.statusLabel)}</span>
        </div>
        <p class="entry-reason">${esc(view.recommendedReason)}</p>
        ${view.releaseDateLabel ? `<p class="entry-release-date"><span class="entry-release-date-label">Released:</span> ${esc(view.releaseDateLabel)}</p>` : ''}
        ${view.loreDateLabel ? `<p class="entry-lore-date"><span class="entry-lore-date-label">Set in:</span> ${esc(view.loreDateLabel)}</p>` : ''}
        <p class="entry-summary">${esc(view.summary)}</p>
        <a class="edit-link" href="${esc(view.editUrl)}" target="_blank" rel="noopener">Edit on GitHub</a>
      </div>
    </div>
  `;

  const coverImg = page.querySelector('.entry-cover-img');
  if (coverImg) {
    coverImg.addEventListener('error', () => {
      coverImg.remove();
      page.querySelector('.entry-cover').classList.add('cover-missing');
    });
  }

  const nav = document.createElement('div');
  nav.className = 'page-nav';

  const prevBtn = document.createElement('button');
  prevBtn.className = 'page-nav-btn prev';
  prevBtn.textContent = '← Previous';
  prevBtn.disabled = index === 0;
  labelNeighbour(prevBtn, 'Previous', entries[index - 1]);
  prevBtn.addEventListener('click', () => go(entries[index - 1].id));

  const tocBtn = document.createElement('button');
  tocBtn.className = 'page-nav-btn toc';
  tocBtn.textContent = 'Contents';
  tocBtn.addEventListener('click', () => go(null));

  const nextBtn = document.createElement('button');
  nextBtn.className = 'page-nav-btn next';
  nextBtn.textContent = 'Next →';
  nextBtn.disabled = index === entries.length - 1;
  labelNeighbour(nextBtn, 'Next', entries[index + 1]);
  nextBtn.addEventListener('click', () => go(entries[index + 1].id));

  nav.appendChild(prevBtn);
  nav.appendChild(tocBtn);
  nav.appendChild(nextBtn);

  container.innerHTML = '';
  container.appendChild(page);
  container.appendChild(nav);
}

function labelNeighbour(btn, direction, entry) {
  if (!entry) return;
  btn.dataset.title = entry.title;
  btn.setAttribute('aria-label', `${direction}: ${entry.title}`);
}
