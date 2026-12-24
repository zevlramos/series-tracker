---
name: theme-series
description: Design a Series' page and home panel so they embody its franchise, in interaction and motion as well as look, by pitching divergent concepts as working prototypes. Use when the user wants to theme, re-theme or redesign a Series ("design a page for X"), or when create-series reaches its theme step.
---

# theme-series

## The bar

Each page should feel as if a masterful front-end designer who is a **fan** of the franchise
made it: unlike any other Series here, and excellent to use, not only to look at. It stays a
pure front end over static JSON (ADR-0022).

Two shipped pages set the level (Step 2 has you study them):

- **Resident Evil** is the in-game map screen. Its structure is its own, drawn by `view.js`.
- **Final Fantasy 7** is the 1997 main menu. The standard Paged structure already is that
  menu, so it uses Paged with options and a `theme.js`.

Learn the level from them, and leave their ideas to them.

## Workflow

Three refusable checkpoints: brief, deck, pitch. Refusing everything leaves the Series as it was.

### 0. Preconditions

The slug is in `series.json` and `series/<slug>/data.json` exists; otherwise stop and point to
create-series. Serve the repo root (`python3 -m http.server 8000`) and open `/series/<slug>/`
in a browser. Every later step is judged in a browser, so if none is available, say so now.

If `series/<slug>/theme-brief.md` exists, stop and offer: reuse it, refresh a facet with a
steer, or keep the current theme and end here. A reused brief that lacks the interaction facet
gets that one facet researched.

### 1. Research the franchise

Dispatch one parallel subagent per facet, using the prompt and facet list in
[REFERENCE.md](REFERENCE.md).

Consolidate into a **Vibe Brief** at `series/<slug>/theme-brief.md`. Record a failed facet in
the brief.

**Checkpoint 1, the brief.** The maintainer corrects it, re-runs a facet, or approves it. Build
only from an approved brief.

### 2. Concept deck

First use the two pages above in the browser, and read their `theme.css` and `view.js` or
`theme.js`.

Draft **3** theses (cap 5) with the template in REFERENCE.md. Start each from something a fan
remembers **using**: a map screen, a save room, an inventory, a radio. Name that one
**metaphor**, then say what the list becomes, what an Entry becomes, and how the reader moves
between them. Materials and colors follow from it.

- **Diverge.** Theses differ in metaphor *and* in how you move through them. If two would feel
  the same with their colors swapped, replace one. On a re-theme, diverge from the current
  page too, unless the maintainer wants it evolved.
- **Stretch.** At least one thesis has a structure of its own (`view.js`).
- **Use the data.** Status, medium, branch, order, dates and progress should mean something in
  the metaphor, as red and blue rooms do on the Resident Evil map.

**Checkpoint 2, the deck.** The maintainer approves, culls, swaps or re-steers theses before
any code exists. For a re-steered thesis, research only the facets its steer touches.

### 3. Build the pitches

Each approved thesis is a folder, `series/<slug>-pitch-<key>/` (key `a`, `b`, `c`…), holding
`pitch.json` (`{"name": "…"}`) and the real files it would ship:

| File | Holds |
| --- | --- |
| `theme.json` | Tokens and Paged options, via `buildTheme` + `validateTheme` |
| `theme.css` | The look, and any motion CSS can do |
| `theme.js` | Behavior added to the Paged layout (contract: ADR-0017) |
| `view.js` | A page structure of its own, in place of Paged (contract: ADR-0019) |

Pick the structure from the metaphor: Paged when the metaphor already is a list with a page
per Entry, `view.js` when it is anything else. A pitch has `theme.js` or `view.js`, not both.
Split a large `view.js` into modules beside it. [REFERENCE.md](REFERENCE.md) has the **craft
rules** and a skeleton for each.

```bash
node pipeline/theme-pitches.js sync <slug>   # after adding a pitch or a layer
```

This copies in the live data, writes each index page with a switcher, and prints the paths.
Try every pitch in the browser at desktop and phone width, list and Entry, before showing it.

### 4. Pitch and decide

Hand over the addresses, each with its one-line thesis. The maintainer has to feel the motion,
so give them something they can use, not only screenshots. If the session may end before they
answer, commit the pitches on the working branch; shipping and refusing both delete them.

- **Pick**: refine the winner in feedback rounds until approved.
- **Remix** ("A's map with B's sound"): build it as a new pitch. This is usually the real answer.
- **Re-steer**: replace one pitch, starting with research into the facets its steer touches.
- **Refuse all**: run `node pipeline/theme-pitches.js clean <slug>`, record the refusal in the
  brief, and commit it.

### 5. Ship the winner

1. `node pipeline/theme-pitches.js ship <slug> <key>` replaces the theme layers, regenerates
   `index.html` and deletes the pitches. Remove any helper modules only the old page used,
   with their tests.
2. Build the **home panel** from the same metaphor: `home.css`, and `home.js` for behavior
   (contract: ADR-0021). Include how the reader leaves the home page for this Series.
3. Run `/simplify`, then pass every line of the **ship checks** in REFERENCE.md, and `npm test`.
4. Append the verdict to `theme-brief.md`: what was pitched, what won and why, what was refused.
5. Open a pull request with the winner's pictures, and link it on the
   driving issue if there is one.

If a mechanism turns out not to belong to this franchise, offer to move it into the Shell as an
option, as the jump menu was (ADR-0020). Share it that way instead of copying it between Series.

## Constraints

- **Look and behavior only.** Data feedback ("that summary is wrong") goes to update-series.
- **The Shell owns** data, the address, history, paging keys, focus and scroll memory.
- **No dependencies or build step** (ADR-0002). Web fonts load with `@import url(...)`.
