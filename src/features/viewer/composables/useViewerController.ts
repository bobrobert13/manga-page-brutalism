import { provide, type Ref } from 'vue';
import type { ReadingMode } from '@/config/index.config';
import type { ViewerAutoScroll, ViewerPage, ViewerState } from '@/types/viewer';
import { CHROME_VISIBLE_KEY } from './useViewerChromeVisible';
import { useViewerAutoScroll } from './useViewerAutoScroll';
import { useViewerChromeAutoHide } from './useViewerChromeAutoHide';
import { useViewerGestures } from './useViewerGestures';
import { useViewerKeyboard } from './useViewerKeyboard';
import { useViewerPersistence } from './useViewerPersistence';
import { useViewerState } from './useViewerState';
import { useViewerUrlSync } from './useViewerUrlSync';

interface ViewerControllerOptions {
  pages: ViewerPage[];
  initialMode: ReadingMode;
  storageKey: string;
  stageElement: Ref<HTMLElement | null>;
}

export interface ViewerController {
  state: ViewerState;
  autoScroll: ViewerAutoScroll;
}

export function useViewerController(options: ViewerControllerOptions): ViewerController {
  const state = useViewerState(options.pages, 0, options.initialMode);

  // Restore persisted state first; a valid ?page URL then takes precedence.
  useViewerPersistence(state, options.storageKey);
  useViewerUrlSync(state.currentIndex, state.totalPages);
  const autoScroll = useViewerAutoScroll(state, options.stageElement);
  useViewerKeyboard(state, autoScroll);
  useViewerGestures(options.stageElement, state);

  const isChromeVisible = useViewerChromeAutoHide(
    state.isFullscreen,
    undefined,
    autoScroll.isPanelOpen
  );
  provide(CHROME_VISIBLE_KEY, isChromeVisible);

  return { state, autoScroll };
}
