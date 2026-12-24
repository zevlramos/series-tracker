import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// The one home for "which optional theme layers does this Series ship?" —
// every renderSeriesIndex caller sniffs through here so adding a layer is a
// one-file change instead of a hunt across call sites (ADR-0010, ADR-0017, ADR-0019).
export const OPTIONAL_LAYERS = ['theme.css', 'theme.js', 'view.js'];

export function detectThemeLayers(seriesDir) {
  const [hasThemeCss, hasThemeJs, hasViewJs] =
    OPTIONAL_LAYERS.map(file => existsSync(resolve(seriesDir, file)));
  return { hasThemeCss, hasThemeJs, hasViewJs };
}
