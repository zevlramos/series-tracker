// Jump index as a menu instead of the bookmark strip (theme.json
// jumpIndex: "menu"). A toggle names the current Entry and opens the whole
// ordered list as a popover, which brings light dismiss, Escape and the
// toggle's expanded state from the browser. A theme with room to spare can
// show .jump-menu-list permanently and hide the toggle.

let menuCount = 0;

// `href(entryId)` links to an entry in the current order.
export function buildJumpMenu(pager, href) {
  const nav = document.createElement('nav');
  nav.className = 'jump-menu';
  nav.setAttribute('aria-label', 'Entries');

  const list = document.createElement('ol');
  list.className = 'jump-menu-list';
  list.id = `jump-menu-list-${++menuCount}`;
  list.popover = 'auto';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'jump-menu-toggle';
  toggle.setAttribute('popovertarget', list.id);
  toggle.innerHTML = '<span class="jump-menu-count"></span><span class="jump-menu-current"></span>';

  for (const entry of pager.entries) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'jump-menu-link' + (entry.status ? ' done' : '');
    link.href = href(entry.id);
    link.dataset.entryId = entry.id;
    link.dataset.medium = entry.medium;
    link.textContent = entry.title;
    item.appendChild(link);
    list.appendChild(item);
  }

  list.addEventListener('click', (e) => {
    if (e.target.closest('.jump-menu-link') && list.matches(':popover-open')) list.hidePopover();
  });
  list.addEventListener('toggle', (e) => {
    if (e.newState !== 'open') return;
    (list.querySelector('[aria-current]') ?? list.querySelector('a'))?.focus({ preventScroll: true });
    revealCurrent(list);
  });

  nav.addEventListener('keydown', (e) => {
    // While the menu is open these keys are its own, not the Shell's.
    if (list.matches(':popover-open') && ['Escape', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.stopPropagation();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const links = [...list.querySelectorAll('.jump-menu-link')];
    const at = links.indexOf(document.activeElement);
    if (!step || at === -1) return;
    e.preventDefault();
    links[(at + step + links.length) % links.length].focus();
  });

  nav.append(toggle, list);
  return nav;
}

export function updateJumpMenu(nav, pager) {
  const list = nav.querySelector('.jump-menu-list');
  const entry = pager.current();

  nav.querySelector('.jump-menu-count').textContent =
    entry ? `${pager.state.index + 1} / ${pager.entries.length}` : '';
  nav.querySelector('.jump-menu-current').textContent = entry ? entry.title : 'Contents';

  for (const link of list.querySelectorAll('.jump-menu-link')) {
    if (entry && link.dataset.entryId === entry.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  revealCurrent(list);
}

// Scrolls the list only, never the document (scrollIntoView would do both).
function revealCurrent(list) {
  const current = list.querySelector('[aria-current]');
  if (!current) return;
  const box = list.getBoundingClientRect();
  const row = current.getBoundingClientRect();
  if (row.top < box.top || row.bottom > box.bottom) {
    list.scrollTop += row.top - box.top - (box.height - row.height) / 2;
  }
}
