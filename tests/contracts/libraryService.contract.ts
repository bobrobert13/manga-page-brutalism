import { describe, expect, it } from 'vitest';
import { LIBRARY_SHELF } from '@/config/index.config';
import type { LibraryService } from '@/composables/services/library/library-service.contract';
import type { ServiceResult } from '@/composables/services/shared/service-result';
import type { LibrarySummary } from '@/types/library';

function unwrap<T>(result: ServiceResult<T>): T {
  if (!result.ok) throw new Error(`Expected success, received ${result.error.code}.`);
  return result.data;
}

function newestFirst(entries: readonly { updatedAt: string }[]): boolean {
  return entries.every(
    (entry, index) =>
      index === 0 || Date.parse(entries[index - 1].updatedAt) >= Date.parse(entry.updatedAt)
  );
}

/**
 * Invariantes que ambas implementaciones deben cumplir. Los valores concretos
 * no entran: el adapter HTTP y el fixture pueden devolver bibliotecas distintas,
 * pero no formas distintas.
 */
export function libraryServiceContract(name: string, createService: () => LibraryService): void {
  describe(`${name} library service contract`, () => {
    it('returns both shelves with their provenance', async () => {
      const summary = unwrap(await createService().getSummary());

      expect(summary.reading.length).toBeGreaterThan(0);
      expect(summary.saved.length).toBeGreaterThan(0);
      expect(['fixture', 'api']).toContain(summary.source);
    });

    it('orders the reading shelf from newest to oldest', async () => {
      const summary = unwrap(await createService().getSummary());

      expect(newestFirst(summary.reading)).toBe(true);
    });

    it('gives every reading entry a chapter and a bounded progress', async () => {
      const summary = unwrap(await createService().getSummary());

      for (const entry of summary.reading) {
        expect(entry.shelf).toBe(LIBRARY_SHELF.reading);
        expect(entry.lastChapter).toBeGreaterThan(0);
        expect(entry.progress).toBeDefined();
        if (!entry.progress) continue;
        expect(entry.progress.total).toBeGreaterThan(0);
        expect(entry.progress.page).toBeGreaterThanOrEqual(0);
        expect(entry.progress.page).toBeLessThanOrEqual(entry.progress.total);
      }
    });

    it('keeps reading-only fields out of the saved shelf', async () => {
      const summary = unwrap(await createService().getSummary());

      for (const entry of summary.saved) {
        expect(entry.shelf).toBe(LIBRARY_SHELF.saved);
        expect(entry.lastChapter).toBeUndefined();
        expect(entry.progress).toBeUndefined();
      }
    });

    it('never repeats a title inside the same shelf', async () => {
      const summary = unwrap(await createService().getSummary());

      for (const shelf of [summary.reading, summary.saved]) {
        const slugs = shelf.map((entry) => entry.manga.slug);
        expect(new Set(slugs).size).toBe(slugs.length);
      }
    });

    it('carries a stable summary shape for the page', async () => {
      const summary: LibrarySummary = unwrap(await createService().getSummary());

      expect(Object.keys(summary).toSorted()).toEqual(['reading', 'saved', 'source']);
    });
  });
}
