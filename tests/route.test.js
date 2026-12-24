import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, buildRoute, resolveRoute } from '../src/modules/route.js';

describe('route', () => {
  it('reads an empty hash as the contents in recommended order', () => {
    for (const h of ['', '#', undefined]) {
      assert.deepEqual(parseRoute(h), { entryId: null, order: 'recommended' });
    }
  });

  it('round-trips entries and orders', () => {
    for (const r of [
      { entryId: 'resident-evil-2-2019', order: 'recommended' },
      { entryId: 'resident-evil-2-2019', order: 'chronological' },
      { entryId: null, order: 'release' }
    ]) {
      assert.deepEqual(parseRoute(buildRoute(r)), r);
    }
  });

  it('keeps the default order out of the URL', () => {
    assert.equal(buildRoute({ entryId: 'a', order: 'recommended' }), '#a');
    assert.equal(buildRoute(), '#');
  });

  it('survives a malformed escape', () => {
    assert.equal(parseRoute('#%E0%A4%A').entryId, null);
  });

  it('falls back when the entry or order no longer exists', () => {
    const known = { orders: ['recommended', 'release'], hasEntry: id => id === 'a' };
    assert.deepEqual(resolveRoute({ entryId: 'gone', order: 'chronological' }, known),
      { entryId: null, order: 'recommended' });
    assert.deepEqual(resolveRoute({ entryId: 'a', order: 'release' }, known),
      { entryId: 'a', order: 'release' });
  });
});
