import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyLoreDates } from '../pipeline/apply-lore-dates.js';
import { draftToSeriesData } from '../pipeline/draft-to-series-data.js';

const WIKI = 'https://example.org/wiki';
const LORE = 'https://example.org/timeline';
const entry = { id: 'a', title: 'A', sources: [WIKI] };
const apply = finding => applyLoreDates([entry], finding ? [{ id: 'a', ...finding }] : [])[0];

describe('applyLoreDates', () => {
  it('fills a sourced date and adds its source to the Entry', () => {
    const result = apply({ loreDate: '0007-12', source: LORE, note: null });
    assert.equal(result.loreDate, '0007-12');
    assert.deepEqual(result.sources, [WIKI, LORE]);
    assert.deepEqual(result._loreDateResearch, { loreDate: '0007-12', source: LORE, note: null });
  });

  it('does not repeat a source the Entry already has', () => {
    assert.deepEqual(apply({ loreDate: '1998', source: WIKI }).sources, [WIKI]);
  });

  it('keeps the note on a date left blank because sources disagree', () => {
    const result = apply({ loreDate: null, source: null, note: 'The guide says 1998, the novel 1999' });
    assert.equal(result.loreDate, null);
    assert.equal(result._loreDateResearch.note, 'The guide says 1998, the novel 1999');
  });

  for (const source of [undefined, null, '', 'the manual', 'javascript:alert(1)']) {
    it(`leaves the date blank when its source is ${JSON.stringify(source)}`, () => {
      const result = apply({ loreDate: '1998', source });
      assert.equal(result.loreDate, null);
      assert.deepEqual(result.sources, [WIKI]);
      assert.match(result._loreDateResearch.note, /1998 without a source/);
    });
  }

  for (const loreDate of ['7', '1998-9', '1998-02-30', 'circa 1998', 1998]) {
    it(`leaves the date blank when research gives ${JSON.stringify(loreDate)}`, () => {
      const result = apply({ loreDate, source: LORE });
      assert.equal(result.loreDate, null);
      assert.match(result._loreDateResearch.note, /not a valid date/);
    });
  }

  it('leaves every date blank when the research failed', () => {
    assert.equal(apply(null).loreDate, null);
  });

  it('leaves its input alone', () => {
    apply({ loreDate: '1998', source: LORE });
    assert.deepEqual(entry, { id: 'a', title: 'A', sources: [WIKI] });
  });

  it('never publishes the research scratch', () => {
    const entries = applyLoreDates([entry], [{ id: 'a', loreDate: '1998', source: LORE }]);
    const [published] = draftToSeriesData({ slug: 's', name: 'S', entries }).entries;
    assert.equal(published.loreDate, '1998');
    assert.equal('_loreDateResearch' in published, false);
  });
});
