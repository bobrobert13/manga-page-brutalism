import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { READING_MODE, STORAGE_KEYS } from '@/config/index.config';
import { setTourActive } from '@/features/viewer/tour/tour.activity';
import { VIEWER_PAGES } from '../../../../tests/fixtures/viewer';
import { mountComposable } from '../../../../tests/harness/mountComposable';
import { useViewerPersistence } from './useViewerPersistence';
import { useViewerState } from './useViewerState';

describe('useViewerPersistence lifecycle', () => {
  const storageKey = 'berserk-374';
  const key = (name: string) => `${STORAGE_KEYS.viewerPrefix}-${storageKey}-${name}`;
  const wrappers = new Set<ReturnType<typeof mountComposable>['wrapper']>();

  function setup() {
    const mounted = mountComposable(() => {
      const state = useViewerState([...VIEWER_PAGES], 0, READING_MODE.page);
      useViewerPersistence(state, storageKey);
      return state;
    });
    wrappers.add(mounted.wrapper);
    return mounted;
  }

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
  });

  it('restores saved mode and page on mount', () => {
    localStorage.setItem(STORAGE_KEYS.viewerMode, READING_MODE.slider);
    localStorage.setItem(key('page'), '2');

    const { result: state } = setup();

    expect(state.mode.value).toBe(READING_MODE.slider);
    expect(state.currentIndex.value).toBe(2);
  });

  it('ignores malformed persisted values', () => {
    localStorage.setItem(key('mode'), 'book');
    localStorage.setItem(key('page'), '2px');

    const { result: state } = setup();

    expect(state.mode.value).toBe(READING_MODE.page);
    expect(state.currentIndex.value).toBe(0);
  });

  it('keeps page progress per chapter but the mode global', async () => {
    const { result: state } = setup();

    state.setMode(READING_MODE.cascade);
    state.goToPage(3);
    await nextTick();

    // Progress belongs to this chapter…
    expect(localStorage.getItem(key('page'))).toBe('3');
    // …but the reading mode is a preference, shared across chapters.
    expect(localStorage.getItem(STORAGE_KEYS.viewerMode)).toBe(READING_MODE.cascade);
  });

  it('carries the chosen mode into the next chapter', () => {
    localStorage.setItem(STORAGE_KEYS.viewerMode, READING_MODE.slider);

    const { result: state } = setup();

    // A different chapter mount reads the same preference, so it does not reset.
    expect(state.mode.value).toBe(READING_MODE.slider);
  });

  it('prefers the standing mode over a legacy per-chapter value', () => {
    localStorage.setItem(key('mode'), READING_MODE.cascade);
    localStorage.setItem(STORAGE_KEYS.viewerMode, READING_MODE.slider);

    const { result: state } = setup();

    expect(state.mode.value).toBe(READING_MODE.slider);
  });

  it('still reads a legacy per-chapter mode when no preference exists yet', () => {
    localStorage.setItem(key('mode'), READING_MODE.slider);

    const { result: state } = setup();

    expect(state.mode.value).toBe(READING_MODE.slider);
  });

  it('does not persist the modes the tour demonstrates', async () => {
    const { result: state } = setup();
    state.setMode(READING_MODE.cascade);
    await nextTick();

    setTourActive(true);
    state.setMode(READING_MODE.page);
    state.setMode(READING_MODE.slider);
    await nextTick();
    expect(localStorage.getItem(STORAGE_KEYS.viewerMode)).toBe(READING_MODE.cascade);

    setTourActive(false);
    state.setMode(READING_MODE.page);
    await nextTick();
    expect(localStorage.getItem(STORAGE_KEYS.viewerMode)).toBe(READING_MODE.page);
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
