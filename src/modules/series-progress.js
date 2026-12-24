import { sortEntries, visibleEntries } from './sort-engine.js';

const UPCOMING_COUNT = 3;

// Summarizes a Series for the home page. Everything is read in Recommended
// order over the visible entries, so counts match the Series' own page
// (ADR-0014). `next` is the first unfinished Entry, even when later ones are
// already finished; it is null once the whole Series is done.
export function summarizeProgress(entries) {
  const ordered = sortEntries(visibleEntries(entries), 'recommended');
  const unfinished = ordered.filter(e => !e.status);

  const byMedium = new Map();
  for (const entry of ordered) {
    const count = byMedium.get(entry.medium) ?? { medium: entry.medium, done: 0, total: 0 };
    count.total += 1;
    if (entry.status) count.done += 1;
    byMedium.set(entry.medium, count);
  }

  return {
    ordered,
    done: ordered.length - unfinished.length,
    total: ordered.length,
    media: [...byMedium.values()].sort((a, b) => b.total - a.total),
    next: unfinished[0] ?? null,
    upcoming: unfinished.slice(1, 1 + UPCOMING_COUNT),
  };
}
