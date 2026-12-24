# Per-Series behavior is a sanctioned third theme layer — `theme.js` under a progressive-enhancement contract

_Refined by [ADR-0019](0019-series-views-over-a-shared-core.md): this contract covers a `theme.js` on top of the Paged layout. A Series that needs its own structure uses `view.js` instead._

The [#16 theme spike](https://github.com/zevlramos/series-tracker/issues/16) showed that franchise identity lives in texture, structure, and **motion** — and [ADR-0010](0010-two-layer-theme-structure-vs-surface.md) split the first two across `theme.css` (bespoke surface) and Layout Modes (shared structure), leaving behavior with exactly one home: a shared Shell mechanism behind a `theme.json` knob (e.g. `pageTurn: "3d"`). Designing the theme-pitch skill ([#33](https://github.com/zevlramos/series-tracker/issues/33)) surfaced the gap in that split: bold theme directions routinely want **series-specific ambient behavior** — decoration that reacts to page flips, atmosphere with state, motion CSS can't express — that is genuinely one-off, with no plausible second customer. Routing every such idea through a shared Shell knob prices each bespoke flourish as Shell work, so directions quietly flatten to what CSS can do. Nothing technical blocks per-series JS (no build step; it's a script tag) — the block was [ADR-0001](0001-shared-shell-with-overrides.md)'s policy, whose fear is real: bespoke JS can break the guaranteed UX and stop Shell improvements from propagating. The maintainer chose to sanction the layer and defuse the fear with a contract instead of a ban.

## The decision

A Series may ship `series/<slug>/theme.js` — an **Experiential-behavior layer** beside `theme.css`'s Experiential surface. The generated `index.html` loads it as an ES module after the Shell bootstrap (`renderSeriesIndex(name, { hasThemeJs: true })`; the curation server sniffs for the file on republish exactly as it does `theme.css`). It lives under a five-point **progressive-enhancement contract**:

1. **Enhance, never own.** `theme.js` may decorate, animate, add atmosphere DOM, and react to Shell events. It must never remove or replace Shell DOM, intercept the Shell's navigation, or read/write series data.
2. **Deletable.** The Series must remain fully usable — TOC, page flips, sorts, statuses — with `theme.js` deleted. That parity is the review bar: verify in a browser with the file removed before the file ships.
3. **Contained failures.** Loading as a separate module already isolates a top-level throw from the Shell; `theme.js` additionally guards its own event handlers and async work so its failure degrades to the CSS-only look, never a broken page.
4. **CSS-first.** Anything expressible in `theme.css` goes there. `theme.js` exists only for what CSS cannot do.
5. **Reusable ideas get promoted, not copied.** When a `theme.js` mechanism looks reusable by another Series, that is surfaced as an explicit "promote to a shared Shell knob?" choice — ADR-0010's classification checkpoint inverted: behavior is bespoke by default and shared by deliberate promotion, never duplicated across Series folders.

**The Shell's side of the contract** is one sanctioned signal: `shell.js` dispatches a bubbling `shell:render` CustomEvent from the root after each content render. `theme.js` listens for that; it does not poll, monkey-patch, or import Shell internals. Coupling is strictly one-way — the Shell never knows whether a `theme.js` exists, so Shell improvements keep propagating to every Series.

## How this refines the earlier ADRs

- **[ADR-0001](0001-shared-shell-with-overrides.md)** — the override hatch was "a `theme.css` and custom section partials"; it now includes `theme.js`. The anti-snowflake goal stands and is enforced by the contract (deletable, one-way coupling) rather than by prohibition.
- **[ADR-0010](0010-two-layer-theme-structure-vs-surface.md)** — the classification rule gains a third clause: **shared structure/navigation → Layout Mode; bespoke surface → `theme.css`; bespoke behavior → `theme.js` under the contract.** The human checkpoint survives with its polarity flipped for behavior: instead of "structural ask → stop and ask shared-vs-bespoke," the question is asked when a bespoke behavior starts looking reusable.
- **[ADR-0006](0006-layout-mode-theme-dimension.md)** — untouched. Navigation and page structure remain Layout-Mode territory; `theme.js` may not reimplement or intercept them (contract point 1).

## Considered options

- **Keep behavior Layout-Mode-only (status quo)** — rejected. Every one-customer flourish becomes Shell work or dies in the pitch; #16 already proved motion/behavior is where franchise identity actually lands, so this systematically flattens the boldest directions.
- **Full takeover (theme.js may own the page)** — rejected. Sacrifices the guaranteed UX and Shell-improvement propagation — the two things ADR-0001 exists to protect, and the reason "independent site per Series" was rejected in the first place.
- **A sandboxed plugin API (registered callbacks only, no DOM access)** — rejected. Requires designing and forever maintaining an extension API before any theme ships, and the API would perpetually lag what themes want. The contract plus the deletion-parity check buys the same safety without the API surface.
- **Surface-only prototypes with behavior pitched as prose** — rejected by the maintainer during the #33 design session. Directions that live on motion undersell as prose; choosing one requires feeling the behavior live.
