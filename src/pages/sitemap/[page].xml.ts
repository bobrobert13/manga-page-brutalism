import type { APIRoute } from 'astro';
import { HTTP_CONFIG } from '@/config/index.config';
import { useConfiguredCatalogService } from '@/composables/services/catalog';
import { resolveDefaultSiteOrigin } from '@/features/seo/lib/site-origin';
import { buildSitemapUrlSet, chunkSitemapEntries } from '@/features/seo/lib/sitemap';

/**
 * One block of the sitemap index. Only reachable when the catalog exceeds the
 * 50k-per-file protocol limit; the index at `/sitemap.xml` decides.
 */
export const prerender = false;

export const GET: APIRoute = async ({ params, site }) => {
  const page = Number(params.page);
  if (!Number.isInteger(page) || page < 1) return new Response(null, { status: 404 });

  const { origin: siteUrl } = resolveDefaultSiteOrigin(
    site?.origin ?? import.meta.env.PUBLIC_SITE_URL
  );
  if (!siteUrl) return new Response(null, { status: 404 });

  const result = await useConfiguredCatalogService().getSitemapEntries();
  if (!result.ok) return new Response(null, { status: result.error.status ?? 503 });

  const chunk = chunkSitemapEntries(result.data)[page - 1];
  if (!chunk) return new Response(null, { status: 404 });

  return new Response(buildSitemapUrlSet(chunk, siteUrl), {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': HTTP_CONFIG.cacheControl.publicCatalog,
    },
  });
};
