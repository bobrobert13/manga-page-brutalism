import { computed, ref, type Ref } from 'vue';
import {
  FRAGMENTS_CONFIG,
  USERNAME_EMPTY_ERROR,
  USERNAME_FORMAT_ERROR,
  normalizeHandle,
  type FragmentLayout,
} from '@/config/index.config';
import { cropFromDrag, type NormalizedRect } from '@/features/fragments/lib/fragment-crops';
import type { AccountProfile } from '@/composables/services/account/account.types';
import type { ServiceResult } from '@/composables/services/shared/service-result';
import type { ViewerPage } from '@/types/viewer';
import type { Fragment, FragmentCrop, FragmentDraft } from '@/types/fragments';

const USERNAME_REQUIRED_ERROR = 'Elegí un nombre de usuario para guardar tu fragmento.';

export interface FragmentStudioOptions {
  pages: Ref<readonly ViewerPage[]>;
  initialPageIndex?: number;
  context: { mangaSlug: string; chapterNumber: number };
  createFragment: (draft: FragmentDraft) => Promise<ServiceResult<Fragment>>;
  initialUsername?: string | null;
  setUsername?: (username: string) => Promise<ServiceResult<AccountProfile>>;
}

export function useFragmentStudio(options: FragmentStudioOptions) {
  const totalPages = computed(() => options.pages.value.length);
  const initial = Math.min(
    Math.max(0, options.initialPageIndex ?? 0),
    Math.max(0, totalPages.value - 1)
  );
  const currentIndex = ref(initial);
  const crops = ref<FragmentCrop[]>([]);
  const layout = ref<FragmentLayout>('vertical');
  const thought = ref('');
  const selected = ref<NormalizedRect | null>(null);
  const isSaving = ref(false);
  const error = ref<string | null>(null);
  const savedFragment = ref<Fragment | null>(null);
  const username = ref<string | null>(normalizeHandle(options.initialUsername));
  const usernameDraft = ref('');
  const usernameError = ref<string | null>(null);
  const isSettingUsername = ref(false);
  let dragStart: { x: number; y: number } | null = null;
  let pendingSave = false;

  const currentPage = computed<ViewerPage | null>(
    () => options.pages.value[currentIndex.value] ?? null
  );
  const currentPageNumber = computed(() => currentPage.value?.number ?? 1);
  const canPrev = computed(() => currentIndex.value > 0);
  const canNext = computed(() => currentIndex.value < totalPages.value - 1);
  const isFull = computed(() => crops.value.length >= FRAGMENTS_CONFIG.maxTiles);
  const canAddCrop = computed(() => selected.value !== null && !isFull.value);
  const thoughtLength = computed(() => thought.value.length);
  const needsUsername = computed(() => username.value === null);

  function clearError(): void {
    error.value = null;
  }

  function goToPage(index: number): void {
    if (index < 0 || index >= totalPages.value) return;
    currentIndex.value = index;
    selected.value = null;
    dragStart = null;
  }

  function goPrev(): void {
    goToPage(currentIndex.value - 1);
  }

  function goNext(): void {
    goToPage(currentIndex.value + 1);
  }

  function beginDrag(x: number, y: number): void {
    dragStart = { x, y };
    selected.value = null;
    clearError();
  }

  function updateDrag(x: number, y: number): void {
    if (!dragStart) return;
    selected.value = cropFromDrag(dragStart.x, dragStart.y, x, y);
  }

  function endDrag(): void {
    dragStart = null;
  }

  function selectFullPage(): void {
    selected.value = { x: 0, y: 0, width: 1, height: 1 };
    clearError();
  }

  function addCrop(): void {
    if (!selected.value || !currentPage.value) return;
    if (isFull.value) {
      error.value = `Un fragmento puede tener hasta ${FRAGMENTS_CONFIG.maxTiles} recortes.`;
      return;
    }
    crops.value = [...crops.value, { ...selected.value, page: currentPage.value.number }];
    selected.value = null;
    clearError();
  }

  function removeCrop(index: number): void {
    if (index < 0 || index >= crops.value.length) return;
    crops.value = crops.value.filter((_, idx) => idx !== index);
  }

  function setLayout(next: FragmentLayout): void {
    layout.value = next;
  }

  function setThought(value: string): void {
    thought.value = value.slice(0, FRAGMENTS_CONFIG.maxThoughtLength);
  }

  function setUsernameDraft(value: string): void {
    usernameDraft.value = value;
    usernameError.value = null;
  }

  async function submitUsername(): Promise<ServiceResult<AccountProfile> | null> {
    if (isSettingUsername.value || isSaving.value) return null;
    const raw = usernameDraft.value;
    if (raw.trim().length === 0) {
      usernameError.value = USERNAME_EMPTY_ERROR;
      return null;
    }
    const handle = normalizeHandle(raw);
    if (!handle) {
      usernameError.value = USERNAME_FORMAT_ERROR;
      return null;
    }
    if (!options.setUsername) {
      usernameError.value = 'No pudimos guardar tu nombre de usuario.';
      return null;
    }

    isSettingUsername.value = true;
    usernameError.value = null;
    const result = await options.setUsername(handle);
    isSettingUsername.value = false;
    if (!result.ok) {
      usernameError.value = result.error.message;
      return result;
    }

    username.value = normalizeHandle(result.data.username) ?? handle;
    usernameDraft.value = '';
    usernameError.value = null;
    if (pendingSave) {
      pendingSave = false;
      await save();
    }
    return result;
  }

  async function save(): Promise<ServiceResult<Fragment> | null> {
    if (isSaving.value || isSettingUsername.value || !options.context.mangaSlug) return null;
    if (crops.value.length === 0) {
      error.value = 'Agregá al menos un recorte para guardar el fragmento.';
      return null;
    }
    if (needsUsername.value) {
      pendingSave = true;
      error.value = null;
      usernameError.value = USERNAME_REQUIRED_ERROR;
      return null;
    }
    isSaving.value = true;
    error.value = null;
    const result = await options.createFragment({
      mangaSlug: options.context.mangaSlug,
      chapterNumber: options.context.chapterNumber,
      layout: layout.value,
      thought: thought.value.trim() || null,
      crops: crops.value,
    });
    isSaving.value = false;
    if (result.ok) {
      pendingSave = false;
      savedFragment.value = result.data;
      return result;
    }
    if (result.error.code === 'username_required') {
      username.value = null;
      pendingSave = true;
      error.value = null;
      usernameError.value = 'Tu cuenta todavía no tiene nombre de usuario. Elegí uno para guardar.';
      return result;
    }
    error.value = result.error.message;
    return result;
  }

  return {
    currentIndex,
    currentPage,
    currentPageNumber,
    totalPages,
    crops,
    layout,
    thought,
    selected,
    isSaving,
    error,
    savedFragment,
    username,
    needsUsername,
    usernameDraft,
    usernameError,
    isSettingUsername,
    canPrev,
    canNext,
    isFull,
    canAddCrop,
    thoughtLength,
    maxTiles: FRAGMENTS_CONFIG.maxTiles,
    maxThoughtLength: FRAGMENTS_CONFIG.maxThoughtLength,
    goPrev,
    goNext,
    beginDrag,
    updateDrag,
    endDrag,
    selectFullPage,
    addCrop,
    removeCrop,
    setLayout,
    setThought,
    setUsernameDraft,
    submitUsername,
    clearError,
    save,
  };
}
