import type { APIRoute } from 'astro';
import { ROUTES } from '@/config/index.config';

/**
 * Crawl policy. Auth and account routes stay out of the index; `/_astro/` is
 * deliberately not blocked because Google needs the CSS/JS to render the page.
 */
export const prerender = false;

const DISALLOWED = new Set([ROUTES.account, ROUTES.login, ROUTES.register, ROUTES.resetPassword]);

export const GET: APIRoute = ({ site }) => {
  const origin = (site ?? new URL('https://inkpxl.example')).origin;
  const disallow = [...DISALLOWED].map((route) => `Disallow: ${route}`).join('\n');

  const body = `User-agent: *
Allow: /
${disallow}

Sitemap: ${origin}/sitemap.xml
`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
