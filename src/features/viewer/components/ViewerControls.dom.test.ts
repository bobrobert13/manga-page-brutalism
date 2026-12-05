import { afterEach, describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { ref } from 'vue';
import { createViewerStateMock } from '../../../../tests/fixtures/viewerState';
import { createViewerAutoScrollMock, viewerProvide } from '../../../../tests/harness/viewerProvide';
import ViewerControls from './ViewerControls.vue';

describe('ViewerControls', () => {
  const wrappers = new Set<VueWrapper>();

  function setup(chromeVisible = true) {
    const state = createViewerStateMock();
    const autoScroll = createViewerAutoScrollMock();
    const wrapper = mount(ViewerControls, {
      global: { provide: viewerProvide(state, ref(chromeVisible), autoScroll) },
    });
    wrappers.add(wrapper);
    return { state, autoScroll, wrapper };
  }

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
  });

  it('offers a single settings entry point instead of a stack of buttons', () => {
    const { wrapper } = setup();

    const buttons = wrapper.findAll('button');
    expect(buttons).toHaveLength(1);
    expect(wrapper.find('[aria-label="Abrir ajustes del visor"]').exists()).toBe(true);
  });

  it('opens and closes the settings panel through the button', async () => {
    const { autoScroll, wrapper } = setup();

    await wrapper.get('.vp-settings__btn').trigger('click');
    expect(autoScroll.setPanelOpen).toHaveBeenCalledWith(true);

    autoScroll.isPanelOpen.value = true;
    await wrapper.vm.$nextTick();
    await wrapper.get('.vp-settings__btn').trigger('click');
    expect(autoScroll.setPanelOpen).toHaveBeenLastCalledWith(false);
  });

  it('reflects hidden chrome through component state', () => {
    const { wrapper } = setup(false);

    expect(wrapper.get('.vp-settings').classes()).toContain('vp-chrome--hidden');
  });

  it('marks the anchor and the active playback state', async () => {
    const { autoScroll, wrapper } = setup();
    autoScroll.status.value = 'playing';
    await wrapper.vm.$nextTick();

    expect(wrapper.get('.vp-settings').attributes('data-tour')).toBe('controls');
    expect(wrapper.get('.vp-settings__btn').classes()).toContain('vp-settings__btn--active');
  });
});
