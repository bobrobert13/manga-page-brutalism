import type { APIRoute } from 'astro';
import { useConfiguredCatalogService } from '@/composables/services/catalog';
import { getCommentsRuntime } from '@/features/comments/server/comments-runtime';
import { renderCommentCard } from '@/features/comments/server/og-card';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const id = params.id?.trim();
  if (!id) return new Response(null, { status: 400 });

  const meta = getCommentsRuntime().repository.getMeta(id);
  if (!meta || meta.deleted) return new Response(null, { status: 404 });

  const mangaResult = await useConfiguredCatalogService().getBySlug(meta.mangaSlug);
  const mangaTitle = mangaResult.ok ? mangaResult.data.title : meta.mangaSlug;

  const png = await renderCommentCard({ meta, mangaTitle });

  return new Response(png as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=60, s-maxage=300',
    },
  });
};
