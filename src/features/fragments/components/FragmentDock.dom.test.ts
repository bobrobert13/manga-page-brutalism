import { shallowMount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createViewerStateMock } from '../../../../tests/fixtures/viewerState';
import { viewerProvide } from '../../../../tests/harness/viewerProvide';
import FragmentDock from './FragmentDock.vue';
import FragmentStudio from './FragmentStudio.vue';

const PROPS = {
  mangaSlug: 'berserk',
  mangaTitle: 'Berserk',
  chapterNumber: 374,
  chapterTitle: 'El fin de un viaje',
};

function mountDock(userId: string | null = null, username: string | null = null) {
  const state = createViewerStateMock();
  return {
    state,
    wrapper: shallowMount(FragmentDock, {
      props: { ...PROPS, userId, username },
      global: { provide: viewerProvide(state) },
    }),
  };
}

describe('FragmentDock', () => {
  it('sends anonymous readers to login and back to the chapter', () => {
    const { wrapper } = mountDock(null);
    const link = wrapper.get('a.vp-fragment__btn');

    expect(link.attributes('href')).toBe(
      `/login?redirect_url=${encodeURIComponent('/titulo/berserk/374')}`
    );
    expect(link.attributes('aria-label')).toContain('iniciar sesión');
    expect(wrapper.find('button.vp-fragment__btn').exists()).toBe(false);
    expect(wrapper.findComponent(FragmentStudio).exists()).toBe(false);
  });

  it('opens the studio on the current page for signed-in readers', async () => {
    const { wrapper, state } = mountDock('user_1', 'guts');
    state.currentIndex.value = 2;
    const button = wrapper.get('button.vp-fragment__btn');
    expect(button.attributes('aria-expanded')).toBe('false');

    await button.trigger('click');

    const studio = wrapper.findComponent(FragmentStudio) as unknown as VueWrapper;
    expect(studio.exists()).toBe(true);
    expect(studio.props()).toMatchObject({
      initialPageIndex: 2,
      mangaSlug: 'berserk',
      mangaTitle: 'Berserk',
      chapterNumber: 374,
      chapterTitle: 'El fin de un viaje',
      initialUsername: 'guts',
    });
    expect(button.attributes('aria-expanded')).toBe('true');

    studio.vm.$emit('close');
    await wrapper.vm.$nextTick();
    expect(wrapper.findComponent(FragmentStudio).exists()).toBe(false);
  });
});
