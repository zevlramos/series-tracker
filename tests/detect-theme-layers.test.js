import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { detectThemeLayers } from '../pipeline/detect-theme-layers.js';

describe('detectThemeLayers', () => {
  it('reports absent layers for a bare series dir', () => {
    const dir = mkdtempSync(join(tmpdir(), 'series-'));
    try {
      assert.deepEqual(detectThemeLayers(dir), { hasThemeCss: false, hasThemeJs: false });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('detects theme.css and theme.js independently', () => {
    const dir = mkdtempSync(join(tmpdir(), 'series-'));
    try {
      writeFileSync(join(dir, 'theme.css'), '/* skin */');
      assert.deepEqual(detectThemeLayers(dir), { hasThemeCss: true, hasThemeJs: false });
      writeFileSync(join(dir, 'theme.js'), '// behavior');
      assert.deepEqual(detectThemeLayers(dir), { hasThemeCss: true, hasThemeJs: true });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
