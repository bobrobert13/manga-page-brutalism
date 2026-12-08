/**
 * Origen canónico del sitio para SEO.
 *
 * Un dominio de placeholder (`inkpxl.example`) o un `localhost` nunca deben
 * terminar en canonical, sitemap, JSON-LD ni robots: Google los indexa como
 * URLs reales y compiten con el dominio definitivo. Mientras el dominio no
 * exista, el sitio declara `noindex` global en lugar de publicar URLs falsas.
 */
import { SITE } from '@/config/ui/site.config';

/** Hosts que nunca son un origen de producción válido. */
const PLACEHOLDER_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '[::1]',
  'inkpxl.local',
  'inkpxl.example',
  'example.com',
  'www.example.com',
]);

export interface SiteOrigin {
  /** Origen absoluto sin barra final, o `null` si no es publicable. */
  origin: string | null;
  /** `true` cuando el origen es de placeholder o el sitio no está desplegado. */
  isPlaceholder: boolean;
}

/**
 * Normaliza lo que entrega Astro (`Astro.site` es un `URL` con barra final) a
 * un origen sin barra: `https://sitio.com`. Devuelve `null` si es inválido.
 */
export function normalizeOrigin(value: string | URL | null | undefined): string | null {
  if (!value) return null;

  try {
    const url = value instanceof URL ? value : new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
}

/**
 * Decide el origen publicable. Se descartan los hosts de placeholder y se usa
 * el primer candidato real; si ninguno sirve, el sitio queda marcado como no
 * publicable (`origin: null`) para que el SEO no emita URLs falsas.
 */
export function resolveSiteOrigin(...candidates: (string | URL | null | undefined)[]): SiteOrigin {
  for (const candidate of candidates) {
    const origin = normalizeOrigin(candidate);
    if (!origin) continue;

    const host = new URL(origin).hostname.toLowerCase();
    if (PLACEHOLDER_HOSTS.has(host)) continue;

    return { origin, isPlaceholder: false };
  }

  return { origin: null, isPlaceholder: true };
}

/** Atajo con los candidatos del proyecto: entorno primero, config después. */
export function resolveDefaultSiteOrigin(envSiteUrl?: string): SiteOrigin {
  return resolveSiteOrigin(envSiteUrl, SITE.url);
}
