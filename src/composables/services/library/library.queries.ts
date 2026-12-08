import type { LibraryEntry } from '@/types/library';

function timestamp(entry: LibraryEntry): number {
  const parsed = Date.parse(entry.updatedAt);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Más reciente primero, sin mutar la entrada del servicio. */
export function sortByRecency(entries: readonly LibraryEntry[]): readonly LibraryEntry[] {
  return entries.toSorted((a, b) => timestamp(b) - timestamp(a));
}

/** Recorta la fila de "continuar leyendo" para que el dashboard siga siendo resumen. */
export function takeContinuation(
  entries: readonly LibraryEntry[],
  limit: number
): readonly LibraryEntry[] {
  return sortByRecency(entries).slice(0, Math.max(0, limit));
}
