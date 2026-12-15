import { computed, ref, type Ref } from 'vue';
import { FRAGMENTS_CONFIG, type FragmentLayout } from '@/config/index.config';
import { cropFromDrag, type NormalizedRect } from '@/features/fragments/lib/fragment-crops';
import type { ServiceResult } from '@/composables/services/shared/service-result';
import type { ViewerPage } from '@/types/viewer';
import type { Fragment, FragmentCrop, FragmentDraft } from '@/types/fragments';

export interface FragmentStudioOptions {
  pages: Ref<readonly ViewerPage[]>;
  initialPageIndex?: number;
  context: { mangaSlug: string; chapterNumber: number };
  createFragment: (draft: FragmentDraft) => Promise<ServiceResult<Fragment>>;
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
  let dragStart: { x: number; y: number } | null = null;

  const currentPage = computed<ViewerPage | null>(
    () => options.pages.value[currentIndex.value] ?? null
  );
  const currentPageNumber = computed(() => currentPage.value?.number ?? 1);
  const canPrev = computed(() => currentIndex.value > 0);
  const canNext = computed(() => currentIndex.value < totalPages.value - 1);
  const isFull = computed(() => crops.value.length >= FRAGMENTS_CONFIG.maxTiles);
  const canAddCrop = computed(() => selected.value !== null && !isFull.value);
  const thoughtLength = computed(() => thought.value.length);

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

  async function save(): Promise<ServiceResult<Fragment> | null> {
    if (isSaving.value || !options.context.mangaSlug) return null;
    if (crops.value.length === 0) {
      error.value = 'Agregá al menos un recorte para guardar el fragmento.';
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
      savedFragment.value = result.data;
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
    clearError,
    save,
  };
}
