// Read at the moment of use, so a changed preference applies without a reload.
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
