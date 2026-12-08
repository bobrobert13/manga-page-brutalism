import { LIBRARY_SHELF } from '@/config/index.config';
import type { LibraryEntry, LibrarySummary } from '@/types/library';
import type { Manga } from '@/types/manga';

/**
 * Datos de ejemplo mientras el endpoint no existe.
 *
 * Es deliberadamente determinista: la misma sesión ve siempre la misma
 * biblioteca, así las capturas y los tests no cambian entre corridas. La UI
 * muestra una marca de "datos de ejemplo" cuando `source === 'fixture'`, así
 * nada de esto se presenta como actividad real.
 */

const READING_COUNT = 3;
const SAVED_COUNT = 6;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

function hash(value: string): number {
  let acc = 0;
  for (let index = 0; index < value.length; index += 1) {
    acc = (acc * 31 + value.charCodeAt(index)) % 1_000_003;
  }
  return acc;
}

function pickDistinct<T>(items: readonly T[], seed: number, count: number): readonly T[] {
  if (items.length === 0) return [];

  const picked: T[] = [];
  const used = new Set<number>();
  let cursor = seed % items.length;

  while (picked.length < Math.min(count, items.length)) {
    const item = items[cursor];
    if (!used.has(cursor) && item !== undefined) {
      used.add(cursor);
      picked.push(item);
    }
    cursor = (cursor + 1) % items.length;
  }

  return picked;
}

function readingEntry(manga: Manga, seed: number, index: number, now: number): LibraryEntry {
  const total = 14 + ((seed + index * 5) % 11);
  const page = 1 + ((seed + index * 7) % total);
  const lastChapter = 1 + ((seed + index * 13) % 40);

  return {
    manga,
    shelf: LIBRARY_SHELF.reading,
    lastChapter,
    progress: { page, total },
    updatedAt: new Date(now - (1 + index * 19) * HOUR_MS).toISOString(),
  };
}

function savedEntry(manga: Manga, seed: number, index: number, now: number): LibraryEntry {
  return {
    manga,
    shelf: LIBRARY_SHELF.saved,
    updatedAt: new Date(now - (2 + index * 3) * DAY_MS).toISOString(),
  };
}

export function buildSyntheticLibrary(
  userId: string,
  mangas: readonly Manga[],
  now: number = Date.now()
): LibrarySummary {
  const seed = hash(userId || 'guest');

  const readingMangas = pickDistinct(mangas, seed, READING_COUNT);
  const readingSlugs = new Set(readingMangas.map((manga) => manga.slug));
  const savedMangas = pickDistinct(
    mangas.filter((manga) => !readingSlugs.has(manga.slug)),
    seed,
    SAVED_COUNT
  );

  return {
    reading: readingMangas.map((manga, index) => readingEntry(manga, seed, index, now)),
    saved: savedMangas.map((manga, index) => savedEntry(manga, seed, index, now)),
    source: 'fixture',
  };
}
