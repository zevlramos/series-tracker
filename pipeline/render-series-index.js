import { esc } from '../src/modules/escape.js';

export function renderSeriesIndex(name, { hasThemeCss = false, hasThemeJs = false, hasViewJs = false } = {}) {
  const safe = esc(name);
  const themeCssLink = hasThemeCss ? '\n  <link rel="stylesheet" href="theme.css">' : '';
  const themeJsScript = hasThemeJs ? '\n  <script type="module" src="theme.js"></script>' : '';
  const viewArg = hasViewJs ? ", { loadView: () => import('./view.js') }" : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- Fandom swaps covers for a grey placeholder when another site asks for them -->
  <meta name="referrer" content="no-referrer">
  <title>${safe} — Series Tracker</title>
  <link rel="stylesheet" href="../../style.css">${themeCssLink}
</head>
<body>
  <div id="app"></div>
  <script type="module">
    import { initShell } from '../../src/shell.js';
    initShell(document.getElementById('app'), '.'${viewArg});
  </script>${themeJsScript}
</body>
</html>
`;
}
