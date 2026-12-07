import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import ViewerStage from '@/features/viewer/components/ViewerStage.vue';
import { VIEWER_CONFIG, VIEWER_ZOOM, type ReadingMode } from '@/config/index.config';

import { createViewerStateMock } from '../../../../tests/fixtures/viewerState';
import { viewerProvide } from '../../../../tests/harness/viewerProvide';

type ObserverCallback = IntersectionObserverCallback;

class FakeIntersectionObserver implements IntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];

  readonly root = null;
  readonly rootMargin = '0px';
  readonly scrollMargin = '0px';
  readonly thresholds = [0.1];
  readonly observe = vi.fn();
  readonly unobserve = vi.fn();
  readonly disconnect = vi.fn();
  readonly takeRecords = vi.fn(() => []);

  constructor(private readonly callback: ObserverCallback) {
    FakeIntersectionObserver.instances.push(this);
  }

  intersect(target: Element, isIntersecting = true) {
    this.callback(
      [
        {
          boundingClientRect: target.getBoundingClientRect(),
          intersectionRatio: isIntersecting ? 1 : 0,
          intersectionRect: target.getBoundingClientRect(),
          isIntersecting,
          rootBounds: null,
          target,
          time: 0,
        },
      ],
      this
    );
  }
}

function mountStage(mode: ReadingMode = 'page') {
  const state = createViewerStateMock();
  state.mode.value = mode;
  const wrapper = mount(ViewerStage, {
    global: {
      provide: viewerProvide(state),
    },
  });

  return { state, wrapper };
}

describe('ViewerStage', () => {
  beforeEach(() => {
    FakeIntersectionObserver.instances = [];
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders only the selected page in page mode', async () => {
    const { state, wrapper } = mountStage();

    expect(wrapper.find('.vp-stage__page').exists()).toBe(true);
    expect(wrapper.find('.vp-page__wrap').attributes('data-page')).toBe('2');
    expect(wrapper.find('[data-page="2"]').exists()).toBe(true);

    state.zoom.value = VIEWER_ZOOM.in;
    await nextTick();

    expect(wrapper.get('.vp-stage').attributes('style')).toContain('--vp-zoom: 1.4');
  });

  it('scales the whole stage so zoom works the same in every mode', async () => {
    const { state, wrapper } = mountStage('cascade');

    expect(wrapper.get('.vp-stage').attributes('style')).toContain('--vp-zoom: 1');

    state.zoom.value = VIEWER_ZOOM.out;
    await nextTick();

    expect(wrapper.get('.vp-stage').attributes('style')).toContain('--vp-zoom: 0.8');
    // The cascade column widens/narrows with the same scale instead of drifting.
    expect(wrapper.get('.vp-stage').attributes('style')).toContain('--vp-cascade-max');
  });

  it('hydrates cascade pages as they enter the viewport', async () => {
    const { wrapper } = mountStage('cascade');
    await nextTick();

    const pages = wrapper.findAll('.vp-page');
    const observer = FakeIntersectionObserver.instances.at(-1);

    expect(pages).toHaveLength(4);
    expect(pages[0].find('svg').exists()).toBe(true);
    expect(pages[1].find('svg').exists()).toBe(true);
    expect(pages[2].find('svg').exists()).toBe(false);
    expect(observer?.observe).toHaveBeenCalledTimes(4);

    observer?.intersect(pages[2].element);
    await nextTick();

    expect(pages[2].find('svg').attributes('data-page')).toBe('3');
  });

  it('shows the scroll hint with the configured cascade width on the first page', async () => {
    const { state, wrapper } = mountStage('cascade');
    state.currentIndex.value = 0;
    await nextTick();

    const hint = wrapper.get('.vp-stage__hint');
    expect(hint.text()).toBe('↓ deslizá para leer');
    expect(wrapper.get('.vp-stage__cascade').attributes('style')).toContain(
      '--vp-cascade-max: 880px'
    );
    expect(wrapper.get('.vp-stage__cascade').attributes('style')).toContain(
      '--vp-cascade-max: ' + VIEWER_CONFIG.cascadeMaxWidthPx + 'px'
    );
  });

  it('hides the scroll hint once the reader advances past the first page', async () => {
    const { state, wrapper } = mountStage('cascade');
    state.currentIndex.value = 2;
    await nextTick();

    expect(wrapper.find('.vp-stage__hint').exists()).toBe(false);
  });

  it('keeps the page mode hint unchanged', async () => {
    const { wrapper } = mountStage('page');
    await nextTick();

    expect(wrapper.get('.vp-stage__hint').text()).toContain('swipe');
    expect(wrapper.get('.vp-stage__hint').attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('.vp-stage__cascade').exists()).toBe(false);
  });

  it('shows the scroll hint in slider mode until the reader advances', async () => {
    const { state, wrapper } = mountStage('slider');
    state.currentIndex.value = 0;
    await nextTick();

    expect(wrapper.get('.vp-stage__hint').text()).toBe('↔ deslizá para pasar');
    expect(wrapper.find('.vp-stage__slider').exists()).toBe(true);

    state.currentIndex.value = 1;
    await nextTick();

    expect(wrapper.find('.vp-stage__hint').exists()).toBe(false);
  });

  it('removes the cascade hint when the mode changes away from cascade', async () => {
    const { state, wrapper } = mountStage('cascade');
    state.currentIndex.value = 0;
    await nextTick();

    expect(wrapper.find('.vp-stage__hint').exists()).toBe(true);

    state.mode.value = 'slider';
    await nextTick();

    expect(wrapper.get('.vp-stage__hint').text()).toBe('↔ deslizá para pasar');
    expect(wrapper.find('.vp-stage__slider').exists()).toBe(true);
  });

  it('disconnects the page observer when unmounted', () => {
    const { wrapper } = mountStage('slider');
    const observer = FakeIntersectionObserver.instances.at(-1);

    wrapper.unmount();

    expect(observer?.disconnect).toHaveBeenCalledOnce();
  });
});
