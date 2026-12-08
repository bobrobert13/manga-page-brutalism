import type { LibraryShelf } from '@/config/index.config';
import type { Manga } from '@/types/manga';

/** Avance dentro del capítulo abierto. Ambas cifras en páginas. */
export interface LibraryProgress {
  page: number;
  total: number;
}

/**
 * Un título de la biblioteca personal.
 *
 * `source` es procedencia, no decoración: mientras el endpoint no exista, el
 * adapter fixture marca sus datos como sintéticos para que la UI pueda decirlo.
 */
export interface LibraryEntry {
  manga: Manga;
  shelf: LibraryShelf;
  /** Último capítulo abierto. Solo tiene sentido en `reading`. */
  lastChapter?: number;
  progress?: LibraryProgress;
  /** ISO 8601 del último acceso. Ordena "continuar leyendo". */
  updatedAt: string;
}

export type LibrarySource = 'fixture' | 'api';

export interface LibrarySummary {
  reading: readonly LibraryEntry[];
  saved: readonly LibraryEntry[];
  source: LibrarySource;
}
