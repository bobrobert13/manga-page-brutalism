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
        mangaSlug: 'berserk',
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

  it('exposes the title and chapter as the page heading', () => {
    const { wrapper } = setup();
    const heading = wrapper.get('h1');

    expect(heading.text()).toContain('BERSERK');
    expect(heading.text()).toContain('374');
  });

  it('leaves chapter navigation to the dock, not the header', () => {
    const { wrapper } = setup();

    expect(wrapper.find('[data-tour="chapter"]').exists()).toBe(false);
    expect(wrapper.find('[title="Capítulo anterior"]').exists()).toBe(false);
    expect(wrapper.find('[title="Capítulo siguiente"]').exists()).toBe(false);
  });

  it('links back to the library and to the manga detail', () => {
    const { wrapper } = setup();

    expect(wrapper.get('[aria-label="Ruta del capítulo"]').text()).toContain('Biblioteca');
    expect(wrapper.get('a[href="/catalogo"]').text()).toBe('Biblioteca');
    expect(wrapper.get('a[href="/titulo/berserk"]').text()).toBe('BERSERK');
  });

  it('marks the current chapter as the end of the trail', () => {
    const { wrapper } = setup();

    const current = wrapper.get('[aria-current="page"]');
    expect(current.text()).toContain('374');
    expect(current.attributes('href')).toBeUndefined();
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
