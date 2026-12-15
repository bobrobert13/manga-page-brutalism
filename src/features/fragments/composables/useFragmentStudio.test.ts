import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import type { Fragment } from '@/types/fragments';
import type { ViewerPage } from '@/types/viewer';
import { useFragmentStudio } from './useFragmentStudio';

function pages(count = 3): ViewerPage[] {
  return Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    svgContent: `<svg data-page="${index + 1}" />`,
  }));
}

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
  crops: [{ page: 2, x: 0.1, y: 0.2, width: 0.5, height: 0.4 }],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function setup(overrides: Partial<Parameters<typeof useFragmentStudio>[0]> = {}) {
  const createFragment = vi.fn().mockResolvedValue({ ok: true, data: CREATED });
  const studio = useFragmentStudio({
    pages: ref(pages()),
    initialPageIndex: 1,
    context: { mangaSlug: 'berserk', chapterNumber: 374 },
    createFragment,
    ...overrides,
  });
  return { studio, createFragment };
}

describe('useFragmentStudio', () => {
  it('starts on the requested page, clamps bounds and navigates pages', () => {
    const { studio } = setup({ initialPageIndex: 99 });
    expect(studio.currentIndex.value).toBe(2);
    expect(studio.currentPageNumber.value).toBe(3);
    expect(studio.canNext.value).toBe(false);
    expect(studio.canPrev.value).toBe(true);

    studio.goNext();
    expect(studio.currentIndex.value).toBe(2);
    studio.goPrev();
    expect(studio.currentPageNumber.value).toBe(2);
    studio.goPrev();
    expect(studio.currentPageNumber.value).toBe(1);
    expect(studio.canPrev.value).toBe(false);
  });

  it('selects crops by drag or full page, adds up to four and clears selection on page change', () => {
    const { studio } = setup();
    expect(studio.canAddCrop.value).toBe(false);

    studio.selectFullPage();
    expect(studio.canAddCrop.value).toBe(true);
    studio.addCrop();
    expect(studio.crops.value).toEqual([{ page: 2, x: 0, y: 0, width: 1, height: 1 }]);
    expect(studio.selected.value).toBeNull();

    studio.beginDrag(0.8, 0.9);
    studio.updateDrag(0.2, 0.1);
    studio.endDrag();
    expect(studio.selected.value).toEqual({ x: 0.2, y: 0.1, width: 0.6, height: 0.8 });

    studio.goNext();
    expect(studio.selected.value).toBeNull();
    studio.beginDrag(0.5, 0.5);
    studio.updateDrag(0.51, 0.51);
    expect(studio.selected.value).toBeNull();
    studio.updateDrag(0.9, 0.9);
    expect(studio.selected.value).not.toBeNull();
    studio.addCrop();
    studio.selectFullPage();
    studio.addCrop();
    studio.selectFullPage();
    studio.addCrop();
    expect(studio.crops.value).toHaveLength(4);
    expect(studio.isFull.value).toBe(true);

    studio.selectFullPage();
    studio.addCrop();
    expect(studio.crops.value).toHaveLength(4);
    expect(studio.error.value).toContain('4');

    studio.removeCrop(1);
    expect(studio.crops.value).toHaveLength(3);
    studio.removeCrop(99);
    expect(studio.crops.value).toHaveLength(3);
  });

  it('clears selection and ignores drags before beginDrag', () => {
    const { studio } = setup();
    studio.updateDrag(0.4, 0.4);
    expect(studio.selected.value).toBeNull();
    studio.beginDrag(0.1, 0.1);
    studio.updateDrag(0.3, 0.3);
    studio.endDrag();
    studio.updateDrag(0.9, 0.9);
    expect(studio.selected.value).toEqual({ x: 0.1, y: 0.1, width: 0.2, height: 0.2 });
  });

  it('clamps thought length and validates before saving', async () => {
    const { studio, createFragment } = setup();
    studio.setThought('a'.repeat(400));
    expect(studio.thought.value).toHaveLength(280);
    expect(studio.thoughtLength.value).toBe(280);

    expect(await studio.save()).toBeNull();
    expect(studio.error.value).toContain('al menos un recorte');
    expect(createFragment).not.toHaveBeenCalled();
  });

  it('saves trimmed thought and crops, stores the saved fragment and reports failures', async () => {
    const { studio, createFragment } = setup();
    studio.selectFullPage();
    studio.addCrop();
    studio.setLayout('horizontal');
    studio.setThought('  Una página brutal.  ');
    await studio.save();

    expect(createFragment).toHaveBeenCalledWith({
      mangaSlug: 'berserk',
      chapterNumber: 374,
      layout: 'horizontal',
      thought: 'Una página brutal.',
      crops: [{ page: 2, x: 0, y: 0, width: 1, height: 1 }],
    });
    expect(studio.savedFragment.value).toEqual(CREATED);
    expect(studio.isSaving.value).toBe(false);

    createFragment.mockResolvedValueOnce({
      ok: false,
      error: { code: 'username_required', message: 'Configurá tu usuario.', status: 400 },
    });
    studio.removeCrop(0);
    studio.selectFullPage();
    studio.addCrop();
    await studio.save();
    expect(studio.error.value).toBe('Configurá tu usuario.');

    createFragment.mockResolvedValueOnce({ ok: true, data: CREATED });
    const pending = studio.save();
    expect(studio.isSaving.value).toBe(true);
    expect(await studio.save()).toBeNull();
    await pending;
    await nextTick();
    expect(studio.isSaving.value).toBe(false);
  });

  it('does not save without context or a current page', async () => {
    const noContext = setup({ context: { mangaSlug: '', chapterNumber: 374 } });
    noContext.studio.selectFullPage();
    noContext.studio.addCrop();
    expect(await noContext.studio.save()).toBeNull();
    expect(noContext.createFragment).not.toHaveBeenCalled();

    const empty = setup({ pages: ref([]) });
    empty.studio.selectFullPage();
    empty.studio.addCrop();
    expect(empty.studio.crops.value).toEqual([]);
  });
});
