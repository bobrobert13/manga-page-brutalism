import { onMounted, watch } from 'vue';
import { READING_MODE, STORAGE_KEYS, type ReadingMode } from '@/config/index.config';
import { isTourActive } from '@/features/viewer/tour/tour.activity';
import type { ViewerState } from './useViewerState';

export function parseStoredMode(value: string | null): ReadingMode | null {
  return Object.values(READING_MODE).includes(value as ReadingMode) ? (value as ReadingMode) : null;
}

export function parseStoredPage(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Progress is per chapter; the reading mode is not.
 *
 * The mode is a preference about *how* someone reads, so it lives under its own
 * global key and survives moving to the next chapter. Page progress stays
 * namespaced by chapter, because that is what it describes.
 */
export function useViewerPersistence(state: ViewerState, storageKey: string): void {
  const progressKey = (key: string) => `${STORAGE_KEYS.viewerPrefix}-${storageKey}-${key}`;

  function readKey(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeKey(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Reader progress remains usable without persistence.
    }
  }

  function read(key: string): string | null {
    return readKey(progressKey(key));
  }

  function write(key: string, value: string): void {
    writeKey(progressKey(key), value);
  }

  onMounted(() => {
    // Mode first: a chapter's own legacy value should not override the reader's
    // standing preference. The per-chapter key is only a pre-migration fallback.
    const savedMode =
      parseStoredMode(readKey(STORAGE_KEYS.viewerMode)) ?? parseStoredMode(read('mode'));
    if (savedMode) state.setMode(savedMode);

    const savedPage = parseStoredPage(read('page'));
    if (savedPage !== null) state.goToPage(savedPage);
  });

  // The tour walks through every mode; those switches are demonstrations, not
  // the reader's choice, so nothing is written until it ends.
  watch(state.mode, (mode) => {
    if (isTourActive()) return;
    writeKey(STORAGE_KEYS.viewerMode, mode);
  });
  watch(state.currentIndex, (index) => write('page', String(index)));
}
