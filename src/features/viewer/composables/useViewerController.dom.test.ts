import { afterEach, describe, expect, it } from 'vitest';
import { ref } from 'vue';
import { READING_MODE, STORAGE_KEYS } from '@/config/index.config';
import { VIEWER_PAGES } from '../../../../tests/fixtures/viewer';
import { mountComposable } from '../../../../tests/harness/mountComposable';
import { useViewerController } from './useViewerController';

describe('useViewerController', () => {
  const wrappers = new Set<ReturnType<typeof mountComposable>['wrapper']>();
  const progressKey = `${STORAGE_KEYS.viewerPrefix}-berserk-374-page`;

  function setup() {
    const mounted = mountComposable(() =>
      useViewerController({
        pages: [...VIEWER_PAGES],
        initialMode: READING_MODE.page,
        storageKey: 'berserk-374',
        stageElement: ref(null),
      })
    );
    wrappers.add(mounted.wrapper);
    return { ...mounted, controller: mounted.result };
  }

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
    history.replaceState(null, '', '/');
  });

  it('gives a valid URL page precedence over persisted progress', () => {
    localStorage.setItem(progressKey, '1');
    history.replaceState(null, '', '/reader?page=3');

    const { controller } = setup();

    expect(controller.state.currentIndex.value).toBe(2);
  });

  it('leaves the guided tour to decide first-run visibility on its own', () => {
    const { controller } = setup();

    expect(controller.state.isOnboardingVisible.value).toBe(false);
  });

  it('exposes auto-scroll alongside state so the tour can pause playback', () => {
    const { controller } = setup();

    expect(typeof controller.autoScroll.pause).toBe('function');
    expect(controller.autoScroll.isPlaying.value).toBe(false);
  });
});
