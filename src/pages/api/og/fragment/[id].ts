import type { APIRoute } from 'astro';
import { HTTP_CONFIG } from '@/config/index.config';
import { getFragmentsRuntime } from '@/features/fragments/server/fragments-runtime';
import { renderFragmentOgCard } from '@/features/fragments/server/og-card';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const id = params.id?.trim();
  if (!id) return new Response(null, { status: 400 });

  const fragment = getFragmentsRuntime().repository.getPublicFragment(id);
  if (!fragment) return new Response(null, { status: 404 });

  const png = await renderFragmentOgCard(fragment);
  return new Response(png as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': HTTP_CONFIG.cacheControl.ogImage,
    },
  });
};
