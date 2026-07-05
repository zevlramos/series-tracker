# theme-series Reference

## Facet subagent prompt template

Adapt the Series name and facet. One subagent per facet, all five in parallel
(`subagent_type: "general-purpose"`, named e.g. `"vibe-materials"`).

```
Research the visual identity of the [SERIES NAME] franchise, focusing ONLY on this facet:

[FACET — one of:]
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
      "observation": "one concrete, specific visual fact — name the game/film/artifact it comes from",
      "source": "URL where this is verifiable (screenshot gallery, official art, wiki page)",
      "themeHint": "how this could land in a web theme: a CSS technique, token value, or null"
    }
  ],
  "candidateTokens": {
    "palette": { "bg": "#…", "surface": "#…", "text": "#…", "accent": "#…" } | null,
    "fonts": { "heading": "css font stack", "body": "css font stack" } | null
  },
  "summary": "3-4 sentences: what this facet says about what makes [SERIES NAME] look like itself"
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

## What makes it look like itself
[4-6 sentences — the identity thesis the concept deck draws from]

## Incomplete facets
[any facet whose research failed, and why — or "none"]

## Verdict
_(appended at the end of the session)_
- Theses pitched: [key — name — dominant metaphor, one line each]
- Chosen: [key — name] because […]  /  All refused because […]
- Structural ideas deferred to Layout-Mode/Shell-knob follow-ups: […]
```

## Thesis template (concept deck, Checkpoint 2)

```markdown
### [key] — [Name, e.g. "S.T.A.R.S. Dossier"]
**Dominant material/metaphor:** [exactly one — e.g. "aged paper case file"]
**Draws from brief:** [facet findings it builds on]
**In the Shell it feels like:** [2-3 sentences — TOC, entry pages, flips]
**Needs theme.js:** no  /  yes — [behavior and why CSS can't do it]
```

## File layout during the pitch (worktree only)

```
series/<slug>/
  theme.a.json  theme.a.css  [theme.a.js]     ← triple per thesis
  theme.b.json  theme.b.css
  theme.c.json  theme.c.css  [theme.c.js]
  theme-switcher.prototype.js                  ← throwaway
  index.html                                   ← temporarily prototype-marked
  theme-brief.md                               ← the one pitch artifact that ships
```

Prototype `index.html`: take the generated file and add one line before `</body>`:

```html
  <!-- PROTOTYPE — theme pitch in progress; regenerated at promote (theme-series) -->
  <script type="module" src="theme-switcher.prototype.js"></script>
```

## Switcher — `theme-switcher.prototype.js`

Throwaway, never committed. Edit `VARIANTS` to match the deck.

```js
// PROTOTYPE — theme-series pitch switcher. Delete at promote.
import { themeToCssVars } from '../../src/modules/theme-mapper.js';

const VARIANTS = [
  { key: 'a', name: 'S.T.A.R.S. Dossier' },
  { key: 'b', name: 'Umbrella Clinical' },
  { key: 'c', name: 'VHS Survival' },
];

const params = new URLSearchParams(location.search);
const idx = Math.max(0, VARIANTS.findIndex(v => v.key === params.get('variant')));
const current = VARIANTS[idx];

// Surface layer: this variant's css, loaded after style.css and any base theme.css.
const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = `theme.${current.key}.css`;
document.head.appendChild(link);

// Token layer: initShell writes the base theme.json vars exactly once at
// startup and never again, so variant tokens only need to win once, after them.
const variantTheme = await fetch(`theme.${current.key}.json`)
  .then(r => (r.ok ? r.json() : null)).catch(() => null);
const variantVars = variantTheme ? Object.entries(themeToCssVars(variantTheme)) : [];
function applyTokens() {
  for (const [prop, value] of variantVars) {
    document.documentElement.style.setProperty(prop, value);
  }
}
// Covers both orders: first render already happened during our fetch, or is
// still coming (the once-listener fires after initShell's base vars land).
document.addEventListener('shell:render', applyTokens, { once: true });
applyTokens();

// Behavior layer: the variant's theme.js, if the thesis has one.
import(`./theme.${current.key}.js`).catch(() => {});

// Floating switcher bar — obviously not part of the design being judged.
const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);' +
  'z-index:9999;display:flex;gap:12px;align-items:center;padding:8px 16px;' +
  'background:#111;color:#fff;border-radius:999px;font:14px system-ui;' +
  'box-shadow:0 4px 16px rgba(0,0,0,.4)';
bar.innerHTML = `<button id="pv-prev">←</button>` +
  `<span>${current.key.toUpperCase()} — ${current.name}</span>` +
  `<button id="pv-next">→</button>`;
document.body.appendChild(bar);

function go(delta) {
  const next = VARIANTS[(idx + delta + VARIANTS.length) % VARIANTS.length];
  params.set('variant', next.key);
  location.search = params.toString(); // full reload: honest render incl. that variant's theme.js
}
bar.querySelector('#pv-prev').addEventListener('click', () => go(-1));
bar.querySelector('#pv-next').addEventListener('click', () => go(1));
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') go(-1);
  if (e.key === 'ArrowRight') go(1);
});
```

Notes:

- Variant switches do a **full reload** on purpose — no teardown bugs, and `?variant=` stays shareable/reload-stable.
- `pageTurn` is applied by `initShell` from the base `theme.json` before the switcher can
  override it. If a variant differs on `pageTurn`, temporarily copy that variant's json
  over `theme.json` to feel it, and restore after.

## theme.js skeleton (ADR-0017 contract)

```js
// series/<slug>/theme.js — Experiential behavior (ADR-0017).
// Contract: enhance only. The page must work identically with this file deleted.
// shell:render is the ONLY hook — no polling, no Shell-internal imports, no
// navigation interception, no data reads/writes. CSS-first: if theme.css can
// express it, it does not belong here.
document.addEventListener('shell:render', (e) => {
  try {
    decorate(e.detail); // { mode: 'toc' | 'page' }
  } catch (err) {
    console.warn('theme.js degraded to CSS-only:', err);
  }
});

function decorate({ mode }) {
  // Idempotent — runs after EVERY render (the Shell wipes the viewport on each
  // flip). Guard against double-adding; never remove or replace Shell DOM.
}
```

## Parity verify checklist (required when theme.js ships)

Serve the repo root, then load `/series/<slug>/` **with `theme.js` temporarily renamed away**
(or blocked in devtools) and confirm, against the themed version:

- [ ] TOC renders with all entries; clicking an entry opens its page
- [ ] Prev / Next / Contents buttons and bookmark tabs all navigate
- [ ] Sort toggles switch orderings
- [ ] Status labels and progress count unchanged
- [ ] No console errors from the Shell
- [ ] Restore `theme.js`; page enhances without breaking any of the above

## Promote snippet

```bash
cd series/<slug>
mv theme.<winner>.json theme.json
mv theme.<winner>.css  theme.css
mv theme.<winner>.js   theme.js        # only if the winner has one
rm -f theme.[a-e].json theme.[a-e].css theme.[a-e].js theme-switcher.prototype.js
```

```js
import { renderSeriesIndex } from '../../pipeline/render-series-index.js';
import { detectThemeLayers } from '../../pipeline/detect-theme-layers.js';
import { writeFileSync } from 'node:fs';

writeFileSync(`series/${slug}/index.html`,
  renderSeriesIndex(name, detectThemeLayers(`series/${slug}`)));
```

## Domain vocabulary

Use terms from `CONTEXT.md`: Series, Entry, Shell, Theme, Visual token, Layout Mode,
`theme.css` (Experiential surface), `theme.js` (Experiential behavior). Do not use:
Franchise (say "the Series' franchise identity" only when discussing research), Skin
(say Experiential layer), Style.

## ADR cross-references

- **0001** — shared Shell; overrides are hatches, not forks
- **0002/0003** — no build step, zero npm dependencies
- **0006** — Layout Mode owns structure/navigation; `"paged"` only at launch
- **0010** — two-layer theme; structure-vs-surface classification checkpoint
- **0017** — `theme.js` third layer; progressive-enhancement contract; `shell:render`; reusable behavior is promoted to a Shell knob, never copied
