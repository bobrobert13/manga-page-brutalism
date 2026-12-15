import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Fragment } from '@/types/fragments';
import type { ViewerPage } from '@/types/viewer';

const hoisted = vi.hoisted(() => ({
  createFragment: vi.fn(),
}));

vi.mock('@/composables/services/fragments/useFragmentsService', () => ({
  useFragmentsService: () => ({ createFragment: hoisted.createFragment }),
}));

import FragmentStudio from './FragmentStudio.vue';

const PAGES: ViewerPage[] = [1, 2, 3].map((number) => ({
  number,
  svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" data-page="${number}"><rect width="300" height="400" data-page="${number}" /></svg>`,
}));

const CREATED: Fragment = {
  id: 'f1',
  author: { id: 'u1', handle: 'guts', name: 'Guts', avatarUrl: null },
  source: {
    mangaSlug: 'berserk',
    mangaTitle: 'Berserk',
    chapterNumber: 374,
    chapterTitle: 'El fin de un viaje',
    coverColor: '1a0a0a',
    coverPattern: 'cross',
    acronym: 'BK',
    pageCount: 18,
  },
  layout: 'vertical',
  thought: 'Una página brutal.',
  visibility: 'public',
  crops: [{ page: 2, x: 0, y: 0, width: 1, height: 1 }],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function mountStudio() {
  return mount(FragmentStudio, {
    props: {
      pages: PAGES,
      initialPageIndex: 1,
      mangaSlug: 'berserk',
      mangaTitle: 'Berserk',
      chapterNumber: 374,
      chapterTitle: 'El fin de un viaje',
    },
    global: {
      stubs: {
        teleport: true,
        FragmentShareActions: { template: '<div data-share-stub />' },
      },
    },
  });
}

beforeEach(() => {
  hoisted.createFragment.mockReset();
  hoisted.createFragment.mockResolvedValue({ ok: true, data: CREATED });
});

describe('FragmentStudio', () => {
  it('shows chapter context, navigates pages and adds/removes recording crops', async () => {
    const wrapper = mountStudio();
    expect(wrapper.get('#fragment-studio-title').text()).toBe('Armá tu fragmento');
    expect(wrapper.text()).toContain('Página 2 / 3');
    const captureButtons = wrapper.find('.fragment-studio__capture-actions').findAll('button');
    expect(captureButtons[1].attributes('disabled')).toBeDefined();

    await captureButtons[0].trigger('click');
    const enabledButton = wrapper
      .findAll('.fragment-studio__capture-actions button')
      .find((button) => button.text() === 'Agregar recorte')!;
    expect(enabledButton.attributes('disabled')).toBeUndefined();
    await enabledButton.trigger('click');

    expect(wrapper.text()).toContain('Collage (1/4)');
    expect(wrapper.get('.fragment-studio__thumb svg').attributes('data-page')).toBe('2');
    expect(wrapper.find('.fragment-studio__empty').exists()).toBe(false);

    await wrapper.get('button[aria-label="Quitar recorte de la página 2"]').trigger('click');
    expect(wrapper.find('.fragment-studio__empty').exists()).toBe(true);

    const next = wrapper
      .findAll('.fragment-studio__nav')
      .find((button) => button.text().includes('Siguiente'))!;
    await next.trigger('click');
    expect(wrapper.text()).toContain('Página 3 / 3');
    const nextAfter = wrapper
      .findAll('.fragment-studio__nav')
      .find((button) => button.text().includes('Siguiente'))!;
    expect(nextAfter.attributes('disabled')).toBeDefined();
  });

  it('draws normalized crop selection with pointer events', async () => {
    const wrapper = mountStudio();
    const stage = wrapper.get('.fragment-studio__stage');
    stage.element.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 100,
        height: 200,
        right: 100,
        bottom: 200,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    await stage.trigger('pointerdown', { clientX: 20, clientY: 40, pointerId: 1 });
    await stage.trigger('pointermove', { clientX: 70, clientY: 140, pointerId: 1 });
    expect(wrapper.get('.fragment-studio__selection').attributes('style')).toContain('width: 50%');
    await stage.trigger('pointerup', { clientX: 70, clientY: 140, pointerId: 1 });
    await stage.trigger('pointermove', { clientX: 90, clientY: 190, pointerId: 1 });

    await wrapper
      .findAll('.fragment-studio__capture-actions button')
      .find((button) => button.text() === 'Agregar recorte')!
      .trigger('click');
    expect(wrapper.text()).toContain('Collage (1/4)');
  });

  it('updates layout and thought, and saves the fragment with success actions', async () => {
    const wrapper = mountStudio();
    const horizontal = wrapper.get('input[value="horizontal"]');
    await horizontal.setValue();

    const textarea = wrapper.get('textarea');
    await textarea.setValue('  Una página brutal.  ');
    expect(wrapper.text()).toContain('22/280');

    await wrapper
      .findAll('.fragment-studio__capture-actions button')
      .find((button) => button.text() === 'Página completa')!
      .trigger('click');
    await wrapper
      .findAll('.fragment-studio__capture-actions button')
      .find((button) => button.text() === 'Agregar recorte')!
      .trigger('click');
    await wrapper
      .find('.fragment-studio__footer')
      .findAll('button')
      .find((button) => button.text().includes('Guardar'))!
      .trigger('click');
    await flushPromises();

    expect(hoisted.createFragment).toHaveBeenCalledWith({
      mangaSlug: 'berserk',
      chapterNumber: 374,
      layout: 'horizontal',
      thought: 'Una página brutal.',
      crops: [{ page: 2, x: 0, y: 0, width: 1, height: 1 }],
    });
    expect(wrapper.get('#fragment-studio-title').text()).toBe('Tu fragmento está listo');
    expect(wrapper.find('[data-share-stub]').exists()).toBe(true);
    expect(wrapper.find('a[href="/fragmento/f1"]').exists()).toBe(true);
    expect(wrapper.find('a[href="/perfil/guts"]').exists()).toBe(true);
  });

  it('surfaces save errors and closes with Escape or the close button', async () => {
    hoisted.createFragment.mockResolvedValueOnce({
      ok: false,
      error: { code: 'username_required', message: 'Configurá tu usuario.', status: 400 },
    });
    const wrapper = mountStudio();
    await wrapper
      .findAll('.fragment-studio__capture-actions button')
      .find((button) => button.text() === 'Página completa')!
      .trigger('click');
    await wrapper
      .findAll('.fragment-studio__capture-actions button')
      .find((button) => button.text() === 'Agregar recorte')!
      .trigger('click');
    await wrapper
      .find('.fragment-studio__footer')
      .findAll('button')
      .find((button) => button.text().includes('Guardar'))!
      .trigger('click');
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe('Configurá tu usuario.');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('close')).toHaveLength(1);

    await wrapper.get('button[aria-label="Cerrar fragmento"]').trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(2);
    wrapper.unmount();
  });
});
