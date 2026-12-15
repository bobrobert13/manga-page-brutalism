import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import type { Fragment } from '@/types/fragments';

const spies = vi.hoisted(() => ({
  shareCard: vi.fn(),
  downloadCard: vi.fn(),
  copyLink: vi.fn(),
}));

vi.mock('../composables/useFragmentShare', () => ({
  useFragmentShare: () => ({
    isSharing: { value: false },
    isDownloading: { value: false },
    feedback: { value: 'Enlace copiado.' },
    feedbackTone: { value: 'info' },
    shareCard: spies.shareCard,
    downloadCard: spies.downloadCard,
    copyLink: spies.copyLink,
  }),
}));

import FragmentShareActions from './FragmentShareActions.vue';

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
  crops: [{ page: 2, x: 0.1, y: 0.15, width: 0.8, height: 0.5 }],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('FragmentShareActions', () => {
  it('exposes share, download and copy actions with live feedback', async () => {
    const wrapper = mount(FragmentShareActions, { props: { fragment: FRAGMENT } });

    const buttons = wrapper.findAll('button');
    expect(buttons.map((button) => button.text())).toEqual([
      'Compartir tarjeta',
      'Descargar PNG',
      'Copiar enlace',
    ]);

    await buttons[0].trigger('click');
    await buttons[1].trigger('click');
    await buttons[2].trigger('click');

    expect(spies.shareCard).toHaveBeenCalledTimes(1);
    expect(spies.downloadCard).toHaveBeenCalledTimes(1);
    expect(spies.copyLink).toHaveBeenCalledTimes(1);
    expect(wrapper.get('[role="status"]').text()).toBe('Enlace copiado.');
  });
});
