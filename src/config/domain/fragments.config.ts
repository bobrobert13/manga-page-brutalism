/**
 * Fragmentos — recortes de páginas guardados como collage con un pensamiento
 * opcional. Límites y layout compartidos entre servidor, visor y tarjetas.
 */

export const FRAGMENT_LAYOUTS = ['vertical', 'horizontal'] as const;
export type FragmentLayout = (typeof FRAGMENT_LAYOUTS)[number];

export const FRAGMENT_VISIBILITIES = ['public', 'private'] as const;
export type FragmentVisibility = (typeof FRAGMENT_VISIBILITIES)[number];

export const FRAGMENTS_CONFIG = {
  maxTiles: 4,
  maxThoughtLength: 280,
  /** Tamaño mínimo de un recorte en coordenadas normalizadas (0..1). */
  minCropSize: 0.04,
  defaultVisibility: 'public' as FragmentVisibility,
  exportWidth: 1080,
  exportPadding: 36,
  exportGap: 12,
  exportMaxTileHeight: 620,
  ogWidth: 1200,
  ogHeight: 630,
  ogThoughtLength: 140,
  handlePattern: /^[a-z0-9][a-z0-9_-]{0,63}$/,
} as const;

export const USERNAME_MAX_LENGTH = 64;
export const USERNAME_HINT =
  'Minúsculas, números, guiones (-) y guion bajo (_). Hasta 64 caracteres.';
export const USERNAME_EMPTY_ERROR = 'Escribí el nombre de usuario que querés usar.';
export const USERNAME_FORMAT_ERROR = 'Ese nombre de usuario no es válido. Probá con otro.';

/** Ruta pública de la tarjeta OG PNG de un fragmento. */
export function fragmentOgImagePath(id: string): string {
  return `/api/og/fragment/${encodeURIComponent(id)}`;
}

/** Normaliza un username de Clerk para usarlo como handle de perfil. */
export function normalizeHandle(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const handle = value.trim().toLowerCase();
  return FRAGMENTS_CONFIG.handlePattern.test(handle) ? handle : null;
}
