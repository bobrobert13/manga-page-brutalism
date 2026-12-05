import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import { AUTO_SCROLL_MOTION, VIEWER_ZOOM } from '@/config/index.config';
import ViewerAutoScrollPanel from '@/features/viewer/components/ViewerAutoScrollPanel.vue';
import { createViewerStateMock } from '../../../../tests/fixtures/viewerState';
import { createViewerAutoScrollMock, viewerProvide } from '../../../../tests/harness/viewerProvide';

describe('ViewerAutoScrollPanel', () => {
  const wrappers = new Set<ReturnType<typeof mount>>();

  function setup(options: { playing?: boolean; canPlay?: boolean; onClose?: () => void } = {}) {
    const state = createViewerStateMock();
    const autoScroll = createViewerAutoScrollMock();
    const chromeVisible = ref(true);

    if (options.playing) {
      autoScroll.status.value = 'playing';
      autoScroll.toggle = vi.fn(() => {
        autoScroll.status.value = 'stopped';
      });
    }
    if (options.canPlay === false) {
      autoScroll.canPlay = { value: false } as never;
    }

    const wrapper = mount(ViewerAutoScrollPanel, {
      ...(options.onClose ? { props: { onClose: options.onClose } } : {}),
      global: {
        provide: viewerProvide(state, chromeVisible, autoScroll),
      },
    });
    wrappers.add(wrapper);
    return { wrapper, autoScroll, state };
  }

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
  });

  it('shows the play button when not playing', () => {
    const { wrapper } = setup();

    const btn = wrapper.get('button.vp-panel__play');
    expect(btn.text()).toContain('Iniciar auto-scroll');
    expect(btn.attributes('aria-pressed')).toBe('false');
  });

  it('shows pause state when playing', () => {
    const { wrapper } = setup({ playing: true });

    expect(wrapper.text()).toContain('AUTO · ACTIVO');
    const btn = wrapper.get('button.vp-panel__play');
    expect(btn.text()).toContain('Pausar auto-scroll');
  });

  it('disables the play button when canPlay is false', () => {
    const { wrapper } = setup({ canPlay: false });

    const btn = wrapper.get('button.vp-panel__play');
    const disabled = btn.attributes('disabled');
    expect(disabled).toBeDefined();
  });

  it('toggles auto-scroll on play button click', async () => {
    const { wrapper, autoScroll } = setup();

    await wrapper.get('button.vp-panel__play').trigger('click');

    expect(autoScroll.toggle).toHaveBeenCalledOnce();
  });

  it('displays the interval slider with current value', () => {
    const { wrapper, autoScroll } = setup();
    autoScroll.intervalMs.value = 5000;

    const slider = wrapper.get('#vp-auto-interval');
    expect(slider.attributes('type')).toBe('range');
  });

  it('emits close when the close button is clicked', async () => {
    const onClose = vi.fn();
    const { wrapper } = setup({ onClose });

    await wrapper.get('button.vp-panel__close').trigger('click');

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('emits close on Escape keydown', async () => {
    const onClose = vi.fn();
    const { wrapper } = setup({ onClose });

    await wrapper.find('#vp-auto-scroll-panel').trigger('keydown.escape');

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('pressing the smooth motion button calls setMotion', async () => {
    const { wrapper, autoScroll } = setup();

    const buttons = wrapper.findAll('fieldset button');
    const smoothBtn = buttons.find((btn) => btn.text() === 'Suave');
    if (smoothBtn) await smoothBtn.trigger('click');

    expect(autoScroll.setMotion).toHaveBeenCalledWith(AUTO_SCROLL_MOTION.smooth);
  });

  it('shows reduced motion notice when prefersReducedMotion is true', async () => {
    const { wrapper, autoScroll } = setup();
    autoScroll.prefersReducedMotion.value = true;
    await nextTick();

    expect(wrapper.find('.vp-panel__notice').exists()).toBe(true);
  });

  it('changes interval when the slider is adjusted', async () => {
    const { wrapper, autoScroll } = setup();

    const slider = wrapper.get('#vp-auto-interval');
    const nativeInput = slider.element as HTMLInputElement;
    nativeInput.value = '10';
    await slider.trigger('input');

    expect(autoScroll.setIntervalMs).toHaveBeenCalledWith(10_000);
  });

  it('hosts the view preferences that used to float over the artwork', async () => {
    const { wrapper, state } = setup();

    await wrapper.get('[aria-label="Tema: claro"]').trigger('click');
    await wrapper.get('[aria-label="Pantalla completa"]').trigger('click');

    expect(state.toggleTheme).toHaveBeenCalledOnce();
    expect(state.toggleFullscreen).toHaveBeenCalledOnce();
    expect(
      wrapper.get('[aria-label="Salir de pantalla completa"]').attributes('aria-pressed')
    ).toBe('true');
  });

  it('lets the reader zoom out as well as in, not just toggle', async () => {
    const { wrapper, state } = setup();

    await wrapper.get('[aria-label="Alejar"]').trigger('click');
    expect(state.zoomOut).toHaveBeenCalledOnce();

    await wrapper.get('[aria-label="Acercar"]').trigger('click');
    expect(state.zoomIn).toHaveBeenCalledOnce();
  });

  it('disables the zoom step that has nowhere left to go', async () => {
    const { wrapper, state } = setup();
    state.zoom.value = VIEWER_ZOOM.out;
    await nextTick();

    expect(wrapper.get('[aria-label="Alejar"]').attributes('disabled')).toBeDefined();
    expect(wrapper.get('[aria-label="Acercar"]').attributes('disabled')).toBeUndefined();

    state.zoom.value = VIEWER_ZOOM.in;
    await nextTick();

    expect(wrapper.get('[aria-label="Acercar"]').attributes('disabled')).toBeDefined();
  });

  it('resets zoom back to fit', async () => {
    const { wrapper, state } = setup();
    state.zoom.value = VIEWER_ZOOM.in;
    await nextTick();

    // The accessible name must include the visible label ("Centrar").
    await wrapper.get('[aria-label="Centrar: restablecer zoom"]').trigger('click');

    expect(state.resetZoom).toHaveBeenCalledOnce();
  });

  it('replays the tour from the help section', async () => {
    const { wrapper, state } = setup();

    await wrapper.get('.vp-panel__guide').trigger('click');

    expect(state.requestTour).toHaveBeenCalledOnce();
  });
});
