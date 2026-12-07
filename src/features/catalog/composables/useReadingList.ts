/**
 * Saved-titles list — small, local, and tolerant of bad storage.
 *
 * It is a convenience until accounts own the list; nothing here talks to the
 * network, so it never blocks reading.
 */
import { CATALOG_CONFIG, READING_LIST_PREFIX } from '@/config/index.config';

const LIMIT = CATALOG_CONFIG.readingListLimit;

function storageKey(scope: string): string {
  return `${READING_LIST_PREFIX}-${encodeURIComponent(scope)}`;
}

function read(scope: string): readonly string[] {
  try {
    const raw = localStorage.getItem(storageKey(scope));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === 'string').slice(0, LIMIT);
  } catch {
    return [];
  }
}

function write(scope: string, slugs: readonly string[]): void {
  try {
    localStorage.setItem(storageKey(scope), JSON.stringify(slugs));
  } catch {
    // Storage can be unavailable (private mode); the list is an enhancement.
  }
}

/** Adds or removes a slug; returns whether it is saved afterwards. */
function toggle(scope: string, slug: string): boolean {
  const current = read(scope);
  const saved = current.includes(slug);
  const next = saved
    ? current.filter((entry) => entry !== slug)
    : [slug, ...current.filter((entry) => entry !== slug)].slice(0, LIMIT);

  write(scope, next);
  return !saved;
}

export const readingList = {
  LIMIT,
  storageKey,
  read,
  toggle,
  isSaved: (scope: string, slug: string) => read(scope).includes(slug),
};
