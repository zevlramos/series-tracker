---
name: create-series
description: Create a new Series from a franchise name. Use when the user wants to add a new franchise tracker (e.g. "create a Silent Hill series", "add a series for Zelda").
---

# create-series

## Quick start

User names a franchise → you discover media, research Entries, then **delegate to
[curate-series](../curate-series/SKILL.md)** with an empty starting set: it runs the
6-phase wizard and publishes. A create is the unified pipeline with nothing to merge
against (ADR-0012); this skill owns discovery and research, then hands the page to
[theme-series](../theme-series/SKILL.md).

## Workflow

### 0. Precondition + resumability check

Derive the slug with `deriveEntryId(name)`. Run `checkPrecondition(registry, slug)` — abort if slug exists. Then check for an existing Draft at `.drafts/${slug}.json` — if one is present, skip research and hand it straight to curate-series (Stage 4). See [REFERENCE.md](REFERENCE.md) for code.

### 1. Discovery

Web-search the franchise to enumerate which media it spans. Use the valid medium values: `game`, `film`, `show`, `novel`, `comic`, `stagePlay`, `podcast`, `audio`, `video`.

Present the discovered media list to the user in one sentence and ask for confirmation:

> "I found that [Name] spans **games**, **films**, and **novels**. Anything to add or remove before I start researching?"

Proceed with whatever scope the user confirms.

### 2. Research (per-medium subagent fan-out)

Dispatch one `Agent` call per confirmed medium, all **in parallel**. Use `subagent_type: "general-purpose"`, named descriptively (e.g. `"research-games"`). See [REFERENCE.md](REFERENCE.md) for the subagent prompt template.

Each subagent also tags **version lineage**: alternative versions of one underlying work (an original and its remakes/remasters/ports — e.g. the 1996/2002/2015 releases of Resident Evil 1) share a content-derived `versionGroup` slug (`re1`), minted once from the base work (same philosophy as Entry ids, ADR-0009); standalone works get `null`. The tag is a **flag, not a decision** — research never sets `excluded`; the Include phase's version card decides inclusion. The prompt template in [REFERENCE.md](REFERENCE.md) asks for all of this.

If a subagent errors or returns unparseable results, note that medium as incomplete and tell the user at handoff — don't retry automatically.

### 3. Consolidate the researched Entries

Merge all subagent results into a flat Entry list (you, the orchestrator — not a subagent).

1. Parse each subagent's JSON (strip code fences/prose first). Failed media → note them and tell the user; don't retry automatically.
2. Mint ids with `deriveEntryId(title)` for every Entry.
3. Seed a provisional `recommendedOrder` from **release order** — the create baseline: sort by `releaseDate` (undated Entries last) and number 1-based, via `computeReleaseOrder` from `src/modules/order-lens.js` so the seed matches the Order phase's release-floor lens exactly. Add a one-line `recommendedReason` per Entry. The maintainer refines both in the wizard's Order phase. (The mainline-first seed is retired — ADR-0013.)
4. Set `status: false`, `image: null`, `chronologicalOrder: null`, and `excluded: false` on each Entry.
5. Carry each Entry's researched `versionGroup` slug (or `null`) forward — still a flag, not a decision.

### 3.5 Research the lore dates

Dispatch one `Agent` (`subagent_type: "general-purpose"`, `"research-lore-dates"`) over the
whole consolidated list, with the [lore-date prompt](REFERENCE.md#lore-date-prompt). One agent
covers every medium so that the Series keeps to one in-universe calendar. Pass its findings
through `applyLoreDates(entries, findings)` from `pipeline/apply-lore-dates.js`, which fills
`loreDate` directly (ADR-0015). Leave `chronologicalOrder` null: the rank is the maintainer's,
and **Reseed all ranks from lore dates** in the Timeline phase starts it for them.

If the agent errors, pass `[]` as the findings and tell the maintainer the dates are blank
because the research failed.

### 4. Delegate to curate-series (empty starting set)

A create has nothing to merge against, so hand curate-series a **pass-through diff** —
every researched Entry is `new`:

```js
const startingEntries = [];                 // empty: create starts from ∅ (ADR-0012)
const approvedDiff = { new: researchedEntries, changed: [], unchanged: [] };
```

Then follow **[curate-series](../curate-series/SKILL.md)** from its Step 1 (merge is a
pass-through here) through publish. It writes the Draft, launches the 6-phase wizard, and
on the maintainer's "Publish" projects through the `parseSeries` gate to
`series/<slug>/data.json` + `series.json` + `index.html`. Do not write `data.json`
yourself — the wizard's publish is the single fail-closed write.

### 5. Design the page

Run **[theme-series](../theme-series/SKILL.md)** on the published Series. It designs the page
and home panel around the franchise, and is part of creating a Series: the Series is finished
when its design ships.

If the maintainer wants to stop at the data for now, write a **placeholder** `theme.json` so the
page is readable: four palette colors and two fonts, via the snippet in
[REFERENCE.md](REFERENCE.md#placeholder-theme). Tell them the page is a placeholder and
that theme-series is still owed.

## Override / fail-safe (direct interaction)

When a maintainer ask can't be expressed in the wizard — a global ordering rule, a bulk
edit, a constraint no lens reaches — drop to the **direct-interaction override**: edit the
Draft, reload to rejoin, publish through the same gate. Canonical protocol + hazards:
[curate-series → Override / fail-safe](../curate-series/SKILL.md#override--fail-safe-direct-interaction)
(ADR-0016).

## Constraints

- **Publish belongs to curate-series** — the wizard's fail-closed `parseSeries` write is the only path that creates `data.json`; never write it from this skill
- **Override edits the Draft, never `data.json`** (ADR-0016)
- **Stable ids** — `deriveEntryId`, never positional (ADR-0009)
- **Draft is gitignored** — `.drafts/` is scratch, never committed
- **No schema changes** — output conforms to existing `data.json` / `theme.json`
- **Every Entry needs ≥1 Source URL** — the user must be able to verify claims
- **Remakes are distinct** — each gets its own Entry, never collapsed with the original (ADR-0007)
- **Version lineage is a flag, not a decision** — shared provisional `versionGroup` slug; research never sets `excluded` (ADR-0014)
- **Cover URLs recorded, never downloaded** — `imageUrl` only (ADR-0005)
- **Failed media surfaced** — tell the user which media didn't research; never silently dropped
