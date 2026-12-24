# create-series Reference

## Draft schema

The Draft is pipeline-internal JSON persisted at `.drafts/<slug>.json`. Review-only fields are stripped by `draftToSeriesData` before generation.

```json
{
  "slug": "string",
  "name": "string",
  "orderRationale": "string — why this overall recommended ordering",
  "incompleteMedia": ["string — media whose research did not finish"],
  "entries": [
    {
      "id": "string — content-derived via deriveEntryId",
      "title": "string",
      "medium": "game|novel|comic|film|show|stagePlay|podcast|audio|video",
      "branch": "mainline|spinoff",
      "releaseDate": "string|null — YYYY-MM-DD",
      "recommendedOrder": "integer",
      "recommendedReason": "string",
      "chronologicalOrder": "integer|null",
      "loreDate": "string|null — in-universe date, YYYY, YYYY-MM or YYYY-MM-DD; years always four digits (0007)",
      "_loreDateResearch": "{ loreDate, source, note } — where the date came from or why it is blank; review scratch, stripped at publish",
      "summary": "string",
      "image": "string|null — local asset path",
      "imageUrl": "string|null — remote cover URL",
      "status": "boolean — always false for new Series",
      "sources": ["string — citation URLs, at least one"],
      "confidence": "high|low",
      "confidenceReason": "string|null — why low; null when high",
      "versionGroup": "string|null — shared content-derived slug linking the versions of one work (e.g. 're1'); null when standalone (ADR-0014)",
      "excluded": "boolean — always false out of research; only the maintainer's version card sets true (ADR-0014)",
      "versionNote": "string|null — e.g. '2019 remake of the 1998 original'; review scratch, stripped at publish",
      "sourceNotes": "string|null — e.g. 'Wikipedia + Fandom corroborate'"
    }
  ]
}
```

## Pipeline modules

| Module | Signature | Purpose |
|--------|-----------|---------|
| `check-precondition.js` | `checkPrecondition(registry, slug) → {ok}∣{ok:false, error}` | Refuse create if slug exists |
| `derive-entry-id.js` | `deriveEntryId(title, {disambiguator?}) → slug` | Stable content-derived id |
| `apply-lore-dates.js` | `applyLoreDates(entries, findings) → entries` | Fill `loreDate` from research; a date without a valid format and a source link stays blank |
| `validate-draft.js` | `validateDraft(draft) → {ok, draft}∣{ok:false, error}` | Validate full Draft shape |
| `draft-to-series-data.js` | `draftToSeriesData(draft) → dataJsonObject` | Strip review fields → data.json |
| `append-to-registry.js` | `appendToRegistry(registry, {slug, name}) → registry` | Idempotent series.json append |
| `render-series-index.js` | `renderSeriesIndex(name, {hasThemeCss?, hasThemeJs?, hasViewJs?}) → htmlString` | Template substitution for index.html; the flags include the `theme.css` `<link>`, the `theme.js` module script (ADR-0017), and the `view.js` import that replaces the Paged layout (ADR-0019). Sniff them via `detectThemeLayers`, don't hand-roll |
| `detect-theme-layers.js` | `detectThemeLayers(seriesDir) → {hasThemeCss, hasThemeJs, hasViewJs}` | The one home for sniffing a Series' optional theme layers; pass its result to `renderSeriesIndex` |
| `flag-low-trust-source.js` | `hasOnlyLowTrustSources(sources) → boolean` | True if all sources match low-trust domains |
| `render-draft-markdown.js` | `renderDraftMarkdown(draft) → string` | Draft → review Markdown, flagged Entries first |
| `build-theme.js` | `buildTheme({layoutMode?, tokens}) → themeObject` | Assemble tokens into theme.json shape; defaults layoutMode to `"paged"`, fills missing heroImage/background with null |
| `validate-theme.js` | `validateTheme(theme) → {ok, theme}∣{ok:false, error}` | Validate theme.json shape: layoutMode enum, palette 4 keys, fonts 2 keys, heroImage/background present |

## Output files

| File | Content |
|------|---------|
| `series/<slug>/data.json` | The 16-field Entry array (curate-series REFERENCE.md whitelist) — must pass `parseSeries` |
| `series/<slug>/index.html` | Shell bootstrap page with correct `<title>` |
| `series/<slug>/theme.json` | Placeholder tokens, only if theme-series is deferred; theme-series owns every other look and behavior file |
| `series.json` | Registry — `[{slug, name}]`, append-only |

## Stage code snippets

### Stage 0 — Precondition + resumability

```js
import { checkPrecondition } from '../../pipeline/check-precondition.js';
import { deriveEntryId } from '../../pipeline/derive-entry-id.js';
import { readFileSync, existsSync } from 'node:fs';

const slug = deriveEntryId(name);
const registry = JSON.parse(readFileSync('series.json', 'utf8'));
const check = checkPrecondition(registry, slug);
// If check.ok === false → abort, tell user to run update-series
```

**Resumability:**

```js
import { validateDraft } from '../../pipeline/validate-draft.js';

const draftPath = `.drafts/${slug}.json`;
if (existsSync(draftPath)) {
  const saved = JSON.parse(readFileSync(draftPath, 'utf8'));
  const result = validateDraft(saved);
  if (result.ok) {
    // Skip to Stage 4 (Review) — research is already done
    // Tell the user: "Found a saved Draft with N entries. Jumping to review."
  } else {
    // Saved Draft is stale or invalid (result.error). Warn the user and proceed
    // with fresh research as if no Draft existed.
  }
}
```

### Stage 2 — Subagent prompt template

Adapt the franchise name and medium:

```
Research all [MEDIUM] entries in the [FRANCHISE NAME] franchise.

For each entry found, return a JSON array of objects with these fields:
- title: string — the official title. For remakes/remasters, include the year in parentheses to disambiguate (e.g. "Resident Evil 2 (2019)")
- medium: "[MEDIUM]"
- branch: "mainline" or "spinoff" — mainline if it's part of the core narrative, spinoff otherwise
- releaseDate: "YYYY-MM-DD" or null if unknown
- summary: 2-3 sentence plot/content summary
- imageUrl: a URL to official cover art or a reliable image, or null if not confidently found. Never download images. A Fandom link (static.wikia.nocookie.net) needs its /revision/latest/scale-to-width-down/600 form; the full-size one can return a grey placeholder.
- sources: array of 1+ URLs you used to verify this entry exists and get its details. Prefer authoritative sources (Wikipedia, official sites, established databases like IGDB/TMDB/GoodReads). Every entry MUST have at least one source URL.
- confidence: "high" or "low" — use "low" if: only one weak source exists, the entry's existence is ambiguous, sources disagree on key facts, or the entry is obscure with limited coverage
- confidenceReason: string explaining why confidence is low, or null if high
- versionNote: if this is a remake, remaster, or alternate version, describe its relationship to the original (e.g. "2019 remake of the 1998 original"). null if standalone.
- versionGroup: if this entry is one of several alternative versions of the SAME underlying work (an original and its remake(s)/remaster(s)/port(s)), give a short, stable, content-derived slug naming the base work (e.g. "re1" for the 1996/2002/2015 releases of Resident Evil 1) — the SAME exact string on every member of the group. null if this work has no alternative versions. Derive the slug from the base work itself; do not parse it from titles or ids.
- sourceNotes: brief note on source corroboration (e.g. "Wikipedia + IGDB corroborate"), or null

Important:
- Remakes and remasters are DISTINCT entries — never collapse them with the original
- Include the disambiguating year in the title for any remake/remaster
- GROUP the versions of one work: every alternative version of the same underlying work carries the SAME versionGroup slug; a standalone work carries null. This only FLAGS the lineage for review — never drop or exclude any version; return every one as its own entry.
- Be thorough: find everything, including lesser-known entries
- If you cannot complete research (e.g. too many results, unclear scope), return what you have and note the limitation

Return ONLY the JSON array, no other text.
```

### Lore-date prompt

For Step 3.5. Fill in the franchise and list every Entry's `id`, `title`, `medium` and `summary`:

```
Find when the events of each of these [FRANCHISE NAME] entries are set, in-universe.

[ENTRIES]

Return a JSON array with one object per entry:
- id: copied exactly from the list
- loreDate: "YYYY", "YYYY-MM" or "YYYY-MM-DD", or null
- source: the URL of the page that gives this date, or null when loreDate is null
- note: one sentence, or null. Say why a date is blank when sources disagree (give each date and who says it), or how you read a date that needed interpreting.

Rules:
- loreDate is when the story takes place, never when the entry was released.
- Open the source and check that it gives the date. Do not work from memory.
- A source that places an entry against another dated entry ("two years after the first game") counts. Work out the date, cite that page, and show the sum in the note, naming the page that dates the other entry.
- Be only as precise as the source. "Autumn 1998" is "1998", with the season in the note.
- An entry that spans a period gets the date its main story begins.
- Use the franchise's own main calendar for every entry, and write years with four digits: year 7 is "0007". If an entry is dated only in another calendar or era that can't be placed on the main one, return null and say so in the note.
- If reliable sources disagree, return null and describe the disagreement. Do not pick one.
- If no source gives a date, return null. A blank is a correct answer; a guess is not.

Return ONLY the JSON array, no other text.
```

### Stage 5 — Generate imports

```js
import { validateDraft } from '../../pipeline/validate-draft.js';
import { draftToSeriesData } from '../../pipeline/draft-to-series-data.js';
import { appendToRegistry } from '../../pipeline/append-to-registry.js';
import { renderSeriesIndex } from '../../pipeline/render-series-index.js';
import { parseSeries } from '../../src/modules/parse-series.js';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
```

### Placeholder theme

Only when the maintainer defers theme-series, which otherwise writes this file.

```js
import { buildTheme } from '../../pipeline/build-theme.js';
import { validateTheme } from '../../pipeline/validate-theme.js';
import { writeFileSync } from 'node:fs';

const theme = buildTheme({
  tokens: {
    palette: { bg: '...', surface: '...', text: '...', accent: '...' },
    fonts: { heading: '...', body: '...' }
  }
});

const result = validateTheme(theme);
if (!result.ok) throw new Error(`Invalid theme: ${result.error}`);

writeFileSync(`series/${slug}/theme.json`, JSON.stringify(theme, null, 2));
```

## Domain vocabulary

Use terms from `GLOSSARY.md`: Series, Entry, Medium, Branch, Status, Shell, Theme, Layout Mode, Draft, Source, Version group, Excluded. Do not use: Franchise, Title (for Entry name), Item, Work.

## ADR cross-references

- **0004** — Checkpointed research pipeline (discovery → research → Draft → approval → generate)
- **0006** — Layout Mode: `"paged"` only at launch
- **0007** — Remakes are distinct Entries, no schema link
- **0008** — Draft is structured, durable, review-enriched
- **0009** — Stable content-derived ids; update matching is semantic
- **0010** — Theme layers: `theme.json` (Visual tokens) + optional `theme.css` (Experiential surface)
- **0014** — Versions of one work share a durable `versionGroup` slug; research flags the grouping but never sets `excluded` (the maintainer decides on the version card)

## Golden fixture

`tests/fixtures/resident-evil-draft.json` — hand-authored RE Draft. The acceptance bar: generated output renders in the Shell and matches or improves on the original hand-seed at `series/resident-evil/`.
