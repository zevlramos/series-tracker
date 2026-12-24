# The home page is shared structure with per-Series `home.css` and `home.js`

The home page shows one **Home panel** per Series: progress, the next Entry, and a mark for every visible Entry. `src/landing.js` owns that structure and its interaction (pointing at a mark shows its Entry). Each panel gets its Series' **Visual tokens** as scoped CSS variables.

A Series may add two optional files, found by name in `series/<slug>/`:

- **`home.css`** dresses the panel. It loads next to every other Series' `home.css`, so each rule must be scoped to `[data-series='<slug>']` or use a class prefixed for that Series. `@property` and `@keyframes` names are global, so prefix those too.
- **`home.js`** exports `enhance(panel)`, under the [ADR-0017](0017-per-series-theme-js-progressive-enhancement.md) contract: decoration only, and the panel must keep working with the file deleted. It may import two shared helpers from `src/modules/`: `type-text.js` and `leave-transition.js`. It listens for `panel:select`, which the panel dispatches when the shown Entry changes. One thing goes further than ADR-0017: through the second it may play an animation of up to 1.5 seconds before the link to the Series is followed. Any key or press skips it, and it never plays for new-tab clicks or reduced motion.

With neither file, a panel renders from tokens alone, so a newly created Series appears on the home page with no extra work. The cost is a harmless 404 for each missing file.

## Considered options

- **Reuse `theme.css`** — rejected. Those files style `body` and `#app`, so two could not share a page.
- **Put each Series' look in `style.css`** — rejected. A Series' files belong together in its folder ([ADR-0001](0001-shared-shell-with-overrides.md)).
