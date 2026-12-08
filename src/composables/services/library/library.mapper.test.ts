import { describe, expect, it } from 'vitest';
import { LIBRARY_SHELF } from '@/config/index.config';
import { MANGAS } from '@/data/catalog/mangas.fixture';
import type { LibraryEntry } from '@/types/library';
import { isLibraryEntry, isLibraryProgress, isLibrarySummary } from './library.mapper';

const manga = MANGAS[0];
if (!manga) throw new Error('The catalog fixture needs at least one title.');

function entry(overrides: Partial<LibraryEntry> = {}): LibraryEntry {
  return {
    manga,
    shelf: LIBRARY_SHELF.reading,
    lastChapter: 12,
    progress: { page: 4, total: 18 },
    updatedAt: '2026-12-07T10:00:00.000Z',
    ...overrides,
  };
}

describe('library mapper', () => {
  it('accepts a complete reading entry', () => {
    expect(isLibraryEntry(entry())).toBe(true);
  });

  it('accepts a saved entry without reading-only fields', () => {
    expect(
      isLibraryEntry(
        entry({
          shelf: LIBRARY_SHELF.saved,
          lastChapter: undefined,
          progress: undefined,
        })
      )
    ).toBe(true);
  });

  it('rejects unknown shelves', () => {
    expect(isLibraryEntry(entry({ shelf: 'Favoritos' as never }))).toBe(false);
  });

  it('rejects a progress outside the chapter bounds', () => {
    expect(isLibraryProgress({ page: 20, total: 18 })).toBe(false);
    expect(isLibraryProgress({ page: 0, total: 0 })).toBe(false);
    expect(isLibraryProgress({ page: -1, total: 18 })).toBe(false);
    expect(isLibraryProgress({ page: 4, total: 18 })).toBe(true);
  });

  it('rejects a chapter that is not a positive integer', () => {
    expect(isLibraryEntry(entry({ lastChapter: 0 }))).toBe(false);
    expect(isLibraryEntry(entry({ lastChapter: 12.5 }))).toBe(false);
  });

  it('rejects an unparseable timestamp', () => {
    expect(isLibraryEntry(entry({ updatedAt: 'ayer' }))).toBe(false);
  });

  it('rejects a manga-shaped object that is not a manga', () => {
    expect(isLibraryEntry({ ...entry(), manga: { slug: 'berserk' } })).toBe(false);
  });

  it('validates a full summary with provenance', () => {
    expect(isLibrarySummary({ reading: [entry()], saved: [], source: 'fixture' })).toBe(true);
    expect(isLibrarySummary({ reading: [entry()], saved: [], source: 'api' })).toBe(true);
    expect(isLibrarySummary({ reading: [entry()], saved: [], source: 'cache' })).toBe(false);
    expect(isLibrarySummary({ reading: 'nope', saved: [], source: 'api' })).toBe(false);
    expect(isLibrarySummary(null)).toBe(false);
  });
});
