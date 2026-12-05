/**
 * Persistence for "the tour has been seen".
 *
 * The key is versioned: editing the tour to teach something new can bump the
 * version and re-prompt everyone, without touching any component.
 */
import { STORAGE_KEYS } from '@/config/index.config';
import { TOUR_VERSION } from './tour.version';

export function tourStorageKey(): string {
  return `${STORAGE_KEYS.viewerOnboarded}:v${TOUR_VERSION}`;
}

export function readTourSeen(storage: Pick<Storage, 'getItem'> | null = safeStorage()): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(tourStorageKey()) === '1';
  } catch {
    return false;
  }
}

export function markTourSeen(storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(tourStorageKey(), '1');
  } catch {
    // The reader stays usable when storage is unavailable.
  }
}

export function clearTourSeen(storage: Pick<Storage, 'removeItem'> | null = safeStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(tourStorageKey());
  } catch {
    // Nothing to reconcile when storage is unavailable.
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
