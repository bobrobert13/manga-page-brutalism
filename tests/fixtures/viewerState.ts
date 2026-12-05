import { computed, ref, shallowRef } from 'vue';
import { vi } from 'vitest';
import { READING_MODE, VIEWER_ZOOM, VIEWER_ZOOM_STEPS } from '@/config/index.config';
import type { ViewerState } from '@/features/viewer/composables/useViewerState';
import { VIEWER_PAGES } from './viewer';

export function createViewerStateMock(): ViewerState {
  const mode = ref(READING_MODE.page);
  const pages = shallowRef([...VIEWER_PAGES]);
  const currentIndex = ref(1);
  const totalPages = computed(() => pages.value.length);
  const isFullscreen = ref(false);
  const isDark = ref(false);
  const isOnboardingVisible = ref(false);
  const zoom = ref<number>(VIEWER_ZOOM.fit);
  const isZoomed = computed(() => zoom.value !== VIEWER_ZOOM.fit);
  const feedbackMessage = ref<string | null>(null);
  const feedbackType = ref<'info' | 'error' | 'success'>('info');

  const state: ViewerState = {
    mode,
    pages,
    currentIndex,
    totalPages,
    isFullscreen,
    isDark,
    isOnboardingVisible,
    zoom,
    isZoomed,
    feedbackMessage,
    feedbackType,
    setMode: vi.fn((nextMode) => {
      mode.value = nextMode;
    }),
    goToPage: vi.fn((index) => {
      currentIndex.value = Math.max(0, Math.min(index, totalPages.value - 1));
    }),
    goNext: vi.fn(() => {
      if (currentIndex.value >= totalPages.value - 1) return false;
      currentIndex.value += 1;
      return true;
    }),
    goPrev: vi.fn(() => {
      if (currentIndex.value <= 0) return false;
      currentIndex.value -= 1;
      return true;
    }),
    toggleFullscreen: vi.fn(async () => {
      isFullscreen.value = !isFullscreen.value;
      return isFullscreen.value;
    }),
    toggleTheme: vi.fn(() => {
      isDark.value = !isDark.value;
    }),
    zoomIn: vi.fn(() => {
      const next = VIEWER_ZOOM_STEPS.find((step) => step > zoom.value);
      if (next !== undefined) zoom.value = next;
    }),
    zoomOut: vi.fn(() => {
      const smaller = VIEWER_ZOOM_STEPS.filter((step) => step < zoom.value);
      const next = smaller[smaller.length - 1];
      if (next !== undefined) zoom.value = next;
    }),
    resetZoom: vi.fn(() => {
      zoom.value = VIEWER_ZOOM.fit;
    }),
    toggleZoom: vi.fn(() => {
      zoom.value = zoom.value === VIEWER_ZOOM.fit ? VIEWER_ZOOM.in : VIEWER_ZOOM.fit;
    }),
    requestTour: vi.fn(() => {
      isOnboardingVisible.value = true;
    }),
    showFeedback: vi.fn((message, type = 'info') => {
      feedbackMessage.value = message;
      feedbackType.value = type;
    }),
    clearFeedback: vi.fn(() => {
      feedbackMessage.value = null;
    }),
  };

  return state;
}
