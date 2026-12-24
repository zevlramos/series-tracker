import { esc } from '../../src/modules/escape.js';
import { reducedMotion } from '../../src/modules/reduced-motion.js';
import { countDone } from '../../src/modules/status.js';
import { sectionsFor } from './sections.js';
import { createMap } from './map.js';
import { conditionFor, runMonitor } from './vitals.js';
import { openDoor } from './door.js';
import { createCover } from './cover.js';

const isPhone = matchMedia('(max-width: 899px)');

const ORDERS = { recommended: 'Recommended', release: 'Release', chronological: 'Chronological' };
const MEDIUMS = {
  game: 'Game', film: 'Film', show: 'Show', novel: 'Novel',
  comic: 'Comic', audio: 'Audio drama', stagePlay: 'Stage play'
};
const mediumOf = entry => MEDIUMS[entry.medium] ?? entry.medium;

// Most titles open with the series' own name. Setting it quieter lets the part
// that tells entries apart lead.
const stripYear = title => title.replace(/ \(\d{4}\)$/, '');

function splitTitle(title) {
  const m = title.match(/^(Resident Evil|BIO ?HAZARD)(:? )(?=\S)(?!\()(.+)$/i);
  const [lead, rest] = m ? [m[1] + m[2].trimEnd(), m[3]] : ['', title];
  const name = stripYear(rest);
  // "4" means nothing on its own, so numbered games keep their full name.
  return /^\d+$/.test(name) ? { lead: '', name: `${m[1]} ${name}` } : { lead, name };
}

const titleHtml = (title) => {
  const { lead, name } = splitTitle(title);
  return `${lead ? `<span class="lead">${esc(lead)}</span> ` : ''}${esc(name)}`;
};

export function createView(root, ctx) {
  const { series, sorts } = ctx;
  const done = countDone(series.entries);
  const total = series.entries.length;
  const condition = conditionFor(done, total);
  let state = null;
  let door = null;

  root.innerHTML = `
    <div class="side">
      <header class="series-header">
        <a class="series-home" href="../../">All series</a>
        <h1>${esc(series.name)}</h1>
        <div class="vitals" data-condition="${condition.key}">
          <canvas class="monitor" aria-hidden="true"></canvas>
          <p><strong>${condition.name}</strong><span class="series-progress">${done} of ${total} cleared</span></p>
        </div>
      </header>
      <section class="map" id="map" aria-label="Map">
        <div class="map-plan"></div>
        <p class="map-caption" aria-hidden="true"></p>
        <button class="map-close" type="button">Close map</button>
      </section>
    </div>
    <main class="screen"></main>
    <nav class="bar" aria-label="Quick navigation">
      <a class="bar-prev">Previous</a>
      <button class="bar-map" type="button" aria-expanded="false" aria-controls="map">Map</button>
      <a class="bar-next">Next</a>
    </nav>`;

  const $ = sel => root.querySelector(sel);
  const main = $('.screen');
  const mapPanel = $('.map');
  const behindSheet = [main, $('.series-header'), $('.bar')];
  const caption = $('.map-caption');
  const barMap = $('.bar-map');

  runMonitor($('.monitor'), condition);

  const map = createMap($('.map-plan'), {
    onPreview: id => writeCaption(id ? state.entries.findIndex(e => e.id === id) : here)
  });
  let here = 0;

  function writeCaption(index) {
    const entry = state.entries[index];
    if (!entry) return;
    const { statusLabel } = ctx.present(entry);
    caption.innerHTML = `<b>${index + 1}</b> ${titleHtml(entry.title)} <i class="${entry.status ? 'is-done' : ''}">${esc(statusLabel)}</i>`;
  }

  function walkTo(index, options) {
    here = index;
    map.walkTo(index, options);
    writeCaption(index);
  }

  // --- The map as a sheet, on phones ---

  function setMap(open) {
    const sheet = isPhone.matches;
    root.classList.toggle('map-open', sheet && open);
    // Nothing on the map is drawn or moved while its sheet is closed.
    map.setVisible(!sheet || open);
    mapPanel.inert = sheet && !open;
    map.setStandalone(sheet && open);
    for (const el of behindSheet) el.inert = sheet && open;
    barMap.setAttribute('aria-expanded', String(sheet && open));
  }
  const closeMap = () => { setMap(false); barMap.focus({ preventScroll: true }); };
  barMap.addEventListener('click', () => {
    setMap(true);
    $('.map-close').focus({ preventScroll: true });
  });
  $('.map-close').addEventListener('click', closeMap);
  // Tapping the room you are already in just closes the sheet.
  mapPanel.addEventListener('click', (e) => { if (e.target.closest('a')) setMap(false); });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !root.classList.contains('map-open')) return;
    e.preventDefault();
    closeMap();
  });
  isPhone.addEventListener('change', () => setMap(false));

  // --- List ---

  function renderList(sections, next) {
    const { order } = state;
    let n = 0;
    main.innerHTML = `
      ${next ? `
        <a class="objective" href="${esc(ctx.href({ entryId: next.id, order }))}">
          <span class="objective-label">Next objective</span>
          <strong>${titleHtml(next.title)}</strong>
          <span class="objective-reason">${esc(next.recommendedReason)}</span>
        </a>` : '<p class="objective"><strong>Every room is cleared.</strong></p>'}
      <nav class="orders" aria-label="Order">
        ${sorts.map(o => `<a href="${esc(ctx.href({ order: o }))}"${o === order ? ' aria-current="true"' : ''}>${ORDERS[o] ?? o}</a>`).join('')}
      </nav>
      ${sections.map(s => `
        <section class="area">
          <h2>${esc(s.name)} <span>${countDone(s.entries)} of ${s.entries.length}</span></h2>
          <ol class="toc-list" start="${n + 1}">
            ${s.entries.map(e => row(e, ++n, order, next)).join('')}
          </ol>
        </section>`).join('')}
      <p class="itchy">Itchy.<br>Tasty.</p>`;
  }

  main.addEventListener('pointerover', (e) => {
    map.highlight(e.target.closest('.toc-entry')?.dataset.entryId ?? null);
  });
  main.addEventListener('pointerleave', () => map.highlight(null));

  const stateClass = (entry, objective) => (entry.status ? ' is-done' : entry === objective ? ' is-next' : '');

  function row(entry, n, order, objective) {
    const view = ctx.present(entry);
    return `
      <li class="toc-entry${stateClass(entry, objective)}" data-entry-id="${esc(view.id)}" data-branch="${esc(view.branch)}">
        <span class="chip" aria-hidden="true">${n}</span>
        <div>
          <a class="toc-title" href="${esc(ctx.href({ entryId: view.id, order }))}">${titleHtml(view.title)}</a>
          <p class="toc-reason">${esc(view.recommendedReason)}</p>
        </div>
        <p class="toc-meta">
          <span>${esc(mediumOf(entry))}${entry.releaseDate ? `, ${esc(entry.releaseDate.slice(0, 4))}` : ''}</span>
          <span class="toc-status">${esc(view.statusLabel)}</span>
        </p>
      </li>`;
  }

  // The marker follows the row being read.
  let reading = 0;
  function followScroll() {
    reading = 0;
    if (state.mode !== 'toc') return;
    const rows = main.querySelectorAll('.toc-entry');
    const line = innerHeight * 0.4;
    let index = 0;
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    if (atEnd && scrollY > 0) index = rows.length - 1;
    else while (index + 1 < rows.length && rows[index + 1].getBoundingClientRect().top < line) index++;
    if (index !== here) walkTo(index);
  }
  addEventListener('scroll', () => { reading ||= requestAnimationFrame(followScroll); }, { passive: true });

  // --- Entry ---

  function renderEntry(from, objective) {
    const { entry, entries, index, order } = state;
    const view = ctx.present(entry);
    const facts = [
      ['Format', mediumOf(entry)],
      ['Released', view.releaseDateLabel],
      ['Set in', view.loreDateLabel],
      ['Story', entry.branch === 'mainline' ? 'Main story' : 'Side story']
    ].filter(([, value]) => value);
    const factsHtml = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
    const link = (at, cls, word) => {
      const e = entries[at];
      return e ? `
        <a class="${cls}${stateClass(e, objective)}" href="${esc(ctx.href({ entryId: e.id, order }))}">
          <span class="chip" aria-hidden="true">${at + 1}</span>
          <span><small>${word}</small><b>${titleHtml(e.title)}</b></span>
        </a>` : '<span></span>';
    };

    main.innerHTML = `
      <p class="crumb"><a href="${esc(ctx.href({ order }))}">Back to the list</a>
        <span>${index + 1} of ${entries.length}${order === 'recommended' ? '' : `, ${ORDERS[order].toLowerCase()} order`}</span></p>
      <article class="entry-page">
        <div class="entry-object"></div>
        <div class="entry-file">
          <h2 class="entry-title" tabindex="-1">${titleHtml(view.title)}</h2>
          <p class="entry-status${stateClass(entry, objective)}">${esc(view.statusLabel)}</p>
          <div class="note">
            <h3>Why it’s here</h3>
            <p class="entry-reason">${esc(view.recommendedReason)}</p>
          </div>
          <p class="entry-summary">${esc(view.summary)}</p>
          <dl class="facts">${factsHtml}</dl>
          <p class="entry-links">
            ${(entry.sources ?? []).map(sourceLink).join('')}
            <a href="${esc(view.editUrl)}" target="_blank" rel="noopener">Edit on GitHub</a>
          </p>
        </div>
      </article>
      <nav class="doors" aria-label="Neighbouring entries">
        ${link(index - 1, 'door-prev', 'Previous')}${link(index + 1, 'door-next', 'Next')}
      </nav>`;

    const back = document.createElement('div');
    back.className = 'back-copy';
    back.innerHTML = `<strong>${titleHtml(view.title)}</strong><dl>${factsHtml}</dl>`;
    const cover = createCover({
      src: view.imageSrc,
      medium: entry.medium,
      label: stripYear(entry.title),
      back,
      done: view.statusDone
    });
    main.querySelector('.entry-object').append(cover.el);
    cover.enter(from);
    if (!reducedMotion()) typeOut(main.querySelector('.entry-reason'), from === 0 ? 900 : 200);
  }

  function sourceLink(url) {
    let host;
    try {
      const parsed = new URL(url);
      if (!/^https?:$/.test(parsed.protocol)) return '';
      host = parsed.hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
    const names = { 'en.wikipedia.org': 'Wikipedia', 'residentevil.fandom.com': 'Resident Evil Wiki', 'store.steampowered.com': 'Steam', 'projectumbrella.net': 'Project Umbrella' };
    return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(names[host] ?? host)}</a>`;
  }

  // Types the note out. The whole text stays in place for screen readers and so
  // the page never reflows.
  function typeOut(el, delay) {
    const text = el.textContent;
    const each = Math.min(16, 1300 / text.length);
    let i = 0;
    el.innerHTML = `<span class="sr-only">${esc(text)}</span><span aria-hidden="true">${
      text.split(' ').map(word => `<span class="word">${[...word].map(c =>
        `<span class="key" style="animation-delay:${Math.round(delay + each * i++)}ms">${esc(c)}</span>`).join('')}</span>`).join(' ')
    }</span>`;
  }

  // --- Render ---

  return {
    render(next, prev) {
      state = next;
      setMap(false);
      door?.close();

      const sections = sectionsFor(next.entries, next.order);
      const objective = next.entries.find(e => !e.status);
      if (prev?.order !== next.order) {
        map.show({
          order: next.order,
          sections,
          entries: next.entries,
          objectiveId: objective?.id,
          href: entryId => ctx.href({ entryId, order: next.order })
        });
      }
      map.highlight(null);

      if (next.mode === 'page') {
        const paging = prev?.mode === 'page';
        const from = paging ? Math.sign(next.index - prev.index) : 0;
        renderEntry(from, objective);
        walkTo(next.index, { instant: !prev });
        if (prev && !paging && !reducedMotion()) door = openDoor(next.entry);
        else if (paging && !reducedMotion()) {
          main.querySelector('.entry-file').animate(
            [{ opacity: 0, transform: `translateX(${from * 28}px)` }, { opacity: 1, transform: 'none' }],
            { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
        }
      } else {
        renderList(sections, objective);
        walkTo(prev?.mode === 'page' ? prev.index : 0, { instant: !prev });
      }

      const { entries, index, order } = next;
      for (const [sel, at] of [['.bar-prev', index - 1], ['.bar-next', index + 1]]) {
        const a = $(sel);
        const entry = next.mode === 'page' ? entries[at] : null;
        a.hidden = !entry;
        if (!entry) continue;
        a.href = ctx.href({ entryId: entry.id, order });
        a.setAttribute('aria-label', `${a.textContent}: ${entry.title}`);
      }
    }
  };
}
