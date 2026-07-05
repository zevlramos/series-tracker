---
name: theme-series
description: Design a bold, franchise-distinct theme for an existing Series by researching its visual identity and pitching drastically different theme prototypes in the live Shell. Use when the user wants to theme or re-theme a Series ("design a theme for X", "make X look like the franchise", "pitch theme directions"), or when create-series offers the go-bold alternative to its single-shot derivation.
---

# theme-series

## Quick start

The maintainer names a published Series → you research its visual identity via a facet
subagent fan-out into a **Vibe Brief** → pitch N named **concept theses** → build each
approved thesis as a full **theme triple** (`theme.<key>.json` + `theme.<key>.css` +
optional `theme.<key>.js`) flippable in the live Shell → the maintainer picks, remixes,
re-steers, or refuses → the winner is promoted by rename to the Series' real theme files.

Three refusable checkpoints (brief → deck → pitch), and refusing everything costs
nothing: the Series keeps the theme it already has.

## Workflow

### 0. Preconditions

The Series must be published: its slug in `series.json` and `series/<slug>/data.json`
present. If not, stop and point to create-series. A missing `theme.json`/`theme.css` is
fine — that's what this skill is for. Work in the issue worktree; serve the repo root
statically (`python3 -m http.server 8000`) and open `/series/<slug>/` to confirm the
Series renders before touching anything. If `series/<slug>/theme-brief.md` exists from a
previous run, read it first and offer to reuse it (skip to Step 2) instead of re-researching.

### 1. Vibe research (facet subagent fan-out)

Dispatch **5 parallel subagents**, one per aesthetic facet — the facets map 1:1 onto what
the theme layers can express:

1. **Palette & light** — colors, contrast, how the franchise is lit → `theme.json` palette
2. **Typography & graphic language** — logos, box art, in-game menus/HUD → `theme.json` fonts, `theme.css` type treatment
3. **Materials & texture** — what surfaces the franchise is "made of" → `theme.css`
4. **Motifs & iconography** — recurring symbols, marks, ornament → `theme.css`
5. **Mood & tone across eras** — how the feel evolved; which era is iconic → thesis fodder

Each returns structured JSON with source URLs (prompt template in
[REFERENCE.md](REFERENCE.md)). Consolidate into a **Vibe Brief** at
`series/<slug>/theme-brief.md` (template in REFERENCE.md). A failed facet is noted in
the brief, never silently dropped.

**Checkpoint 1 — the brief.** Present it. The maintainer corrects it in prose, re-runs
any facet with a steer, or approves. Nothing is built from an unapproved brief — a wrong
brief contaminates every variant downstream.

### 2. Concept deck

From the approved brief, draft **N = 3** named concept theses (hard cap 5). Each thesis
is a one-paragraph pitch: a name, the **dominant material/metaphor** it claims, what it
draws from the brief, what the Shell will feel like, and — honestly labeled — whether it
needs a `theme.js` behavior layer and for what.

**Divergence rule:** no two theses may share a dominant material/metaphor. Different
palettes on the same metaphor is wallpaper, not a deck — if two converge, redo one with
an explicit "do not use X" constraint.

**Checkpoint 2 — the deck.** The maintainer approves, culls, swaps, or re-steers theses
("drop 2, give me something built on the RE4 attaché case instead") before any CSS
exists. A re-steered slot gets a fresh facet-scoped research pass with the steer, not a
blind rewrite.

### 3. Build the variants

For each approved thesis (key `a`, `b`, `c`…), author a full **theme triple** in
`series/<slug>/`:

- **`theme.<key>.json`** — tokens via `buildTheme` + `validateTheme` (each thesis owns
  its own palette and fonts; shared tokens would undercut divergence).
- **`theme.<key>.css`** — the surface skin. Same craft rules as create-series Step 6:
  target the Shell's existing DOM classes, win by cascade order not `!important`, never
  assume custom DOM.
- **`theme.<key>.js`** — only if the thesis' honest label said so. An ES module obeying
  the ADR-0017 contract: listen for `shell:render`, enhance only, degrade to the
  CSS-only look on failure. Skeleton in REFERENCE.md. **CSS-first**: anything
  expressible in CSS stays in the `.css` file.

Wire the throwaway switcher (`theme-switcher.prototype.js` + a prototype-marked
`index.html`, both in REFERENCE.md): `?variant=<key>` selects a triple, a floating
bottom bar and ←/→ keys cycle, reload-stable and shareable. Verify each variant renders
in the browser before pitching.

### 4. Pitch & decide

Hand over the URL and the variant keys, each with its one-line thesis and its honest
labels. The maintainer flips through against real data in the real Shell. Four moves,
all first-class:

- **Pick** → evolve loop: targeted feedback rounds on the winning variant, re-rendered
  live, until approved.
- **Remix** — "the paper texture from A with B's palette" → compose it as a new variant,
  add it to the switcher, keep flipping. This is usually the real answer.
- **Re-steer** — kill a slot; its replacement goes back through Step 1's research with
  the maintainer's steer, gets a new thesis (mini Checkpoint 2), and is rebuilt.
- **Refuse all** → deterministic fallback: delete every variant file and the switcher,
  restore the original `index.html`, commit the brief with a refusal verdict. The Series
  keeps its current theme; if it never had one, offer create-series' single-shot
  derivation. Refusing must never feel like it wasted the session — the brief persists.

### 5. Promote & persist

1. Rename the winner's triple to `theme.json` / `theme.css` / `theme.js`; delete losing
   triples, the switcher, and the prototype `index.html`.
2. Regenerate `series/<slug>/index.html` with
   `renderSeriesIndex(name, { hasThemeCss: true, hasThemeJs })`.
3. **If the winner ships a `theme.js`: run the parity verify before committing** — load
   the Series with `theme.js` removed/blocked and confirm TOC, page flips, sorts, and
   statuses all work identically (checklist in REFERENCE.md). The npm-testable part
   (script-tag emission) is already covered by `tests/render-series-index.test.js`; the
   parity check is browser work, per the repo's "Shell is verified in the browser"
   practice.
4. Append the **verdict** to `series/<slug>/theme-brief.md` — which theses were pitched,
   which won, why, and what was refused — and commit the brief with the theme files.
5. Post the verdict as a comment on the driving issue (the #16 pattern).
6. **Reusable-behavior checkpoint (ADR-0017):** if any shipped or demoed `theme.js`
   mechanism looks reusable by another Series, offer to file a "promote to shared Shell
   knob" issue. Never copy `theme.js` code between Series.

## Constraints

- **Theme files only** — this skill never touches `data.json`, `series.json`, or the
  publish gate. If the maintainer's feedback drifts into data ("that summary is wrong"),
  route it to update-series/curate-series.
- **`theme.js` is contract-bound (ADR-0017)** — enhance only, deletable, contained
  failures, CSS-first, `shell:render` is the only hook. Parity verify before it ships.
- **Divergence is enforced at the thesis level** — distinct dominant material/metaphor
  per thesis; N = 3 default, 5 max.
- **Every checkpoint is refusable AND re-steerable** — a dismissal without a steer is
  honored; a steer re-enters research, never a blind rewrite. Refuse-all is free.
- **The brief always persists** — `series/<slug>/theme-brief.md` with sources and
  verdict is committed even on refuse-all; research is the expensive artifact.
- **Throwaway is never committed** — losing triples, the switcher, and the prototype
  `index.html` die in the worktree.
- **No new dependencies** — plain CSS/JS; web fonts via `@import url(...)` follow the
  existing `series/resident-evil/theme.css` pattern (ADR-0002/0003).
- **Structure and navigation stay in Layout Modes (ADR-0006/0010)** — a thesis that
  needs new page structure or navigation is a Layout-Mode conversation, surfaced
  explicitly, not smuggled into `theme.js`.
