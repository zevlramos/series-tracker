import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// The one home for "which optional theme layers does this Series ship?" —
// every renderSeriesIndex caller sniffs through here so adding a layer is a
// one-file change instead of a hunt across call sites (ADR-0010, ADR-0017, ADR-0019).
export function detectThemeLayers(seriesDir) {
  return {
    hasThemeCss: existsSync(resolve(seriesDir, 'theme.css')),
    hasThemeJs: existsSync(resolve(seriesDir, 'theme.js')),
    hasViewJs: existsSync(resolve(seriesDir, 'view.js'))
  };
}
