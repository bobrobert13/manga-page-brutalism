import type { APIRoute } from 'astro';
import { ROUTES } from '@/config/index.config';
import { resolveDefaultSiteOrigin } from '@/features/seo/lib/site-origin';

/**
 * Crawl policy.
 *
 * Two rules that matter:
 * - Auth and account routes stay out of the index.
 * - `/_astro/` is deliberately *not* blocked: Google needs the CSS/JS to
 *   render the page.
 *
 * Without a real domain the whole site is disallowed. Indexing a placeholder
 * host is worse than not being indexed: those URLs would compete with the
 * domain once it exists.
 */
export const prerender = false;

const DISALLOWED = new Set([ROUTES.account, ROUTES.login, ROUTES.register, ROUTES.resetPassword]);

export const GET: APIRoute = ({ site }) => {
  const { origin } = resolveDefaultSiteOrigin(site?.origin ?? import.meta.env.PUBLIC_SITE_URL);

  const body = origin
    ? `User-agent: *
Allow: /
${[...DISALLOWED].map((route) => `Disallow: ${route}`).join('\n')}

Sitemap: ${origin}/sitemap.xml
`
    : `# Sin dominio definitivo el sitio no debe indexarse.
User-agent: *
Disallow: /
`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      // Short cache while the domain is pending, so flipping it takes effect fast.
      'Cache-Control': origin ? 'public, max-age=3600' : 'public, max-age=300',
    },
  });
};
