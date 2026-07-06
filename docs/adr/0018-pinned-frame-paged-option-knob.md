# Pinned frame is a Paged option knob, not a Layout Mode

The dossier's "pinned folder, inner scroll" design shipped ([#32](https://github.com/zevlramos/series-tracker/issues/32) / PR #75) split across two layers coupled only by convention: the behavior (wheel routing, `--header-height`, tab scroll-into-view) in the shared Shell, the enabling CSS buried in `series/resident-evil/theme.css`. [#76](https://github.com/zevlramos/series-tracker/issues/76) flagged that as an [ADR-0010](0010-two-layer-theme-structure-vs-surface.md) violation — shared structure living in a per-Series file, rediscoverable only by reading RE's skin — and proposed extracting a shared **Layout Mode**.

## The decision

We extracted something narrower: **`frame: "pinned"` in `theme.json`** — an option knob *within* Paged, the same shape as `pageTurn: "3d"` — not a second `layoutMode` value.

A Layout Mode is one of the Shell's curated page *structures* ([ADR-0006](0006-layout-mode-theme-dimension.md)), and a pinned frame changes none of Paged's structure or navigation — TOC, one Entry per page, flip nav, and bookmark jump-index are untouched. It changes only the **scroll strategy**: document flow versus a frame pinned to the viewport with inner scroll. A second mode would fork every future Paged improvement across two enum values that differ by a handful of CSS rules.

The valid set is `["pinned"]`; absent/null means document flow. No speculative second value (ADR-0006).

## The plumbing/decoration split

- **Shared** (`style.css`, keyed off `html.frame-pinned`, which the Shell sets from `theme.json`): root overscroll kill, body inset padding, `#app` pinned to viewport height as a flex column, `.viewport` as the inner scroller. One parameter, `--frame-inset` — the margin around the frame (default `0px`) — so a theme supplies only the number and the padding and height math can never disagree.
- **Per-Series** (`theme.css`): everything look — *including* bookmark-bar scrollability, because it is inseparable from RE's bespoke vertical tab geometry (the default bar is horizontal, and the Shell's wheel routing feature-detects scroll containers, so it composes either way).

This satisfies ADR-0010's "mechanism shared, adoption per-Series" without minting a mode, and refines how its classification rule applies: a scroll/frame strategy inside an existing mode is a Paged option knob, not a new page structure.

## Considered options

- **New `layoutMode` value (`"paged-pinned"`)** — the issue's literal proposal; rejected: duplicates the Paged identity and starts a mode explosion over a scroll strategy.
- **Separate shared stylesheet** (`layouts/pinned-frame.css`, linked on opt-in) — rejected: a second sniff/link mechanism beside `theme.css`/`theme.js` for a few rules `style.css` can carry.
- **Status quo** (recipe stays in RE's `theme.css`) — rejected: exactly the convention-coupling #76 flagged; the next pinned Series would re-read RE's skin to find the recipe.
