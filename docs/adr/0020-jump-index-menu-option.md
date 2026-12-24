# The jump index can be a menu: `jumpIndex: "menu"`

Paged's jump index is a horizontal strip of tabs. With 19 visible Entries, as in Final Fantasy 7, most of the strip is off screen and each title is cut short ([#86](https://github.com/zevlramos/series-tracker/issues/86)).

## The decision

`jumpIndex: "menu"` in `theme.json` replaces the strip with a menu (`src/modules/jump-menu.js`): a toggle that names the current Entry and its position, and the whole ordered list as a popover. Absent or null keeps the strip.

- The Shell owns the mechanism: the links, the current marker, Up/Down between rows, and closing. The browser's popover supplies light dismiss, Escape and the toggle's expanded state.
- The Series owns the look, including whether the list needs folding at all. Final Fantasy 7 shows it permanently beside the Entry on a wide screen, and folds it on a narrow one.

This is an option within Paged, like the pinned frame ([ADR-0018](0018-pinned-frame-paged-option-knob.md)): navigation still goes through the same links. It **refines [ADR-0006](0006-layout-mode-theme-dimension.md)**, which bundled the jump-index style with the Layout Mode: the Shell still owns every style, and a Series now picks one. Showing the list beside the Entry means the Series' `theme.css` also arranges the pinned frame as a grid. That is allowed because the Shell's elements, scroller and links stay the same.

## Considered options

- **Restyle the strip in `theme.css`**: rejected. It cannot fold, so a phone would lose either the list or the page.
- **A `view.js` for Final Fantasy 7** ([ADR-0019](0019-series-views-over-a-shared-core.md)): rejected. The 1997 menu is a list and a page per Entry, which is what Paged already draws. A long list that folds is not specific to one franchise.
