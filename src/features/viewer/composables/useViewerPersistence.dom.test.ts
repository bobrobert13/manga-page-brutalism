import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import {
  READING_MODE,
  STORAGE_KEYS,
  VIEWER_MODE_COOKIE,
  type ReadingMode,
} from '@/config/index.config';
import { setTourActive } from '@/features/viewer/tour/tour.activity';
import { VIEWER_PAGES } from '../../../../tests/fixtures/viewer';
import { mountComposable } from '../../../../tests/harness/mountComposable';
import { useViewerPersistence } from './useViewerPersistence';
import { useViewerState } from './useViewerState';

function clearModeCookie(): void {
  document.cookie = `${VIEWER_MODE_COOKIE}=; path=/; max-age=0`;
}

function modeCookie(): string | null {
  const entry = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${VIEWER_MODE_COOKIE}=`));
  return entry ? decodeURIComponent(entry.slice(VIEWER_MODE_COOKIE.length + 1)) : null;
}

describe('useViewerPersistence lifecycle', () => {
  const storageKey = 'berserk-374';
  const key = (name: string) => `${STORAGE_KEYS.viewerPrefix}-${storageKey}-${name}`;
  const wrappers = new Set<ReturnType<typeof mountComposable>['wrapper']>();

  function setup(initialMode: ReadingMode = READING_MODE.page) {
    const mounted = mountComposable(() => {
      const state = useViewerState([...VIEWER_PAGES], 0, initialMode);
      useViewerPersistence(state, storageKey);
      return state;
    });
    wrappers.add(mounted.wrapper);
    return mounted;
  }

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
    clearModeCookie();
  });

  it('restores page progress on mount', () => {
    localStorage.setItem(key('page'), '2');

    const { result: state } = setup();

    expect(state.currentIndex.value).toBe(2);
  });

  it('ignores malformed persisted page values', () => {
    localStorage.setItem(key('page'), '2px');

    const { result: state } = setup();

    expect(state.currentIndex.value).toBe(0);
  });

  it('never changes the mode on mount when the server already painted it', () => {
    // The route resolved this from the cookie; re-applying would repaint.
    const setMode = vi.fn();
    const mounted = mountComposable(() => {
      const state = useViewerState([...VIEWER_PAGES], 0, READING_MODE.slider);
      const spyState = { ...state, setMode };
      useViewerPersistence(spyState, storageKey, { serverMode: READING_MODE.slider });
      return state;
    });
    wrappers.add(mounted.wrapper);

    expect(setMode).not.toHaveBeenCalled();
    expect(mounted.result.mode.value).toBe(READING_MODE.slider);
  });

  it('keeps page progress per chapter but the mode in a cookie', async () => {
    const { result: state } = setup();

    state.setMode(READING_MODE.cascade);
    state.goToPage(3);
    await nextTick();

    // Progress belongs to this chapter…
    expect(localStorage.getItem(key('page'))).toBe('3');
    // …but the mode is a preference the server must see on the next request.
    expect(modeCookie()).toBe(READING_MODE.cascade);
  });

  it('carries the chosen mode into the next chapter', () => {
    document.cookie = `${VIEWER_MODE_COOKIE}=slider; path=/`;

    const { result: state } = setup(READING_MODE.cascade);

    // A different chapter mount adopts the live cookie, so it does not reset.
    expect(state.mode.value).toBe(READING_MODE.slider);
  });

  it('migrates a pre-cookie localStorage preference', () => {
    localStorage.setItem(STORAGE_KEYS.viewerMode, READING_MODE.slider);

    const { result: state } = setup();

    expect(state.mode.value).toBe(READING_MODE.slider);
  });

  it('prefers the cookie over a stale legacy value', () => {
    localStorage.setItem(STORAGE_KEYS.viewerMode, READING_MODE.cascade);
    document.cookie = `${VIEWER_MODE_COOKIE}=page; path=/`;

    const { result: state } = setup(READING_MODE.cascade);

    expect(state.mode.value).toBe(READING_MODE.page);
  });

  it('does not persist the modes the tour demonstrates', async () => {
    const { result: state } = setup();
    state.setMode(READING_MODE.cascade);
    await nextTick();
    expect(modeCookie()).toBe(READING_MODE.cascade);

    setTourActive(true);
    state.setMode(READING_MODE.page);
    state.setMode(READING_MODE.slider);
    await nextTick();
    expect(modeCookie()).toBe(READING_MODE.cascade);

    setTourActive(false);
    state.setMode(READING_MODE.page);
    await nextTick();
    expect(modeCookie()).toBe(READING_MODE.page);
  });

  it('remains usable when storage access throws', async () => {
    const getItem = vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    const { result: state } = setup();
    state.goToPage(1);
    await nextTick();

    expect(state.currentIndex.value).toBe(1);
    expect(getItem).toHaveBeenCalled();
    expect(setItem).toHaveBeenCalled();
  });
});
