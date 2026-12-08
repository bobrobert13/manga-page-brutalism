import { describe, expect, it } from 'vitest';
import { LIBRARY_SHELF } from '@/config/index.config';
import { MANGAS } from '@/data/catalog/mangas.fixture';
import type { LibraryEntry, LibrarySummary } from '@/types/library';
import {
  buildLibraryStats,
  formatMemberSince,
  progressLabel,
  progressPercent,
  relativeReadingValue,
} from './library-display';

const NOW = Date.UTC(2026, 11, 7, 12);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function manga(slug: string) {
  const found = MANGAS.find((item) => item.slug === slug);
  if (!found) throw new Error(`Missing fixture for ${slug}.`);
  return found;
}

function entry(overrides: Partial<LibraryEntry> = {}): LibraryEntry {
  return {
    manga: manga('berserk'),
    shelf: LIBRARY_SHELF.reading,
    lastChapter: 374,
    progress: { page: 11, total: 18 },
    updatedAt: new Date(NOW - 2 * HOUR).toISOString(),
    ...overrides,
  };
}

function summary(overrides: Partial<LibrarySummary> = {}): LibrarySummary {
  return {
    reading: [entry()],
    saved: [
      entry({
        manga: manga('watchmen'),
        shelf: LIBRARY_SHELF.saved,
        lastChapter: undefined,
        progress: undefined,
      }),
    ],
    source: 'fixture',
    ...overrides,
  };
}

describe('library display', () => {
  it('turns chapter progress into a bounded percentage', () => {
    expect(progressPercent(entry())).toBe(61);
    expect(progressPercent(entry({ progress: { page: 18, total: 18 } }))).toBe(100);
    expect(progressPercent(entry({ progress: undefined }))).toBeNull();
  });

  it('labels progress with pages when known and with the chapter otherwise', () => {
    expect(progressLabel(entry())).toBe('Pág. 11 / 18');
    expect(progressLabel(entry({ progress: undefined, lastChapter: 12 }))).toBe('Cap. 12');
    expect(progressLabel(entry({ progress: undefined, lastChapter: undefined }))).toBeNull();
  });

  it('formats a relative reading value with stable buckets', () => {
    expect(relativeReadingValue(new Date(NOW - 5 * 60_000).toISOString(), NOW)).toBe('ahora');
    expect(relativeReadingValue(new Date(NOW - 2 * HOUR).toISOString(), NOW)).toBe('2 h');
    expect(relativeReadingValue(new Date(NOW - 30 * HOUR).toISOString(), NOW)).toBe('ayer');
    expect(relativeReadingValue(new Date(NOW - 3 * DAY).toISOString(), NOW)).toBe('3 d');
    expect(relativeReadingValue(new Date(NOW - 21 * DAY).toISOString(), NOW)).toBe('3 sem');
    expect(relativeReadingValue('not-a-date', NOW)).toBe('—');
  });

  it('formats the member-since date in the site locale', () => {
    // Mediodía UTC: el mediodía local sigue siendo el mismo día en es-UY.
    expect(formatMemberSince(Date.UTC(2025, 2, 14, 12))).toBe('14 de marzo de 2025');
    expect(formatMemberSince(Number.NaN)).toBe('—');
  });

  it('builds four honest metrics from the summary and the profile', () => {
    const stats = buildLibraryStats(summary(), { createdAt: Date.UTC(2025, 2, 14) }, NOW);

    expect(stats.map((stat) => stat.label)).toEqual([
      'En curso',
      'Guardados',
      'Última lectura',
      'Miembro desde',
    ]);
    expect(stats.map((stat) => stat.value)).toEqual(['01', '01', '2 h', '2025']);
    expect(stats[2]?.hint).toBe('BERSERK');
    expect(stats[3]?.hint).toBe('marzo');
  });

  it('degrades to placeholders when the library is empty', () => {
    const stats = buildLibraryStats(
      { reading: [], saved: [], source: 'fixture' },
      { createdAt: Date.UTC(2025, 2, 14) },
      NOW
    );

    expect(stats.map((stat) => stat.value)).toEqual(['00', '00', '—', '2025']);
  });

  it('keeps every tone within the known surface palette', () => {
    const stats = buildLibraryStats(summary(), { createdAt: NOW }, NOW);

    for (const stat of stats) {
      expect(['ink', 'paper', 'yellow', 'red']).toContain(stat.tone);
    }
  });
});
