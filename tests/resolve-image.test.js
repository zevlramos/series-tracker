import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveImage } from '../src/modules/resolve-image.js';

describe('resolveImage', () => {
  it('returns local image when present', () => {
    const entry = { image: 'assets/re1.jpg', imageUrl: 'https://example.com/re1.jpg' };
    assert.equal(resolveImage(entry), 'assets/re1.jpg');
  });

  it('falls back to imageUrl when image is null', () => {
    const entry = { image: null, imageUrl: 'https://example.com/re1.jpg' };
    assert.equal(resolveImage(entry), 'https://example.com/re1.jpg');
  });

  it('returns null when both are null', () => {
    const entry = { image: null, imageUrl: null };
    assert.equal(resolveImage(entry), null);
  });

  it('returns null when both are undefined', () => {
    assert.equal(resolveImage({}), null);
  });

  it('prefers local image over imageUrl', () => {
    const entry = { image: 'local.jpg', imageUrl: 'https://remote.jpg' };
    assert.equal(resolveImage(entry), 'local.jpg');
  });
});
