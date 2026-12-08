// ?from= only accepts paths inside this app

export function withNotice(href: string, notice: string): string {
  const separator = href.includes('?') ? '&' : '?';
  return `${href}${separator}notice=${notice}`;
}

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

export function apiDetailHref(id: string, from?: string): string {
  const base = `/apis/${encodeURIComponent(id)}`;
  if (!from || from === '/') return base;
  return `${base}?from=${encodeURIComponent(from)}`;
}

export function apiEditHref(id: string, from?: string): string {
  const base = `${apiDetailHref(id)}/edit`;
  if (!from || from === '/') return base;
  return `${base}?from=${encodeURIComponent(from)}`;
}
