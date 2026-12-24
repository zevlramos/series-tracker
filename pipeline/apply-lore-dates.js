import { parseLoreDate } from '../src/modules/lore-date.js';

// Fills each Entry's loreDate from the lore-date research pass (ADR-0015, #81).
// findings: [{ id, loreDate, source, note }]. A date lands only if it parses and has a
// source link; anything else stays blank, with a note saying why. _loreDateResearch is
// Draft scratch for the wizard's Timeline phase, dropped at publish.
export function applyLoreDates(entries, findings) {
  const byId = new Map(findings.map(f => [f.id, f]));
  return entries.map(entry => {
    const research = checkFinding(byId.get(entry.id));
    const { loreDate, source } = research;
    const sources = entry.sources ?? [];
    return {
      ...entry,
      loreDate,
      sources: source && !sources.includes(source) ? [...sources, source] : sources,
      _loreDateResearch: research
    };
  });
}

function checkFinding({ loreDate = null, source = null, note = null } = {}) {
  const blank = why => ({ loreDate: null, source: null, note: why });
  if (loreDate === null) return blank(note);
  if (parseLoreDate(loreDate) === null) {
    return blank(`Research gave "${loreDate}", which is not a valid date`);
  }
  if (!/^https?:\/\//.test(source ?? '')) {
    return blank(`Research gave ${loreDate} without a source`);
  }
  return { loreDate, source, note };
}
