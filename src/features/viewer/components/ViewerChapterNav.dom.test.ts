import { afterEach, describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { createViewerStateMock } from '../../../../tests/fixtures/viewerState';
import { viewerProvide } from '../../../../tests/harness/viewerProvide';
import ViewerChapterNav from './ViewerChapterNav.vue';

describe('ViewerChapterNav', () => {
  const wrappers = new Set<VueWrapper>();

  function setup(
    props: {
      prevChapterHref?: string | null;
      nextChapterHref?: string | null;
      prevChapterLabel?: string | null;
      nextChapterLabel?: string | null;
    } = {},
    compact = false
  ) {
    const state = createViewerStateMock();
    const wrapper = mount(ViewerChapterNav, {
      props: {
        prevChapterHref: '/titulo/berserk/373',
        nextChapterHref: '/titulo/berserk/375',
        prevChapterLabel: 'Cap. 373',
        nextChapterLabel: 'Cap. 375',
        compact,
        ...props,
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

  it('exposes the tour anchor on the chapter region', () => {
    const { wrapper } = setup();

    expect(wrapper.find('[data-tour="chapter"]').exists()).toBe(true);
  });

  it('renders labelled links instead of bare chevrons', () => {
    const { wrapper } = setup();

    const prev = wrapper.get('[aria-label="Capítulo anterior: Cap. 373"]');
    const next = wrapper.get('[aria-label="Capítulo siguiente: Cap. 375"]');

    expect(prev.attributes('href')).toBe('/titulo/berserk/373');
    expect(prev.text()).toContain('Cap. 373');
    expect(next.attributes('href')).toBe('/titulo/berserk/375');
    expect(next.text()).toContain('Cap. 375');
  });

  it('keeps a stable shape when an end of the chapter list is reached', () => {
    const { wrapper } = setup({ prevChapterHref: null, prevChapterLabel: null });

    expect(wrapper.find('[aria-label^="Capítulo anterior"]').exists()).toBe(false);
    const empty = wrapper.get('.vp-chapters__link--empty');
    expect(empty.text()).toContain('Sin anterior');
    expect(wrapper.findAll('.vp-chapters__link')).toHaveLength(2);
  });

  it('gives up height in the modes where pages, not chapters, are the target', () => {
    const full = setup();
    const compact = setup({}, true);

    expect(full.wrapper.get('.vp-chapters').classes()).not.toContain('vp-chapters--compact');
    expect(compact.wrapper.get('.vp-chapters').classes()).toContain('vp-chapters--compact');
  });
});
