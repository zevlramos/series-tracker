export function buildTheme({ layoutMode, pageTurn, frame, jumpIndex, tokens } = {}) {
  const t = tokens || {};
  const theme = {
    layoutMode: layoutMode || 'paged',
    tokens: {
      palette: { ...t.palette },
      fonts: { ...t.fonts },
      heroImage: t.heroImage ?? null,
      background: t.background ?? null
    }
  };
  if (pageTurn != null) theme.pageTurn = pageTurn;
  if (frame != null) theme.frame = frame;
  if (jumpIndex != null) theme.jumpIndex = jumpIndex;
  return theme;
}
