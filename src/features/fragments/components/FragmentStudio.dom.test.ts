import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountProfile } from '@/composables/services/account/account.types';
import type { Fragment } from '@/types/fragments';
import type { ViewerPage } from '@/types/viewer';

const hoisted = vi.hoisted(() => ({
  createFragment: vi.fn(),
  setUsername: vi.fn(),
}));

vi.mock('@/composables/services/fragments/useFragmentsService', () => ({
  useFragmentsService: () => ({ createFragment: hoisted.createFragment }),
}));
vi.mock('@/composables/services/account/useAccountHttpService', () => ({
  useAccountHttpService: () => ({ setUsername: hoisted.setUsername }),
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

const PROFILE: AccountProfile = {
  id: 'u1',
  username: 'guts',
  firstName: 'Guts',
  lastName: null,
  primaryEmail: null,
  imageUrl: '',
  createdAt: 0,
};

function mountStudio(overrides: { initialUsername?: string | null } = {}) {
  return mount(FragmentStudio, {
    props: {
      pages: PAGES,
      initialPageIndex: 1,
      mangaSlug: 'berserk',
      mangaTitle: 'Berserk',
      chapterNumber: 374,
      chapterTitle: 'El fin de un viaje',
      initialUsername: 'guts',
      ...overrides,
    },
    global: {
      stubs: {
        teleport: true,
        FragmentShareActions: { template: '<div data-share-stub />' },
      },
    },
  });
}

function buttonByText(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((button) => button.text() === text)!;
}

function captureButton(wrapper: VueWrapper, text: string) {
  return wrapper
    .findAll('.fragment-studio__capture-actions button')
    .find((button) => button.text() === text)!;
}

async function addFullPageCrop(wrapper: VueWrapper): Promise<void> {
  await captureButton(wrapper, 'Página completa').trigger('click');
  await captureButton(wrapper, 'Agregar recorte').trigger('click');
}

beforeEach(() => {
  hoisted.createFragment.mockReset();
  hoisted.createFragment.mockResolvedValue({ ok: true, data: CREATED });
  hoisted.setUsername.mockReset();
  hoisted.setUsername.mockResolvedValue({ ok: true, data: PROFILE });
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

    await captureButton(wrapper, 'Agregar recorte').trigger('click');
    expect(wrapper.text()).toContain('Collage (1/4)');
  });

  it('updates layout and thought, and saves the fragment with success actions', async () => {
    const wrapper = mountStudio();
    expect(wrapper.find('.fragment-studio__username').exists()).toBe(false);
    const horizontal = wrapper.get('input[value="horizontal"]');
    await horizontal.setValue();

    const textarea = wrapper.get('textarea');
    await textarea.setValue('  Una página brutal.  ');
    expect(wrapper.text()).toContain('22/280');

    await addFullPageCrop(wrapper);
    await buttonByText(wrapper, 'Guardar fragmento').trigger('click');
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
      error: { code: 'unavailable', message: 'No pudimos guardar el fragmento.', status: 503 },
    });
    const wrapper = mountStudio();
    await addFullPageCrop(wrapper);
    await buttonByText(wrapper, 'Guardar fragmento').trigger('click');
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe('No pudimos guardar el fragmento.');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('close')).toHaveLength(1);

    await wrapper.get('button[aria-label="Cerrar fragmento"]').trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(2);
    wrapper.unmount();
  });

  it('shows the username field when missing and saves the fragment after setting it', async () => {
    hoisted.setUsername.mockResolvedValueOnce({
      ok: true,
      data: { ...PROFILE, username: 'guts_01' },
    });
    const wrapper = mountStudio({ initialUsername: null });

    const input = wrapper.get('#fragment-studio-username');
    expect(input.attributes('autocomplete')).toBe('username');
    expect(input.attributes('aria-describedby')).toBe('fragment-studio-username-hint');
    expect(wrapper.text()).toContain('Minúsculas, números');

    await addFullPageCrop(wrapper);
    await buttonByText(wrapper, 'Guardar fragmento').trigger('click');
    await flushPromises();
    expect(hoisted.createFragment).not.toHaveBeenCalled();
    expect(wrapper.get('[role="alert"]').text()).toContain('Elegí un nombre de usuario');
    const invalidInput = wrapper.get('#fragment-studio-username');
    expect(invalidInput.attributes('aria-invalid')).toBe('true');

    await invalidInput.setValue('  Guts_01 ');
    await buttonByText(wrapper, 'Usar este usuario').trigger('click');
    await flushPromises();

    expect(hoisted.setUsername).toHaveBeenCalledWith('guts_01');
    expect(hoisted.createFragment).toHaveBeenCalledTimes(1);
    expect(wrapper.get('#fragment-studio-title').text()).toBe('Tu fragmento está listo');
    expect(wrapper.find('a[href="/perfil/guts"]').exists()).toBe(true);
  });

  it('validates username input inline, submits with Enter and surfaces server conflicts', async () => {
    const wrapper = mountStudio({ initialUsername: null });
    const input = wrapper.get('#fragment-studio-username');

    await input.setValue('con espacios');
    await buttonByText(wrapper, 'Usar este usuario').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('no es válido');
    expect(hoisted.setUsername).not.toHaveBeenCalled();

    hoisted.setUsername.mockResolvedValueOnce({
      ok: false,
      error: {
        code: 'username_taken',
        message: 'Ese nombre de usuario ya está en uso.',
        status: 409,
      },
    });
    await input.setValue('guts');
    await input.trigger('keydown.enter');
    await flushPromises();
    expect(hoisted.setUsername).toHaveBeenCalledWith('guts');
    expect(wrapper.get('[role="alert"]').text()).toBe('Ese nombre de usuario ya está en uso.');
    expect(wrapper.find('.fragment-studio__username').exists()).toBe(true);
    expect(hoisted.createFragment).not.toHaveBeenCalled();
  });

  it('reveals the username field on server username_required and retries saving after setting it', async () => {
    hoisted.createFragment.mockResolvedValueOnce({
      ok: false,
      error: { code: 'username_required', message: 'Configurá tu usuario.', status: 400 },
    });
    const wrapper = mountStudio();
    expect(wrapper.find('.fragment-studio__username').exists()).toBe(false);
    await addFullPageCrop(wrapper);

    await buttonByText(wrapper, 'Guardar fragmento').trigger('click');
    await flushPromises();

    expect(wrapper.find('.fragment-studio__username').exists()).toBe(true);
    expect(wrapper.get('[role="alert"]').text()).toContain('nombre de usuario');
    expect(wrapper.text()).toContain('Collage (1/4)');

    await wrapper.get('#fragment-studio-username').setValue('guts');
    await buttonByText(wrapper, 'Usar este usuario').trigger('click');
    await flushPromises();

    expect(hoisted.setUsername).toHaveBeenCalledWith('guts');
    expect(hoisted.createFragment).toHaveBeenCalledTimes(2);
    expect(wrapper.get('#fragment-studio-title').text()).toBe('Tu fragmento está listo');
  });
});
