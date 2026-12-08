/**
 * SEO metadata helpers — pure functions shared by layouts and routes.
 *
 * Keeping title/canonical/url composition here makes it testable in Node
 * (layouts and .astro files are outside the coverage instrumentation).
 */

/** Appends the site name unless the page title already carries it. */
export function buildPageTitle(title: string, siteName: string): string {
  const normalized = title.trim();
  if (normalized === siteName || normalized.includes(siteName)) return normalized;
  return `${normalized} — ${siteName}`;
}

/** Resolves a path or relative URL against the site origin. */
export function absoluteUrl(value: string, siteUrl: string): string {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  return new URL(value.replace(/^\/+/, ''), base).toString();
}

/**
 * Returns the canonical URL for an indexable page, or `null` when the page is
 * `noindex` — emitting a canonical on a page that must not be indexed is noise.
 *
 * `trailingSlash: 'never'` is what Astro serves, so the canonical drops the
 * slash: `/catalogo` and `/catalogo/` must not be two documents.
 */
export function buildCanonical(pathname: string, siteUrl: string, noindex: boolean): string | null {
  if (noindex) return null;
  const url = new URL(pathname.replace(/\/{2,}/g, '/'), siteUrl);
  if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '');
  return url.toString();
}
