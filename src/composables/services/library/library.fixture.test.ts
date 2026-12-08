import { describe, expect, it } from 'vitest';
import { LIBRARY_SHELF } from '@/config/index.config';
import { MANGAS } from '@/data/catalog/mangas.fixture';
import { buildSyntheticLibrary } from './library.fixture';

const NOW = Date.UTC(2026, 11, 7, 12);

describe('synthetic library fixture', () => {
  it('builds both shelves from the catalog without repeating a title inside one shelf', () => {
    const summary = buildSyntheticLibrary('reader-alpha', MANGAS, NOW);

    expect(summary.source).toBe('fixture');
    expect(summary.reading.length).toBeGreaterThan(0);
    expect(summary.saved.length).toBeGreaterThan(0);

    for (const shelf of [summary.reading, summary.saved]) {
      const slugs = shelf.map((entry) => entry.manga.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it('keeps the same library for the same session', () => {
    const first = buildSyntheticLibrary('reader-alpha', MANGAS, NOW);
    const second = buildSyntheticLibrary('reader-alpha', MANGAS, NOW);

    expect(second).toEqual(first);
  });

  it('gives different sessions different libraries', () => {
    const alpha = buildSyntheticLibrary('reader-alpha', MANGAS, NOW);
    const beta = buildSyntheticLibrary('reader-beta', MANGAS, NOW);

    expect(beta.reading.map((entry) => entry.manga.slug)).not.toEqual(
      alpha.reading.map((entry) => entry.manga.slug)
    );
  });

  it('anchors the reading shelf to the provided clock', () => {
    const summary = buildSyntheticLibrary('reader-alpha', MANGAS, NOW);

    for (const entry of summary.reading) {
      expect(Date.parse(entry.updatedAt)).toBeLessThan(NOW);
    }
    expect(summary.reading[0]?.updatedAt).toBe(new Date(NOW - 3_600_000).toISOString());
  });

  it('keeps reading-only fields out of the saved shelf', () => {
    const summary = buildSyntheticLibrary('reader-alpha', MANGAS, NOW);

    for (const entry of summary.saved) {
      expect(entry.shelf).toBe(LIBRARY_SHELF.saved);
      expect(entry.lastChapter).toBeUndefined();
      expect(entry.progress).toBeUndefined();
    }
  });

  it('survives an empty catalog', () => {
    const summary = buildSyntheticLibrary('reader-alpha', [], NOW);

    expect(summary).toEqual({ reading: [], saved: [], source: 'fixture' });
  });
});
