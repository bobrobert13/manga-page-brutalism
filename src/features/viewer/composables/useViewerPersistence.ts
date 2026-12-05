import { onMounted, watch } from 'vue';
import { STORAGE_KEYS, type ReadingMode } from '@/config/index.config';
import { isTourActive } from '@/features/viewer/tour/tour.activity';
import {
  parseReadingMode,
  readLegacyStoredMode,
  resolveInitialReadingMode,
  writeModeCookie,
} from '@/features/viewer/lib/mode-preference';
import type { ViewerState } from './useViewerState';

export function parseStoredMode(value: string | null): ReadingMode | null {
  return parseReadingMode(value);
}

export function parseStoredPage(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export interface ViewerPersistenceOptions {
  /** Mode the server already painted; prevents any re-apply on mount. */
  serverMode?: ReadingMode | null;
}

/**
 * Progress is per chapter; the reading mode is not.
 *
 * The mode picks which branch renders, so the route serves the page already in
 * the reader's mode (it reads the cookie server-side). The client therefore
 * must not re-apply it on mount: doing so is exactly what produced the visible
 * snap from the default mode to the chosen one. This hook only keeps the cookie
 * in sync and restores per-chapter progress.
 */
export function useViewerPersistence(
  state: ViewerState,
  storageKey: string,
  options: ViewerPersistenceOptions = {}
): void {
  const progressKey = (key: string) => `${STORAGE_KEYS.viewerPrefix}-${storageKey}-${key}`;

  function read(key: string): string | null {
    try {
      return localStorage.getItem(progressKey(key));
    } catch {
      return null;
    }
  }

  function write(key: string, value: string): void {
    try {
      localStorage.setItem(progressKey(key), value);
    } catch {
      // Reader progress remains usable without persistence.
    }
  }

  onMounted(() => {
    // Only adopt a stored mode when the server could not know it. When the
    // server already painted it, this resolves to the current value and the
    // screen does not change.
    const initial = resolveInitialReadingMode({
      serverMode: options.serverMode ?? null,
      cookieHeader: typeof document === 'undefined' ? null : document.cookie,
      legacyStorageMode: readLegacyStoredMode(),
    });
    if (initial !== state.mode.value) state.setMode(initial);

    const savedPage = parseStoredPage(read('page'));
    if (savedPage !== null) state.goToPage(savedPage);
  });

  // The tour walks through every mode; those switches are demonstrations, not
  // the reader's choice, so nothing is written until it ends.
  watch(state.mode, (mode) => {
    if (isTourActive()) return;
    writeModeCookie(mode);
  });
  watch(state.currentIndex, (index) => write('page', String(index)));
}
