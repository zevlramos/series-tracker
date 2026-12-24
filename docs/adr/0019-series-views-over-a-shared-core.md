# A Series may draw its own page: `view.js` over a shared core

The maintainer asked for each Series page to feel unique to its franchise, in interaction as well as in look. [ADR-0001](0001-shared-shell-with-overrides.md), [ADR-0006](0006-layout-mode-theme-dimension.md) and [ADR-0017](0017-per-series-theme-js-progressive-enhancement.md) together mean every Series has the same structure (a contents list, a page per Entry, a bookmark strip) with a different skin. That is the ceiling the maintainer ran into.

## The decision

The Shell splits into a **core** and a **view**.

- **The core** (`src/shell.js`) owns what must work the same everywhere: loading and validating data, excluded Entries, orders, the URL and history, Left/Right/Escape, focus after navigation, scroll memory, the document title, and `shell:render`.
- **The view** draws. The standard one is the Paged layout. A Series may ship `series/<slug>/view.js` to replace it.

```js
export function createView(root, ctx) {
  // ctx: { series, sorts, present(entry), href({ entryId, order }), go({ entryId, order }) }
  return {
    scroller: null, // optional: the element that scrolls, if not the document
    render(state, prev) {} // state: { mode, order, entries, index, entry }
  };
}
```

A view must:

1. Render every state it is given, synchronously, from `state` alone. `prev` is only for choosing a transition.
2. Navigate with links built by `href`, or with `go`. It never touches `location` or `history`.
3. Mark up rows as `.toc-entry[data-entry-id]` containing a link, and the entry heading as `.entry-title` with `tabindex="-1"`. The core moves focus to them.
4. Show the title, status and **Recommended reason** of every Entry, and work by keyboard, at phone width, and with reduced motion.
5. Link back to the home page, as the Paged header's `.series-home` does.

If `view.js` fails to load, to mount, or to draw its first page, the Shell logs it, drops the Series' `theme.css`, and falls back to the Paged layout.

## The URL

Navigation state lives in the hash: `#<entry-id>`, with `?order=release` or `?order=chronological` when the order is not the recommended one. A hash needs no server routing on GitHub Pages. An unknown entry or order falls back to the contents or the recommended order.

## How this refines the earlier ADRs

- **ADR-0001, ADR-0006, ADR-0010**: Layout Modes remain the default and the right home for structure two Series would share. A structure that belongs to one franchise now goes in its `view.js`.
- **ADR-0017**: `theme.js` and its contract are unchanged. A Series with a `view.js` has no need of one.

## Considered options

- **More knobs in `theme.json`**: rejected. Each franchise idea would become a shared option with one customer.
- **An independent app per Series**: rejected, as in ADR-0001. Links, keys, focus and history would be rebuilt, and would drift, in every folder.
