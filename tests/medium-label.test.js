import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mediumLabel } from '../src/modules/medium-label.js';
import { VALID_MEDIA } from '../src/modules/entry-validation.js';

describe('mediumLabel', () => {
  it('has a readable name for every valid medium', () => {
    for (const medium of VALID_MEDIA) assert.match(mediumLabel(medium), /^[A-Z][a-z ]+$/);
  });

  it('uses the plural for any count but one', () => {
    assert.equal(mediumLabel('game', 1), 'Game');
    assert.equal(mediumLabel('game', 0), 'Games');
    assert.equal(mediumLabel('stagePlay', 4), 'Stage plays');
  });
});
