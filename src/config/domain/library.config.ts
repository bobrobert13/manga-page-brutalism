/**
 * Estantes de la biblioteca personal. Los valores son literales estables:
 * el endpoint los devuelve tal cual y la UI los usa como copy.
 */
export const LIBRARY_SHELF = {
  reading: 'En curso',
  saved: 'Guardados',
  paused: 'En pausa',
  completed: 'Completados',
} as const;

export type LibraryShelf = (typeof LIBRARY_SHELF)[keyof typeof LIBRARY_SHELF];

export const LIBRARY_CONFIG = {
  /**
   * El dashboard es un resumen: la fila de "continuar" muestra solo los
   * últimos títulos abiertos. Los guardados se listan completos porque esta
   * página es hoy el único lugar donde viven.
   */
  continuationLimit: 3,
  /** Horas tras las cuales una lectura deja de rotularse como "recién". */
  recentWindowHours: 24,
} as const;
