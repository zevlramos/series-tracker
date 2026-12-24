---
name: update-series
description: Refresh an existing Series with newly released titles without clobbering the maintainer's curation. Use when the user wants to update or refresh a Series, or add new entries to an existing franchise.
---

# update-series

## Quick start

User names an existing Series → you re-research, semantically align fresh results to
existing Entries, diff, get field-by-field approval, then **delegate to
[curate-series](../curate-series/SKILL.md)** with the existing Entries as the starting
set. It merges (preserving curation), runs the 6-phase wizard, and publishes through the
`parseSeries` gate. An update is the unified pipeline with a non-empty starting set
(ADR-0012).

## Workflow

### 0. Load existing Series

Read the existing `series/<slug>/data.json` and validate it:

```js
import { parseSeries } from '../../src/modules/parse-series.js';
import { readFileSync } from 'node:fs';

const raw = readFileSync(`series/${slug}/data.json`, 'utf8');
const parseResult = parseSeries(raw);
if (!parseResult.ok) {
  // Abort — existing data is corrupt
  throw new Error(`Existing data.json failed validation: ${parseResult.error}`);
}
const existingSeries = parseResult.series;
```

### 1. Re-research

Reuse the create-series research pipeline: discover media, fan out per-medium subagents, consolidate results. The output is a flat list of fresh Entry objects with `id`, `title`, `medium`, `branch`, `releaseDate`, `summary`, `image`, `imageUrl`, and `sources`.
Include the [lore-date pass](../create-series/SKILL.md#35-research-the-lore-dates), which adds
`loreDate` and its source.

Mint ids for fresh entries with `deriveEntryId` — these are provisional and may be replaced during alignment.

### 2. Semantic alignment (LLM)

Match fresh results to existing Entries by **meaning** — normalized title + release date + medium — not by id string equality (ADR-0009). Web-research titles drift between runs, so exact matching is fragile.

Produce an alignment structure:

```js
const alignment = {
  matches: [
    { existingId: 'resident-evil-2002', freshEntry: { /* fresh fields */ } },
    // ...
  ],
  unmatched: [
    { id: 'resident-evil-5', /* genuinely new Entry, standalone work */ },
    // A new version of an already-tracked work: genuinely new (own id), but joins the
    // existing group and is flagged redundant — never matched onto the original's id,
    // never excluded by research (ADR-0014):
    {
      id: 'resident-evil-2-2019',
      versionGroup: 're2',                  // = the existing member's slug
      redundantWith: 'resident-evil-1998',  // surfaced as "redundant with X" in review
      /* other fresh fields */
    }
  ]
};
```

Rules:
- **Every existing Entry must appear in `matches`** — if fresh research didn't return anything for an existing Entry, pair the existing id with a `freshEntry` that mirrors the existing data (so it lands in `unchanged`). An existing Entry missing from the alignment would be silently dropped from the merge, destroying curation.
- **Carry forward existing ids** on matches — do not re-derive.
- **Mint new stable ids** (via `deriveEntryId`) only for genuinely new Entries in `unmatched`.
- A re-worded title that clearly refers to the same Entry must align, not appear as new.
- **Excluded entries are retained existing Entries — align them like any other (ADR-0014).** A deliberately excluded Entry (`excluded: true`) is still in `existingSeries.entries`, so it MUST appear in `matches`: pair a re-discovered candidate onto its **existing id**, never emit it in `unmatched`/`new`. This is what stops a deliberately-omitted work from re-surfacing as a new discovery on every update.
- **Flag redundancy: a fresh version of an already-tracked work is genuinely new — never matched onto the original's id (ADR-0014).** A newly released remake/remaster lands in `unmatched`/`new` with its own minted id, but it is the same underlying work as a tracked version: seed its `versionGroup` with the **existing member's** slug (joining the durable group) and attach `redundantWith: <existing id>`, surfaced in the review as "redundant with X" (e.g. "redundant with Resident Evil 2 (1998) — same work, 2019 remake"). A flag, not a decision — never set `excluded`; inclusion is the maintainer's call on the version card (#55).
- Present the alignment to the user for confirmation before proceeding — the redundancy flag is surfaced inside this review, never acted on automatically.

### 3. Diff

Deterministically categorize aligned results:

```js
import { diffSeries } from '../../pipeline/diffSeries.js';

const diff = diffSeries(existingSeries.entries, alignment);
// diff = { new: [...], changed: [...], unchanged: [...] }
```

`diffSeries` compares only non-curation fields. The `CURATION_FIELDS` — **status**, **recommendedOrder**, **recommendedReason**, **chronologicalOrder**, **excluded**, **versionGroup** — are never surfaced as changes; they are the maintainer's curation and are always preserved (ADR-0009, ADR-0014), so a diff can never un-exclude a re-discovered excluded work.

A blank finding never proposes erasing a value the Entry already has, and a less precise
`loreDate` never proposes replacing a fuller one.

Each `changed` entry has per-field deltas:
```js
{
  existingId: 'resident-evil-degeneration',
  fields: {
    summary: { old: '...', new: '...' },
    releaseDate: { old: '2008-10-17', new: '2008-10-18' }
  }
}
```

### 4. Human approval — tag the diff with `accepted`

Present the diff and turn it into an **approved diff** curate-series can merge. `diffSeries`
emits `{old, new}` deltas with no `accepted` flag; the merge reads `delta.accepted`, so you
must inject it per field here.

**Unchanged entries** — list briefly, no action needed.

**Changed entries** — show each field change; the user accepts or rejects **per field**:

```js
// After user review, stamp each delta in place:
change.fields.summary.accepted = true;
change.fields.releaseDate.accepted = false;  // user wants to keep the old date
```

Show a `loreDate` change with the `source` and `note` from its fresh entry's `_loreDateResearch`.
Also mention any note on a date that stayed blank: that is where sources disagree. The wizard
shows sources and notes only for new Entries, so this review is where the rest are seen.

**New entries** (`diff.new`) — placement and reasons are the maintainer's job in the
wizard's Order phase; you don't need to pre-assign `recommendedOrder` here. New entries
default to `status: false` in the merge. A new entry carrying a `versionGroup` slug seeds
the Include-phase version card — never pre-set `excluded`. `redundantWith` is review
scratch; only the durable `versionGroup` carries into the merge.

Continue until the user approves. The result is the `approvedDiff` —
`{ new: diff.new, changed: diff.changed (now with accepted flags), unchanged: diff.unchanged }`.

### 5. Delegate to curate-series (existing Entries as the starting set)

```js
const startingEntries = existingSeries.entries;   // non-empty: update preserves curation
const approvedDiff = { new: diff.new, changed: diff.changed, unchanged: diff.unchanged };
```

Then follow **[curate-series](../curate-series/SKILL.md)** from its Step 1. It runs
`mergeCuration(startingEntries, approvedDiff)` **before** the wizard (preserving the
`CURATION_FIELDS`), writes the Draft, runs the 6-phase wizard, and on "Publish"
**projects through `draftToSeriesData`** then the `parseSeries` gate before writing
`series/<slug>/data.json`.

### 6. Verify

Open `/series/<slug>/` in the Shell and confirm the updated entries render correctly, and
that the Chronological lens reflects any rank edits.

A Series' page can be built around its Entries: Resident Evil's map areas start at named ones.
So also:

1. Run `npm test`. A failure in a Series' own test usually means an Entry it names is gone;
   fix the page's file, not the test.
2. Search `series/<slug>/*.js` for hard-coded Entry ids. Check that each new Entry lands in an
   area that suits it, and add an area if none does.
3. At desktop and phone width, look at the list once per order and at the home panel, then
   open each new Entry once.

## Override / fail-safe (direct interaction)

When a maintainer ask can't be expressed in the wizard — a global ordering rule (the #41
case: "interleave all games + main-cast films in lore order, then everything else"), a bulk
edit, a constraint no lens reaches — drop to the **direct-interaction override**: edit the
Draft, reload to rejoin, publish through the same gate. Canonical protocol + hazards:
[curate-series → Override / fail-safe](../curate-series/SKILL.md#override--fail-safe-direct-interaction)
(ADR-0016).

## Constraints

- **Curation is never auto-overwritten** — the `CURATION_FIELDS` are preserved by the merge (ADR-0009, ADR-0014)
- **Override edits the Draft, never `data.json`** (ADR-0016)
- **Merge runs once, before the wizard** — never re-merge after; it would clobber Order/Timeline edits
- **Publish belongs to curate-series** — its projected, fail-closed `parseSeries` write is the only path that touches `data.json`
- **Semantic alignment, not string matching** — ids carried forward on matches, minted only for genuinely new Entries
- **Field-by-field approval** — the human accepts/rejects each changed field individually
- **Stable ids** — `deriveEntryId` for new Entries, never positional
- **Every Entry needs at least one Source URL**
- **Remakes are distinct** — each gets its own Entry (ADR-0007)
- **Exclusions are remembered (ADR-0014, #54)** — a re-discovered excluded work aligns onto its existing id and stays excluded; re-research can never un-exclude it
- **Alignment flags redundancy, never excludes (ADR-0014, #56)** — a fresh version of a tracked work stays a new Entry with its own id, seeded into the existing `versionGroup`; the maintainer decides inclusion on the version card
