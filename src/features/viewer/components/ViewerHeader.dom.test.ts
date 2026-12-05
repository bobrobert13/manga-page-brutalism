import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { READING_MODE } from '@/config/index.config';
import { createViewerStateMock } from '../../../../tests/fixtures/viewerState';
import { viewerProvide } from '../../../../tests/harness/viewerProvide';
import ViewerHeader from './ViewerHeader.vue';

describe('ViewerHeader', () => {
  const wrappers = new Set<VueWrapper>();

  function setup(onClose?: () => void) {
    const state = createViewerStateMock();
    const wrapper = mount(ViewerHeader, {
      attachTo: document.body,
      props: {
        mangaTitle: 'BERSERK',
        chapterTitle: 'El fin de un viaje',
        chapterNumber: 374,
        ...(onClose ? { onClose } : {}),
      },
      global: { provide: viewerProvide(state) },
    });
    wrappers.add(wrapper);
    return { state, wrapper };
  }

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
  });

  it('renders the mode tabs and current mode semantics', () => {
    const { wrapper } = setup();

    expect(wrapper.text()).toContain('BERSERK');
    expect(wrapper.get('[role="tab"][aria-selected="true"]').text()).toBe('Página');
  });

  it('leaves chapter navigation to the dock, not the header', () => {
    const { wrapper } = setup();

    expect(wrapper.find('[data-tour="chapter"]').exists()).toBe(false);
    expect(wrapper.find('[title="Capítulo anterior"]').exists()).toBe(false);
    expect(wrapper.find('[title="Capítulo siguiente"]').exists()).toBe(false);
  });

  it('changes mode and reports feedback from a tab click', async () => {
    const { state, wrapper } = setup();
    const cascade = wrapper.findAll('[role="tab"]')[0];
    if (!cascade) throw new Error('Missing cascade tab.');

    await cascade.trigger('click');

    expect(state.setMode).toHaveBeenCalledWith(READING_MODE.cascade);
    expect(state.showFeedback).toHaveBeenCalledWith('Modo cascade');
    expect(cascade.attributes('aria-selected')).toBe('true');
  });

  it('wraps keyboard navigation between mode tabs', async () => {
    const { state, wrapper } = setup();
    const tabs = wrapper.findAll('[role="tab"]');

    await tabs[2]?.trigger('keydown', { key: 'ArrowRight' });

    expect(state.setMode).toHaveBeenCalledWith(READING_MODE.cascade);
    expect(document.activeElement?.id).toBe('vp-tab-cascade');
  });

  it('emits close from the close control', async () => {
    const onClose = vi.fn();
    const { wrapper } = setup(onClose);

    await wrapper.get('[aria-label="Cerrar visor y volver atrás"]').trigger('click');

    expect(onClose).toHaveBeenCalledOnce();
  });
});
