import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { Fragment } from '@/types/fragments';
import FragmentTiles from './FragmentTiles.vue';

const FRAGMENT: Fragment = {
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
  thought: null,
  visibility: 'public',
  crops: [
    { page: 1, x: 0, y: 0, width: 1, height: 0.5 },
    { page: 2, x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('FragmentTiles', () => {
  it('renders one labelled tile per crop with the fragment layout and compact mode', () => {
    const wrapper = mount(FragmentTiles, { props: { fragment: FRAGMENT, compact: true } });
    const tiles = wrapper.findAll('figure');

    expect(tiles).toHaveLength(2);
    expect(tiles[0].attributes('aria-label')).toBe('Recorte de la página 1 de Berserk');
    expect(tiles[0].find('svg').exists()).toBe(true);
    expect(wrapper.classes()).toContain('fragment-tiles--vertical');
    expect(wrapper.classes()).toContain('fragment-tiles--compact');

    const horizontal = mount(FragmentTiles, {
      props: { fragment: { ...FRAGMENT, layout: 'horizontal' } },
    });
    expect(horizontal.classes()).toContain('fragment-tiles--horizontal');
    expect(horizontal.classes()).not.toContain('fragment-tiles--compact');
  });
});
