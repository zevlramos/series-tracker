---
name: theme-series
description: Pitch bold, divergent theme directions for an existing Series as prototypes flippable in the live Shell. Use when the user wants to theme or re-theme a Series ("design a theme for X"), or as create-series' go-bold alternative.
---

# theme-series

## Quick start

The maintainer names a published Series → you research its visual identity via a facet
subagent fan-out into a **Vibe Brief** → pitch N named **concept theses** → build each
approved thesis as a full **theme triple** (`theme.<key>.json` + `theme.<key>.css` +
optional `theme.<key>.js`) flippable in the live Shell → the maintainer picks, remixes,
re-steers, or refuses → the winner ships as the Series' real theme files.

Three refusable checkpoints (brief → deck → pitch), and refusing everything costs
nothing: the Series keeps the theme it already has.

## Workflow

### 0. Preconditions

The Series must be published: its slug in `series.json` and `series/<slug>/data.json`
present. If not, stop and point to create-series. A missing `theme.json`/`theme.css` is
fine — that's what this skill is for. Work in the issue worktree; serve the repo root
statically (`python3 -m http.server 8000`) and open `/series/<slug>/` to confirm the
Series renders before touching anything (no browser in the session? HTTP-200 checks on
the page and its assets are the fallback — and say the visual check is still owed).
If `series/<slug>/theme-brief.md` exists from a previous run, read it first and **stop
on a reuse offer** — reuse it as-is (skip to Step 2), refresh a facet with a steer, or
keep the current theme and end here. Never re-research past an existing brief unprompted.

### 1. Vibe research (facet subagent fan-out)

Dispatch **5 parallel subagents**, one per aesthetic facet — the facets map 1:1 onto what
the theme layers can express:

1. **Palette & light** → `theme.json` palette
2. **Typography & graphic language** → `theme.json` fonts, `theme.css` type treatment
3. **Materials & texture** → `theme.css`
4. **Motifs & iconography** → `theme.css`
5. **Mood & tone across eras** → thesis fodder

Each returns structured JSON with source URLs (facet definitions and prompt template in
[REFERENCE.md](REFERENCE.md)). Consolidate into a **Vibe Brief** at
`series/<slug>/theme-brief.md` (template in REFERENCE.md). A failed facet is noted in
the brief, never silently dropped.

**Checkpoint 1 — the brief.** Present it. The maintainer corrects it in prose, re-runs
any facet with a steer, or approves. Nothing is built from an unapproved brief — a wrong
brief contaminates every variant downstream.

### 2. Concept deck

From the approved brief, draft **N = 3** named concept theses (hard cap 5). Each thesis
is a one-paragraph pitch claiming exactly one **dominant material/metaphor** (template in
REFERENCE.md), honestly labeled for whether it needs a `theme.js` behavior layer and why.

**Divergence rule:** no two theses may share a dominant material/metaphor. Different
palettes on the same metaphor is wallpaper, not a deck — if two converge, redo one with
an explicit "do not use X" constraint. On a re-theme, the current theme's dominant
metaphor is the incumbent: read the existing `theme.css` (not just `theme.json`) to name
it, and the deck diverges from it rather than recoloring it, unless the maintainer says
they want the incumbent evolved.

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
- **`theme.<key>.js`** — only if the thesis' honest label said so: an ES module under
  the ADR-0017 contract (skeleton in REFERENCE.md). **CSS-first**: anything
  expressible in CSS stays in the `.css` file.

Wire the throwaway switcher (`theme-switcher.prototype.js` + a prototype-marked
`index.html`, both in REFERENCE.md): `?variant=<key>` selects a triple, a floating
bottom bar and ←/→ keys cycle. Verify each variant renders in the browser before pitching.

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
  restore the original `index.html`, commit the brief with a refusal verdict; if the
  Series never had a theme to keep, offer create-series' single-shot derivation.

### 5. Ship the winner & persist

1. Rename the winner's triple to `theme.json` / `theme.css` / `theme.js`; delete losing
   triples, the switcher, and the prototype `index.html`.
2. Regenerate `series/<slug>/index.html` (ship snippet in REFERENCE.md).
3. **If the winner ships a `theme.js`: run the parity verify before committing**
   (checklist in REFERENCE.md). It is browser work — `npm test` covers only the
   script-tag emission.
4. Append the **verdict** to `series/<slug>/theme-brief.md` — which theses were pitched,
   which won, why, and what was refused — and commit the brief with the theme files.
5. Post the verdict as a comment on the driving issue.
6. **Reusable-behavior checkpoint (ADR-0017):** if any shipped or demoed `theme.js`
   mechanism looks reusable by another Series, offer to file a "promote to shared Shell
   knob" issue. Never copy `theme.js` code between Series.

## Constraints

- **Theme files only** — this skill never touches `data.json`, `series.json`, or the
  publish gate. If the maintainer's feedback drifts into data ("that summary is wrong"),
  route it to update-series/curate-series.
- **`theme.js` is contract-bound** — the full progressive-enhancement contract lives in
  ADR-0017.
- **No new dependencies** — plain CSS/JS; web fonts via `@import url(...)` follow the
  existing `series/resident-evil/theme.css` pattern (ADR-0002/0003).
- **Structure and navigation stay in Layout Modes (ADR-0006/0010)** — a thesis that
  needs new page structure or navigation is a Layout-Mode conversation, surfaced
  explicitly, not smuggled into `theme.js`.
- **Pinned frame is a knob, not a recipe (ADR-0018)** — for a "chrome pinned to the
  viewport, content scrolls inside" design, set `frame: "pinned"` in `theme.json` and
  `--frame-inset` in `theme.css`. Never hand-roll the scroll containers in `theme.css`.
- **The jump index can be a menu (ADR-0020)** — for a long list, set
  `jumpIndex: "menu"` in `theme.json` and skin `.jump-menu*` in `theme.css`.
