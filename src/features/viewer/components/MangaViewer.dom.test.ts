import { shallowMount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import MangaViewer from '@/features/viewer/components/MangaViewer.vue';
import ViewerChapterNav from '@/features/viewer/components/ViewerChapterNav.vue';
import ViewerControls from '@/features/viewer/components/ViewerControls.vue';
import ViewerFeedback from '@/features/viewer/components/ViewerFeedback.vue';
import ViewerIndicator from '@/features/viewer/components/ViewerIndicator.vue';
import ViewerStage from '@/features/viewer/components/ViewerStage.vue';
import FragmentDock from '@/features/fragments/components/FragmentDock.vue';

// The real adapter touches the DOM through Driver.js; the island only needs it
// to exist so the tour composable can be wired.
vi.mock('@/features/viewer/tour/tour.driver', () => ({
  createDriverTourEngine: () => ({
    start: vi.fn(),
    moveTo: vi.fn(),
    replaceSteps: vi.fn(),
    finish: vi.fn(),
    destroy: vi.fn(),
    isActive: () => false,
  }),
  toDriveSteps: () => [],
  toExitReason: () => 'skipped',
}));

// The chat composable opens a channel on mount; the viewer test only cares that
// the control is placed in the dock, so the island is replaced by a marker.
vi.mock('@/features/chat/components/ChatDock.vue', () => ({
  default: {
    name: 'ChatDock',
    props: ['mangaSlug', 'mangaTitle'],
    template: '<div data-chat-stub :data-slug="mangaSlug" :data-title="mangaTitle" />',
  },
}));

const PROPS = {
  mangaTitle: 'Berserk',
  mangaSlug: 'berserk',
  chapterTitle: 'El espadachín negro',
  chapterNumber: 1,
  totalPages: 3,
  coverColor: '#ff3355',
  coverPattern: 'dots',
  acronym: 'BK',
  storageKey: 'berserk-1',
  prevChapterHref: null,
  nextChapterHref: '/titulo/berserk/2',
  prevChapterLabel: null,
  nextChapterLabel: 'Capítulo 2',
} as const;

function mountViewer() {
  return shallowMount(MangaViewer, { props: PROPS });
}

describe('MangaViewer', () => {
  it('wires chapter metadata and all reader regions', () => {
    const wrapper = mountViewer();
    const header = wrapper.getComponent({ name: 'ViewerHeader' });

    expect(header.props()).toMatchObject({
      mangaTitle: PROPS.mangaTitle,
      chapterTitle: PROPS.chapterTitle,
      chapterNumber: PROPS.chapterNumber,
    });
    expect(wrapper.findComponent(ViewerStage).exists()).toBe(true);
    expect(wrapper.findComponent(ViewerIndicator).exists()).toBe(true);
    expect(wrapper.findComponent(ViewerControls).exists()).toBe(true);
    expect(wrapper.findComponent(ViewerFeedback).exists()).toBe(true);
  });

  it('exposes the reader as the main landmark for the skip link', () => {
    const wrapper = mountViewer();
    const main = wrapper.get('main');

    expect(main.attributes('id')).toBe('main');
    expect(main.attributes('tabindex')).toBe('-1');
  });

  it('keeps the artwork clear by moving chapters and settings into the dock', () => {
    const wrapper = mountViewer();

    expect(wrapper.find('.vp-dock').exists()).toBe(true);
    expect(wrapper.findComponent(ViewerChapterNav).exists()).toBe(true);
    // The floating chrome that used to cover the stage is gone.
    expect(wrapper.find('.vp-fab').exists()).toBe(false);
    expect(wrapper.find('.vp-stage__counter').exists()).toBe(false);
  });

  it('mounts the chat as a fourth control of the dock bar for signed-in readers', () => {
    const wrapper = shallowMount(MangaViewer, { props: { ...PROPS, userId: 'user_1' } });

    const chat = wrapper.get('.vp-dock__bar').get('[data-chat-stub]');
    expect(chat.attributes('data-slug')).toBe(PROPS.mangaSlug);
    expect(chat.attributes('data-title')).toBe(PROPS.mangaTitle);
  });

  it('mounts the fragment dock in the dock bar with chapter context', () => {
    const wrapper = shallowMount(MangaViewer, {
      props: { ...PROPS, userId: 'user_1', userUsername: 'guts' },
    });
    expect(wrapper.get('.vp-dock__bar').findComponent(FragmentDock).exists()).toBe(true);
    const dock = wrapper.getComponent(FragmentDock) as unknown as VueWrapper;
    expect(dock.props()).toMatchObject({
      mangaSlug: PROPS.mangaSlug,
      mangaTitle: PROPS.mangaTitle,
      chapterNumber: PROPS.chapterNumber,
      chapterTitle: PROPS.chapterTitle,
      userId: 'user_1',
      username: 'guts',
    });
  });

  it('keeps the chat unmounted for anonymous readers', () => {
    const wrapper = mountViewer();

    expect(wrapper.find('[data-chat-stub]').exists()).toBe(false);
  });

  it('keeps the chapter row reachable in the dock on every mount', () => {
    const wrapper = mountViewer();

    // Cascade is the default mode; the compact trade-off is covered by the
    // chapter-nav component's own test, where the prop is directly observable.
    expect(wrapper.findComponent(ViewerChapterNav).exists()).toBe(true);
  });

  it('no longer mounts a blocking onboarding modal', () => {
    const wrapper = mountViewer();

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
    expect(document.body.querySelector('[aria-modal="true"]')).toBeNull();
  });

  it('returns through browser history when an entry is available', async () => {
    vi.spyOn(history, 'length', 'get').mockReturnValue(2);
    const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
    const wrapper = mountViewer();

    wrapper.getComponent({ name: 'ViewerHeader' }).vm.$emit('close');
    await wrapper.vm.$nextTick();

    expect(back).toHaveBeenCalledOnce();
    expect(wrapper.emitted('close')).toBeUndefined();
  });
});
