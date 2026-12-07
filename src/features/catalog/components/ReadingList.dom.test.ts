import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { MANGAS } from '@/data/catalog/mangas.fixture';
import { readingList } from '@/features/catalog/composables/useReadingList';
import ReadingList from './ReadingList.vue';

describe('ReadingList', () => {
  const wrappers = new Set<VueWrapper>();

  function setup(scope = 'user-1') {
    const wrapper = mount(ReadingList, {
      props: { scope, mangas: MANGAS },
    });
    wrappers.add(wrapper);
    return wrapper;
  }

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
  });

  it('shows an empty state linked to the catalog when nothing is saved', () => {
    const wrapper = setup();

    expect(wrapper.text()).toContain('Sin títulos guardados');
    expect(wrapper.find('a[href="/catalogo"]').exists()).toBe(true);
  });

  it('renders only the saved titles in saved order', () => {
    readingList.toggle('user-1', 'watchmen');
    readingList.toggle('user-1', 'berserk');

    const wrapper = setup();
    const links = wrapper.findAll('a[href^="/titulo/"]').map((link) => link.attributes('href'));

    expect(links).toEqual(['/titulo/berserk', '/titulo/watchmen']);
  });

  it('ignores saved slugs that are not in the catalog', () => {
    readingList.toggle('user-1', 'does-not-exist');

    const wrapper = setup();

    expect(wrapper.text()).toContain('Sin títulos guardados');
  });
});
