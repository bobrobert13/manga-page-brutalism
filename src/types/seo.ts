/** A single sitemap entry. Google ignores changefreq/priority, so they are omitted. */
export interface SitemapEntry {
  /** Site-relative path (built with `ROUTES`) or an absolute URL. */
  loc: string;
  /** ISO timestamp of the last meaningful change, when known. */
  lastmod?: string;
}
