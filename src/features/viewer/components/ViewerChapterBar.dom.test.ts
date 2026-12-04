import { afterEach, describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { createViewerStateMock } from '../../../../tests/fixtures/viewerState';
import { viewerProvide } from '../../../../tests/harness/viewerProvide';
import ViewerChapterBar from './ViewerChapterBar.vue';

describe('ViewerChapterBar', () => {
  const wrappers = new Set<VueWrapper>();

  function setup(props: Record<string, unknown> = {}, chromeVisible = true) {
    const state = createViewerStateMock();
    const wrapper = mount(ViewerChapterBar, {
      props,
      global: { provide: viewerProvide(state, ref(chromeVisible)) },
    });
    wrappers.add(wrapper);
    return { state, wrapper };
  }

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
  });

  it('shows the current page counter', () => {
    const { state, wrapper } = setup();
    state.currentIndex.value = 1;

    expect(wrapper.get('.vp-chapterbar__counter').text()).toBe(`2/${state.totalPages.value}`);
    expect(wrapper.get('.vp-chapterbar__counter').attributes('aria-live')).toBe('polite');
  });

  it('links to the previous and next chapter when available', () => {
    const { wrapper } = setup({
      prevChapterHref: '/titulo/berserk/1',
      prevChapterLabel: 'Capítulo 1',
      nextChapterHref: '/titulo/berserk/3',
      nextChapterLabel: 'Capítulo 3',
    });

    const prev = wrapper.get('a[href="/titulo/berserk/1"]');
    const next = wrapper.get('a[href="/titulo/berserk/3"]');
    expect(prev.text()).toBe('‹ Anterior');
    expect(prev.attributes('aria-label')).toBe('Capítulo anterior: Capítulo 1');
    expect(prev.attributes('title')).toBe('Capítulo anterior');
    expect(next.text()).toBe('Siguiente ›');
    expect(next.attributes('aria-label')).toBe('Capítulo siguiente: Capítulo 3');
    expect(next.attributes('title')).toBe('Capítulo siguiente');
  });

  it('omits the previous chapter link when there is none', () => {
    const { wrapper } = setup({
      prevChapterHref: null,
      nextChapterHref: '/titulo/berserk/2',
      nextChapterLabel: 'Capítulo 2',
    });

    expect(wrapper.find('a[href="/titulo/berserk/2"]').exists()).toBe(true);
    expect(wrapper.findAll('a')).toHaveLength(1);
  });

  it('updates the counter when the reader changes page', async () => {
    const { state, wrapper } = setup();
    state.currentIndex.value = 0;
    await nextTick();

    expect(wrapper.get('.vp-chapterbar__counter').text()).toBe(`1/${state.totalPages.value}`);

    state.currentIndex.value = 3;
    await nextTick();

    expect(wrapper.get('.vp-chapterbar__counter').text()).toBe(`4/${state.totalPages.value}`);
  });

  it('renders only the counter when there are no chapter links', () => {
    const { wrapper } = setup({ prevChapterHref: null, nextChapterHref: null });

    expect(wrapper.findAll('a')).toHaveLength(0);
    expect(wrapper.find('.vp-chapterbar__counter').exists()).toBe(true);
    expect(wrapper.get('.vp-chapterbar').attributes('aria-label')).toBe(
      'Navegación entre capítulos'
    );
  });

  it('falls back to an empty label in the chapter link aria-label', () => {
    const { wrapper } = setup({ prevChapterHref: '/titulo/berserk/1' });

    const prev = wrapper.get('a[href="/titulo/berserk/1"]');
    expect(prev.attributes('aria-label')).toBe('Capítulo anterior: ');
    expect(prev.attributes('title')).toBe('Capítulo anterior');
  });

  it('omits the next chapter link when there is none', () => {
    const { wrapper } = setup({
      prevChapterHref: '/titulo/berserk/1',
      prevChapterLabel: 'Capítulo 1',
      nextChapterHref: null,
    });

    expect(wrapper.findAll('a')).toHaveLength(1);
    expect(wrapper.find('a[href="/titulo/berserk/1"]').exists()).toBe(true);
  });

  it('navigates by native href without touching page navigation state', async () => {
    const { state, wrapper } = setup({ nextChapterHref: '/titulo/berserk/2' });

    await wrapper.get('a[href="/titulo/berserk/2"]').trigger('click');

    expect(state.goNext).not.toHaveBeenCalled();
    expect(wrapper.get('a[href="/titulo/berserk/2"]').element.tagName).toBe('A');
  });

  it('reflects hidden chrome through component state', () => {
    const { wrapper } = setup({}, false);

    expect(wrapper.get('.vp-chapterbar').classes()).toContain('vp-chrome--hidden');
  });

  it('keeps the bar visible by default', () => {
    const { wrapper } = setup();

    expect(wrapper.get('.vp-chapterbar').classes()).not.toContain('vp-chrome--hidden');
  });
  it('shows a single page counter for a one-page chapter', async () => {
    const { state, wrapper } = setup({ prevChapterHref: null, nextChapterHref: null });
    state.pages.value = state.pages.value.slice(0, 1);
    state.currentIndex.value = 0;
    await nextTick();

    expect(wrapper.get('.vp-chapterbar__counter').text()).toBe('1/1');
  });
});
