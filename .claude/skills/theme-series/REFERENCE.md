# theme-series Reference

## Facet subagent prompt template

Adapt the Series name and facet. One subagent per facet, all in parallel
(`subagent_type: "general-purpose"`, named e.g. `"vibe-materials"`).

```
Research what makes the [SERIES NAME] franchise look, move and feel like itself, focusing ONLY on this facet:

[FACET — one of:]
- interaction, motion & sound: what players do over and over (open a map, sort an inventory, pick a menu row), how screens open, close and change, cursor and selection behavior, timing and easing, signature sounds, the small responses fans remember
- palette & light: signature colors, contrast levels, how scenes/UI are lit, era shifts in color grading
- typography & graphic language: logo treatments, box art type, in-game menus/HUD/inventory screens, rating plates, marketing type
- materials & texture: the physical surfaces the franchise is "made of" (paper, steel, VHS grain, stone, plastic...), wear and finish
- motifs & iconography: recurring symbols, emblems, ornaments, UI marks, shapes fans recognize instantly
- mood & tone across eras: how the feel evolved release-to-release; which era's look is iconic vs dated

Return ONLY a JSON object:
{
  "facet": "[FACET KEY]",
  "findings": [
    {
      "observation": "one concrete, specific fact — name the game/film/artifact it comes from",
      "source": "URL where this is verifiable (screenshot gallery, official art, wiki page)",
      "themeHint": "how this could land on a web page: an interaction, a transition with its timing, a CSS technique, a token value, or null"
    }
  ],
  "candidateTokens": {
    "palette": { "bg": "#…", "surface": "#…", "text": "#…", "accent": "#…" } | null,
    "fonts": { "heading": "css font stack", "body": "css font stack" } | null
  },
  "summary": "3-4 sentences: what this facet says about what makes [SERIES NAME] look and feel like itself"
}

Rules:
- Specific beats general: "RE1 inventory uses beveled dark-green slots" beats "dark horror palette".
- 6-12 findings. Every finding needs a source URL.
- candidateTokens only for the palette/typography facets; null otherwise.
- Web-safe or Google-Fonts-available font suggestions only (loaded via @import, no packages).
- If you cannot research the facet, return {"facet": "...", "error": "why"} — never fabricate.
```

## Vibe Brief template — `series/<slug>/theme-brief.md`

```markdown
# [Series Name] — Vibe Brief

> Produced by /theme-series on [date]. Sources inline. Verdict at the bottom.

## Interaction, motion & sound
[what fans remember doing, and how it moved and sounded, each with its source link]

## Palette & light
[synthesis + the strongest findings, each with its source link]

## Typography & graphic language
…

## Materials & texture
…

## Motifs & iconography
…

## Mood & tone across eras
…

## What makes it itself
[4-6 sentences — the identity thesis the concept deck draws from]

## Incomplete facets
[any facet whose research failed, and why — or "none"]

## Verdict
_(appended at the end of the session)_
- Theses pitched: [key — name — metaphor, one line each]
- Chosen: [key — name] because […; on a re-theme, how it diverges from the incumbent]  /  All refused because […]
- Mechanisms worth sharing through the Shell: […]
```

## Thesis template (concept deck, Checkpoint 2)

```markdown
### [key] — [Name]
**Metaphor:** [the one thing fans remember using]
**The list becomes:** […]
**An Entry becomes:** […]
**Moving between them:** [the transition, and how paging differs from opening]
**The data in it:** [what status, medium, branch, order and progress turn into]
**Signature detail:** [the one touch a fan would tell a friend about]
**On a phone:** [how it works at 390 px, by touch]
**Structure:** Paged with [options]  /  `view.js`, because […]
**Home panel:** [how the same idea shows on the home page]
**Draws from brief:** […]
```

## Craft rules

**Motion**
- Opening something may be a moment, up to about 1.5 seconds. Any key or tap skips it.
- Paging with Previous and Next happens constantly, so keep it under about 0.4 seconds.
- With reduced motion, show the end state at once (`src/modules/reduced-motion.js`
  in a `view.js`; a `theme.js` imports nothing from `src/` and calls `matchMedia` itself).
- Pause canvas and timer loops while they are off screen or the tab is hidden.

**Interaction**
- Hover effects need an equivalent for keyboard focus and for touch.
- A color or shape that carries meaning keeps that one meaning on every surface of the page.
- Sound stays off until the reader turns it on. Wrap `localStorage` in `try`: it can be blocked.

**Content**
- Every title and Recommended reason shows in full, on a phone too.
- Entries get added, removed and reordered. Lay out from the data, for any count. When a page
  names specific Entry ids (areas, chapters), skip ids that are gone, and add a test that
  fails when one disappears, as `tests/resident-evil-map.test.js` does.
- Covers are missing, slow, or oddly shaped. Design the coverless Entry in the metaphor.
- Handle every Medium in `CONTEXT.md`, including ones the Series lacks today.
- Draw original artwork. Escape data put into HTML with `src/modules/escape.js`.

**Paged only:** target the Shell's existing classes (`style.css`, `src/shell.js`) and win by
cascade order, not `!important`. `frame: "pinned"` pins the chrome and scrolls inside it, with
`--frame-inset` for the margin (ADR-0018). `jumpIndex: "menu"` suits a long list (ADR-0020).
`pageTurn: "3d"` turns pages like a book.

## view.js skeleton (ADR-0019 contract)

```js
// series/<slug>/view.js — draws the page as [metaphor] (ADR-0019).
import { esc } from '../../src/modules/escape.js';

export function createView(root, ctx) {
  root.innerHTML = '<main></main>';
  const main = root.querySelector('main');

  function renderList({ entries, order }) {
    main.innerHTML = `<h1>${esc(ctx.series.name)}</h1><ol>${entries.map((entry) => {
      const v = ctx.present(entry);
      return `<li class="toc-entry" data-entry-id="${esc(v.id)}">
        <a href="${esc(ctx.href({ entryId: v.id, order }))}">${esc(v.title)}</a>
        <p>${esc(v.recommendedReason)}</p> <span>${esc(v.statusLabel)}</span></li>`;
    }).join('')}</ol>`;
  }

  function renderEntry({ entry, order }) {
    const v = ctx.present(entry);
    main.innerHTML = `<a href="${esc(ctx.href({ order }))}">Back to the list</a>
      <h2 class="entry-title" tabindex="-1">${esc(v.title)}</h2>
      <p>${esc(v.statusLabel)}</p> <p>${esc(v.recommendedReason)}</p> <p>${esc(v.summary)}</p>`;
  }

  return {
    // Draw from `state` alone, synchronously. `prev` only picks the transition.
    render(state, prev) {
      if (state.mode === 'page') renderEntry(state);
      else renderList(state);
    }
  };
}
```

The skeleton leaves out order switching (`ctx.sorts`), Previous and Next, covers, dates and the
edit link. The finished page has them all.

## theme.js skeleton (ADR-0017 contract)

```js
// series/<slug>/theme.js — behavior on top of the Paged layout (ADR-0017).
// Deleting this file leaves a complete page. It never removes or replaces Shell
// DOM, intercepts navigation, reads or writes Series data, or imports from src/.
document.addEventListener('shell:render', (e) => {
  try {
    decorate(e.detail); // { mode: 'toc' | 'page', entryId, index, total }
  } catch (err) {
    console.warn('theme.js degraded to CSS-only:', err);
  }
});

// Runs after every render, and the Shell redraws its content each time, so
// adding twice must be harmless.
function decorate({ mode }) {}
```

## Ship checks

Work through these on the shipped page in a browser, and put anything unchecked in the pull request.

**The bar**
- [ ] With the name and colors hidden, a fan would still know the franchise from how it behaves
- [ ] Set beside every other Series, it moves and is structured differently
- [ ] The signature detail works, and is still pleasant the tenth time

**Works for everyone**
- [ ] 1440, 1000, 390 and 320 px wide: nothing cut off, no sideways scrolling
- [ ] Mouse, touch, and keyboard alone, with focus always visible
- [ ] Reduced motion on: everything reachable, nothing animates
- [ ] Every order, an Entry with no cover, an undated Entry, the longest title, the first and last Entry
- [ ] Opening, Back, refresh on an Entry, Left/Right, and Escape back to the same row
- [ ] No console errors

**Survives failure**
- [ ] With `theme.js` or `view.js` renamed away, the page is still complete and navigable
- [ ] With `home.js` renamed away, the home panel still works

**The home panel**
- [ ] 1440, 390 and 320 px wide, by mouse, touch and keyboard: every mark can be shown and its title opened
- [ ] The leave animation can be skipped, and Back returns to a clean home page
- [ ] Reduced motion on: nothing animates, and links open at once

## Domain vocabulary

Vocabulary per `CONTEXT.md`. Write "franchise" only for the franchise's own identity; the tracker
is a **Series**. Avoid: Skin, Style.
