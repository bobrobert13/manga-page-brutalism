function encodePathSegment(value: string | number): string {
  return encodeURIComponent(String(value));
}

export const ROUTES = {
  home: '/',
  catalog: '/catalogo',
  account: '/cuenta',
  login: '/login',
  register: '/registro',
  resetPassword: '/recuperar-clave',
  readingList: '/readlist',
  terms: '/terminos',
  privacy: '/privacidad',
  notFound: '/404',
  title: (slug: string) => `/titulo/${encodePathSegment(slug)}`,
  chapter: (slug: string, chapter: string | number) =>
    `/titulo/${encodePathSegment(slug)}/${encodePathSegment(chapter)}`,
  fragment: (id: string) => `/fragmento/${encodePathSegment(id)}`,
  profile: (handle: string) => `/perfil/${encodePathSegment(handle)}`,
  ogImage: (slug: string) => `/og/${encodePathSegment(slug)}.svg`,
  withRedirect: (route: string, redirectTo: string) =>
    `${route}?redirect_url=${encodeURIComponent(redirectTo)}`,
} as const;

/**
 * Top navigation. Only destinations that exist: duplicated entries pointing at
 * the catalog ("Lanzamientos", "Comunidad") were worse than fewer links.
 */
export const NAV = [
  { label: 'Biblioteca', href: ROUTES.catalog, index: '/01' },
  { label: 'Géneros', href: `${ROUTES.catalog}#generos`, index: '/02' },
  { label: 'Mi lista', href: ROUTES.readingList, index: '/03' },
] as const;
