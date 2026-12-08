import { LIBRARY_SHELF } from '@/config/index.config';
import type { LibraryEntry, LibraryProgress, LibrarySummary } from '@/types/library';
import { isManga } from '../catalog/catalog.mapper';

const SHELF_VALUES = new Set<string>(Object.values(LIBRARY_SHELF));

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function isLibraryProgress(value: unknown): value is LibraryProgress {
  if (typeof value !== 'object' || value === null) return false;

  const progress = value as Partial<LibraryProgress>;
  return (
    typeof progress.page === 'number' &&
    Number.isInteger(progress.page) &&
    progress.page >= 0 &&
    typeof progress.total === 'number' &&
    Number.isInteger(progress.total) &&
    progress.total > 0 &&
    progress.page <= progress.total
  );
}

export function isLibraryEntry(value: unknown): value is LibraryEntry {
  if (typeof value !== 'object' || value === null) return false;

  const entry = value as Partial<LibraryEntry>;
  return (
    isManga(entry.manga) &&
    typeof entry.shelf === 'string' &&
    SHELF_VALUES.has(entry.shelf) &&
    (entry.lastChapter === undefined || isPositiveInteger(entry.lastChapter)) &&
    (entry.progress === undefined || isLibraryProgress(entry.progress)) &&
    typeof entry.updatedAt === 'string' &&
    !Number.isNaN(Date.parse(entry.updatedAt))
  );
}

export function isLibrarySummary(value: unknown): value is LibrarySummary {
  if (typeof value !== 'object' || value === null) return false;

  const summary = value as Partial<LibrarySummary>;
  return (
    Array.isArray(summary.reading) &&
    summary.reading.every(isLibraryEntry) &&
    Array.isArray(summary.saved) &&
    summary.saved.every(isLibraryEntry) &&
    (summary.source === 'fixture' || summary.source === 'api')
  );
}
