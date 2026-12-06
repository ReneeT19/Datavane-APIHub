/**
 * URL building for links that have to survive a round-trip through a detail page.
 *
 * The catalog keeps its state (search, filters, sort, page) in the query string, so
 * "back to the catalog" must carry that query string along. It travels as a `from`
 * parameter instead of relying on `history.back()` or `document.referrer`, which
 * keeps the pages server-rendered and the behaviour identical after a refresh or a
 * shared link.
 */

/** Adds a one-off notice flag to a catalog URL (`/?q=job&notice=deleted`). */
export function withNotice(href: string, notice: string): string {
  const separator = href.includes('?') ? '&' : '?';
  return `${href}${separator}notice=${notice}`;
}

/**
 * Only internal, hash-free paths are allowed as a return target. Anything that
 * could point at another origin (protocol-relative `//host`, absolute URLs,
 * backslash tricks) falls back to the catalog root.
 */
export function safeInternalPath(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string') return fallback;

  const candidate = value.trim();
  if (!candidate.startsWith('/') || candidate.length > 512) return fallback;

  try {
    const parsed = new URL(candidate, 'http://internal.invalid');
    if (parsed.origin !== 'http://internal.invalid') return fallback;
    if (parsed.hash) return fallback;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return fallback;
  }
}

/** `/apis/:id`, with the catalog URL to return to when it is not the default view. */
export function apiDetailHref(id: string, from?: string): string {
  const base = `/apis/${encodeURIComponent(id)}`;
  if (!from || from === '/') return base;
  return `${base}?from=${encodeURIComponent(from)}`;
}

/** `/apis/:id/edit`, keeping the same return target as its detail page. */
export function apiEditHref(id: string, from?: string): string {
  const base = `${apiDetailHref(id)}/edit`;
  if (!from || from === '/') return base;
  return `${base}?from=${encodeURIComponent(from)}`;
}
