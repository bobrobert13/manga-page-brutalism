import type { APIRoute } from 'astro';
import { HTTP_CONFIG } from '@/config/index.config';
import { useConfiguredCatalogService } from '@/composables/services/catalog';
import { resolveDefaultSiteOrigin } from '@/features/seo/lib/site-origin';
import {
  buildSitemapIndex,
  buildSitemapUrlSet,
  chunkSitemapEntries,
} from '@/features/seo/lib/sitemap';

/**
 * Sitemap generated on request from the catalog service, so the API source and
 * the fixtures share this route unchanged. Over 50k URLs it degrades to an index
 * pointing at `/sitemap-<n>.xml`.
 *
 * Without a real domain there is nothing valid to publish: a sitemap full of
 * placeholder URLs teaches Google to distrust the whole file.
 */
export const prerender = false;

export const GET: APIRoute = async ({ site }) => {
  const { origin: siteUrl } = resolveDefaultSiteOrigin(
    site?.origin ?? import.meta.env.PUBLIC_SITE_URL
  );

  if (!siteUrl) {
    return new Response(null, { status: 404 });
  }

  const result = await useConfiguredCatalogService().getSitemapEntries();

  if (!result.ok) {
    return new Response(null, { status: result.error.status ?? 503 });
  }

  const chunks = chunkSitemapEntries(result.data);
  const body =
    chunks.length > 1
      ? buildSitemapIndex(chunks.length, siteUrl)
      : buildSitemapUrlSet(result.data, siteUrl);

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': HTTP_CONFIG.cacheControl.publicCatalog,
    },
  });
};
