// The URL hash is the Shell's only navigation state (ADR-0019):
//   #                                contents, recommended order
//   #<entry-id>                      one entry
//   #<entry-id>?order=chronological  one entry, read in another order
//   #?order=release                  contents in another order
const DEFAULT_ORDER = 'recommended';

export function parseRoute(hash) {
  const raw = String(hash ?? '').replace(/^#/, '');
  const cut = raw.indexOf('?');
  const path = cut === -1 ? raw : raw.slice(0, cut);
  const params = new URLSearchParams(cut === -1 ? '' : raw.slice(cut + 1));
  return { entryId: safeDecode(path) || null, order: params.get('order') || DEFAULT_ORDER };
}

export function buildRoute({ entryId = null, order = DEFAULT_ORDER } = {}) {
  const query = order && order !== DEFAULT_ORDER ? `?order=${encodeURIComponent(order)}` : '';
  return `#${entryId ? encodeURIComponent(entryId) : ''}${query}`;
}

// A link can outlive its entry or its order. Fall back to the nearest thing
// that still exists rather than showing an error.
export function resolveRoute(route, { orders, hasEntry }) {
  return {
    entryId: route.entryId && hasEntry(route.entryId) ? route.entryId : null,
    order: orders.includes(route.order) ? route.order : DEFAULT_ORDER
  };
}

function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return '';
  }
}
