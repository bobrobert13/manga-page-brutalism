import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Fragment } from '@/types/fragments';

const hoisted = vi.hoisted(() => ({
  updateFragment: vi.fn(),
  deleteFragment: vi.fn(),
}));

vi.mock('@/composables/services/fragments/useFragmentsService', () => ({
  useFragmentsService: () => ({
    updateFragment: hoisted.updateFragment,
    deleteFragment: hoisted.deleteFragment,
  }),
}));

import FragmentsManager from './FragmentsManager.vue';

function makeFragment(overrides: Partial<Fragment> = {}): Fragment {
  return {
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
    crops: [{ page: 2, x: 0.1, y: 0.15, width: 0.8, height: 0.5 }],
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

function buttonByText(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((button) => button.text() === text)!;
}

beforeEach(() => {
  hoisted.updateFragment.mockReset();
  hoisted.deleteFragment.mockReset();
  hoisted.updateFragment.mockImplementation(async (id: string, patch: Record<string, unknown>) => ({
    ok: true,
    data: { ...makeFragment({ id }), ...patch },
  }));
  hoisted.deleteFragment.mockResolvedValue({ ok: true, data: { id: 'f1' } });
});

describe('FragmentsManager', () => {
  it('shows an empty state with a catalog link when there are no fragments', () => {
    const wrapper = mount(FragmentsManager, { props: { fragments: [] } });
    expect(wrapper.text()).toContain('Todavía no guardaste fragmentos');
    expect(wrapper.get('a.cta-primary').attributes('href')).toBe('/catalogo');
  });

  it('edits and clears the thought, toggles visibility and links public fragments', async () => {
    const wrapper = mount(FragmentsManager, { props: { fragments: [makeFragment()] } });
    expect(wrapper.get('.fragments-manager__badge').text()).toBe('Público');
    expect(wrapper.get('a[href="/fragmento/f1"]').attributes('href')).toBe('/fragmento/f1');
    expect(wrapper.text()).toContain('“Una página brutal.”');

    await buttonByText(wrapper, 'Editar pensamiento').trigger('click');
    const textarea = wrapper.get('textarea');
    expect(textarea.attributes('maxlength')).toBe('280');
    await textarea.setValue('  Nuevo pensamiento  ');
    expect(wrapper.text()).toContain('21/280');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(hoisted.updateFragment).toHaveBeenCalledWith('f1', { thought: 'Nuevo pensamiento' });
    expect(wrapper.text()).toContain('“Nuevo pensamiento”');
    expect(wrapper.get('[role="status"]').text()).toBe('Pensamiento actualizado.');

    await buttonByText(wrapper, 'Editar pensamiento').trigger('click');
    await wrapper.get('textarea').setValue('   ');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(hoisted.updateFragment).toHaveBeenLastCalledWith('f1', { thought: null });
    expect(wrapper.text()).toContain('Sin pensamiento.');

    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Editar pensamiento')!
      .trigger('click');
    await buttonByText(wrapper, 'Cancelar').trigger('click');
    expect(wrapper.find('textarea').exists()).toBe(false);

    await buttonByText(wrapper, 'Hacer privado').trigger('click');
    await flushPromises();
    expect(hoisted.updateFragment).toHaveBeenLastCalledWith('f1', { visibility: 'private' });
    expect(wrapper.get('.fragments-manager__badge').text()).toBe('Privado');
    expect(wrapper.find('a[href="/fragmento/f1"]').exists()).toBe(false);
  });

  it('reports update failures without changing the list', async () => {
    hoisted.updateFragment.mockResolvedValueOnce({
      ok: false,
      error: { code: 'not_found', message: 'No encontramos ese fragmento.', status: 404 },
    });
    const wrapper = mount(FragmentsManager, { props: { fragments: [makeFragment()] } });

    await buttonByText(wrapper, 'Hacer privado').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('No encontramos ese fragmento.');
    expect(wrapper.get('.fragments-manager__badge').text()).toBe('Público');

    await buttonByText(wrapper, 'Editar pensamiento').trigger('click');
    await wrapper.get('textarea').setValue('x'.repeat(281));
    await wrapper.get('form').trigger('submit');
    expect(wrapper.get('[role="alert"]').text()).toContain('280');
  });

  it('confirms deletion inline and removes the fragment', async () => {
    const wrapper = mount(FragmentsManager, {
      props: { fragments: [makeFragment(), makeFragment({ id: 'f2', visibility: 'private' })] },
    });

    await buttonByText(wrapper, 'Borrar').trigger('click');
    expect(wrapper.text()).toContain('¿Borrar este fragmento?');
    await buttonByText(wrapper, 'Cancelar').trigger('click');
    expect(wrapper.text()).not.toContain('¿Borrar este fragmento?');

    await buttonByText(wrapper, 'Borrar').trigger('click');
    await buttonByText(wrapper, 'Sí, borrar').trigger('click');
    await flushPromises();

    expect(hoisted.deleteFragment).toHaveBeenCalledWith('f1');
    expect(wrapper.findAll('.fragments-manager__item')).toHaveLength(1);
    expect(wrapper.get('[role="status"]').text()).toBe('Fragmento borrado.');
  });

  it('keeps the fragment and reports delete failures', async () => {
    hoisted.deleteFragment.mockResolvedValueOnce({
      ok: false,
      error: { code: 'not_found', message: 'Ese fragmento ya no existe.', status: 404 },
    });
    const wrapper = mount(FragmentsManager, { props: { fragments: [makeFragment()] } });

    await buttonByText(wrapper, 'Borrar').trigger('click');
    await buttonByText(wrapper, 'Sí, borrar').trigger('click');
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe('Ese fragmento ya no existe.');
    expect(wrapper.findAll('.fragments-manager__item')).toHaveLength(1);
  });
});
