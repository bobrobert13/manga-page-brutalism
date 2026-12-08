import { describe, expect, it } from 'vitest';
import { LIBRARY_SHELF } from '@/config/index.config';
import { MANGAS } from '@/data/catalog/mangas.fixture';
import type { LibraryEntry } from '@/types/library';
import { sortByRecency, takeContinuation } from './library.queries';

function entry(slug: string, updatedAt: string): LibraryEntry {
  const manga = MANGAS.find((item) => item.slug === slug);
  if (!manga) throw new Error(`Missing fixture for ${slug}.`);

  return {
    manga,
    shelf: LIBRARY_SHELF.reading,
    lastChapter: 1,
    progress: { page: 1, total: 10 },
    updatedAt,
  };
}

const older = entry('berserk', '2026-12-01T10:00:00.000Z');
const newer = entry('watchmen', '2026-12-07T10:00:00.000Z');
const middle = entry('saga', '2026-12-04T10:00:00.000Z');

describe('library queries', () => {
  it('sorts from newest to oldest without mutating the input', () => {
    const input = [older, newer, middle];

    const sorted = sortByRecency(input);

    expect(sorted.map((item) => item.manga.slug)).toEqual(['watchmen', 'saga', 'berserk']);
    expect(input).toEqual([older, newer, middle]);
  });

  it('treats an unparseable date as the oldest entry', () => {
    const broken = entry('invincible', 'not-a-date');

    expect(sortByRecency([broken, older])[1]).toBe(broken);
  });

  it('limits the continuation shelf and keeps the most recent first', () => {
    const continuation = takeContinuation([older, newer, middle], 2);

    expect(continuation.map((item) => item.manga.slug)).toEqual(['watchmen', 'saga']);
  });

  it('returns an empty shelf for a non-positive limit', () => {
    expect(takeContinuation([older, newer], 0)).toEqual([]);
    expect(takeContinuation([older, newer], -3)).toEqual([]);
  });
});
