/**
 * Reading mode preference, shared by the server route and the viewer island.
 *
 * The mode decides which branch renders inside the stage, so it has to be known
 * *before* the first paint. localStorage is unavailable on the server, which
 * left the page painting the default mode and snapping to the reader's choice
 * after hydration. A cookie is the one store both sides can read, so it is the
 * source of truth; localStorage remains only as a pre-cookie migration path.
 */
import {
  READING_MODE,
  STORAGE_KEYS,
  VIEWER_MODE_COOKIE,
  VIEWER_CONFIG,
  type ReadingMode,
} from '@/config/index.config';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function parseReadingMode(value: string | null | undefined): ReadingMode | null {
  if (!value) return null;
  return Object.values(READING_MODE).includes(value as ReadingMode) ? (value as ReadingMode) : null;
}

/** Reads one cookie out of a raw `document.cookie` / `Cookie` header string. */
export function readModeFromCookieString(
  cookieHeader: string,
  name = VIEWER_MODE_COOKIE
): string | null {
  for (const entry of cookieHeader.split(';')) {
    const [key, ...rest] = entry.split('=');
    if (key?.trim() === name) return decodeURIComponent(rest.join('=').trim());
  }
  return null;
}

/**
 * Resolves the mode to use on mount.
 *
 * The cookie is live truth, so it wins: that way a stale prefetched page or a
 * change made in another tab still self-corrects. In the normal case the server
 * painted the same value, so the comparison in the caller sees no change and
 * nothing repaints.
 */
export function resolveInitialReadingMode(input: {
  cookieHeader?: string | null;
  serverMode?: ReadingMode | null;
  legacyStorageMode?: string | null;
}): ReadingMode {
  const fromCookie = input.cookieHeader
    ? parseReadingMode(readModeFromCookieString(input.cookieHeader))
    : null;

  return (
    fromCookie ??
    parseReadingMode(input.serverMode) ??
    parseReadingMode(input.legacyStorageMode) ??
    VIEWER_CONFIG.defaultMode
  );
}

/** Persists the mode so the next page is served already in it. */
export function writeModeCookie(mode: ReadingMode): void {
  if (typeof document === 'undefined') return;
  try {
    document.cookie = `${VIEWER_MODE_COOKIE}=${encodeURIComponent(mode)}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
  } catch {
    // Reading stays usable when cookies are blocked.
  }
}

export function readLegacyStoredMode(): string | null {
  try {
    return typeof localStorage === 'undefined'
      ? null
      : localStorage.getItem(STORAGE_KEYS.viewerMode);
  } catch {
    return null;
  }
}
