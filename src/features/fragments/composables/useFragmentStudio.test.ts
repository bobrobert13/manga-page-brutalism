import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import type { AccountProfile } from '@/composables/services/account/account.types';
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

const PROFILE: AccountProfile = {
  id: 'u1',
  username: 'guts',
  firstName: 'Guts',
  lastName: null,
  primaryEmail: null,
  imageUrl: '',
  createdAt: 0,
};

function setup(overrides: Partial<Parameters<typeof useFragmentStudio>[0]> = {}) {
  const createFragment = vi.fn().mockResolvedValue({ ok: true, data: CREATED });
  const setUsername = vi.fn().mockResolvedValue({ ok: true, data: PROFILE });
  const studio = useFragmentStudio({
    pages: ref(pages()),
    initialPageIndex: 1,
    context: { mangaSlug: 'berserk', chapterNumber: 374 },
    createFragment,
    initialUsername: 'guts',
    setUsername,
    ...overrides,
  });
  return { studio, createFragment, setUsername };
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

  it('normalizes the initial username and treats invalid handles as missing', () => {
    expect(setup({ initialUsername: '  Guts_01 ' }).studio.username.value).toBe('guts_01');
    expect(setup({ initialUsername: '  Guts_01 ' }).studio.needsUsername.value).toBe(false);
    expect(setup({ initialUsername: 'con espacios' }).studio.needsUsername.value).toBe(true);
    expect(setup({ initialUsername: null }).studio.needsUsername.value).toBe(true);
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
      error: { code: 'unavailable', message: 'No pudimos guardar el fragmento.', status: 503 },
    });
    studio.removeCrop(0);
    studio.selectFullPage();
    studio.addCrop();
    await studio.save();
    expect(studio.error.value).toBe('No pudimos guardar el fragmento.');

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

  it('blocks saving without a username and retries automatically after setting one', async () => {
    const { studio, createFragment, setUsername } = setup({ initialUsername: null });
    studio.selectFullPage();
    studio.addCrop();
    studio.setThought('  Una página brutal.  ');

    expect(studio.needsUsername.value).toBe(true);
    expect(await studio.save()).toBeNull();
    expect(createFragment).not.toHaveBeenCalled();
    expect(studio.usernameError.value).toContain('Elegí un nombre de usuario');

    studio.setUsernameDraft('  Guts_01 ');
    expect(studio.usernameError.value).toBeNull();
    const result = await studio.submitUsername();

    expect(setUsername).toHaveBeenCalledWith('guts_01');
    expect(result?.ok).toBe(true);
    expect(studio.username.value).toBe('guts');
    expect(studio.needsUsername.value).toBe(false);
    expect(studio.usernameDraft.value).toBe('');
    expect(createFragment).toHaveBeenCalledTimes(1);
    expect(createFragment).toHaveBeenCalledWith(
      expect.objectContaining({ thought: 'Una página brutal.' })
    );
    expect(studio.savedFragment.value).toEqual(CREATED);
  });

  it('validates the username draft before calling the server', async () => {
    const { studio, setUsername, createFragment } = setup({ initialUsername: null });

    studio.setUsernameDraft('   ');
    expect(await studio.submitUsername()).toBeNull();
    expect(studio.usernameError.value).toContain('Escribí');

    studio.setUsernameDraft('con espacios');
    expect(await studio.submitUsername()).toBeNull();
    expect(studio.usernameError.value).toContain('no es válido');

    studio.setUsernameDraft('-inicio');
    expect(await studio.submitUsername()).toBeNull();
    expect(studio.usernameError.value).toContain('no es válido');

    expect(setUsername).not.toHaveBeenCalled();
    expect(createFragment).not.toHaveBeenCalled();

    const missing = setup({ initialUsername: null, setUsername: undefined });
    missing.studio.setUsernameDraft('guts');
    expect(await missing.studio.submitUsername()).toBeNull();
    expect(missing.studio.usernameError.value).toBe('No pudimos guardar tu nombre de usuario.');
  });

  it('surfaces username server failures and keeps the studio unsaved', async () => {
    const { studio, createFragment, setUsername } = setup({ initialUsername: null });
    setUsername.mockResolvedValueOnce({
      ok: false,
      error: {
        code: 'username_taken',
        message: 'Ese nombre de usuario ya está en uso.',
        status: 409,
      },
    });
    studio.selectFullPage();
    studio.addCrop();
    await studio.save();
    studio.setUsernameDraft('guts');
    await studio.submitUsername();

    expect(studio.usernameError.value).toBe('Ese nombre de usuario ya está en uso.');
    expect(studio.username.value).toBeNull();
    expect(studio.needsUsername.value).toBe(true);
    expect(studio.crops.value).toHaveLength(1);
    expect(createFragment).not.toHaveBeenCalled();
  });

  it('reveals the username field when the server reports username_required and preserves crops', async () => {
    const { studio, createFragment, setUsername } = setup();
    createFragment.mockResolvedValueOnce({
      ok: false,
      error: { code: 'username_required', message: 'Configurá tu usuario.', status: 400 },
    });
    studio.selectFullPage();
    studio.addCrop();

    const failed = await studio.save();
    expect(failed?.ok).toBe(false);
    expect(studio.needsUsername.value).toBe(true);
    expect(studio.error.value).toBeNull();
    expect(studio.usernameError.value).toContain('nombre de usuario');
    expect(studio.crops.value).toHaveLength(1);

    studio.setUsernameDraft('guts');
    await studio.submitUsername();

    expect(setUsername).toHaveBeenCalledWith('guts');
    expect(createFragment).toHaveBeenCalledTimes(2);
    expect(studio.savedFragment.value).toEqual(CREATED);
  });

  it('blocks concurrent username submissions and saves while one is in flight', async () => {
    let resolveUpdate: (value: { ok: true; data: AccountProfile }) => void = () => undefined;
    const pendingUpdate = new Promise<{ ok: true; data: AccountProfile }>((resolve) => {
      resolveUpdate = resolve;
    });
    const { studio, setUsername, createFragment } = setup({ initialUsername: null });
    studio.selectFullPage();
    studio.addCrop();
    setUsername.mockReturnValueOnce(pendingUpdate);

    studio.setUsernameDraft('guts');
    const pending = studio.submitUsername();
    expect(studio.isSettingUsername.value).toBe(true);
    expect(await studio.submitUsername()).toBeNull();
    expect(await studio.save()).toBeNull();
    expect(createFragment).not.toHaveBeenCalled();

    resolveUpdate({ ok: true, data: PROFILE });
    await pending;
    expect(studio.isSettingUsername.value).toBe(false);
    expect(studio.username.value).toBe('guts');
  });
});
