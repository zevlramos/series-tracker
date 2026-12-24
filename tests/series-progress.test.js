import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeProgress } from '../src/modules/series-progress.js';

const entry = (id, recommendedOrder, status = false, extra = {}) =>
  ({ id, recommendedOrder, status, medium: 'game', excluded: false, ...extra });

describe('summarizeProgress', () => {
  it('counts finished entries and lists them in recommended order', () => {
    const s = summarizeProgress([entry('c', 3), entry('a', 1, true), entry('b', 2, true)]);
    assert.equal(s.done, 2);
    assert.equal(s.total, 3);
    assert.deepEqual(s.ordered.map(e => e.id), ['a', 'b', 'c']);
  });

  it('picks the first unfinished entry even when later ones are finished', () => {
    const s = summarizeProgress([entry('a', 1, true), entry('b', 2), entry('c', 3, true), entry('d', 4)]);
    assert.equal(s.next.id, 'b');
    assert.deepEqual(s.upcoming.map(e => e.id), ['d']);
  });

  it('ignores excluded entries everywhere', () => {
    const s = summarizeProgress([
      entry('hidden', null, true, { excluded: true, medium: 'film' }),
      entry('a', 1),
    ]);
    assert.equal(s.done, 0);
    assert.equal(s.total, 1);
    assert.equal(s.next.id, 'a');
    assert.deepEqual(s.media, [{ medium: 'game', done: 0, total: 1 }]);
  });

  it('has no next entry once everything is finished', () => {
    const s = summarizeProgress([entry('a', 1, true)]);
    assert.equal(s.next, null);
    assert.deepEqual(s.upcoming, []);
  });

  it('limits the upcoming list', () => {
    const entries = [1, 2, 3, 4, 5, 6].map(n => entry(`e${n}`, n));
    assert.deepEqual(summarizeProgress(entries, { upcoming: 2 }).upcoming.map(e => e.id), ['e2', 'e3']);
  });

  it('groups counts by medium, largest first', () => {
    const s = summarizeProgress([
      entry('n', 1, false, { medium: 'novel' }),
      entry('g1', 2, true),
      entry('g2', 3),
    ]);
    assert.deepEqual(s.media, [
      { medium: 'game', done: 1, total: 2 },
      { medium: 'novel', done: 0, total: 1 },
    ]);
  });
});
