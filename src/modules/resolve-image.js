export function resolveImage(entry) {
  return entry.image || entry.imageUrl || null;
}
