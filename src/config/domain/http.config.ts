export const HTTP_CONFIG = {
  defaultBaseUrl: '/api',
  defaultTimeoutMs: 10_000,
  catalogSource: {
    fixture: 'fixture',
    api: 'api',
  },
  cacheControl: {
    publicCatalog: 'public, max-age=60, stale-while-revalidate=300',
    private: 'private, no-store',
    ogImage: 'private, no-store',
  },
} as const;

export type CatalogSource =
  (typeof HTTP_CONFIG.catalogSource)[keyof typeof HTTP_CONFIG.catalogSource];
