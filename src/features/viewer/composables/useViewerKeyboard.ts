/**
 * Keyboard shortcuts for the manga viewer.
 * Attaches/detaches a global keydown listener.
 */
import { onMounted, onUnmounted } from 'vue';
import { READING_MODE } from '@/config/index.config';
import type { ViewerAutoScroll, ViewerState } from '@/types/viewer';
import { isTourActive } from '@/features/viewer/tour/tour.activity';

const MANUAL_NAVIGATION_KEYS = new Set([
  'ArrowRight',
  'ArrowLeft',
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'g',
  'G',
]);

export function useViewerKeyboard(state: ViewerState, autoScroll?: ViewerAutoScroll): void {
  function handler(e: KeyboardEvent) {
    // The tour owns the keyboard while it runs: its own Escape/arrow handling
    // must not also flip reading modes or close the viewer behind the overlay.
    if (isTourActive()) return;

    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (MANUAL_NAVIGATION_KEYS.has(e.key)) {
      autoScroll?.pause('interaction');
    }

    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault();
        if (state.mode.value === READING_MODE.page) {
          if (state.goNext())
            state.showFeedback(`Pg ${state.currentIndex.value + 1}/${state.totalPages.value}`);
        }
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (state.mode.value === READING_MODE.page) {
          if (state.goPrev())
            state.showFeedback(`Pg ${state.currentIndex.value + 1}/${state.totalPages.value}`);
        }
        break;
      case 'Home':
        e.preventDefault();
        if (state.mode.value === READING_MODE.page) {
          state.goToPage(0);
          state.showFeedback(`Pg 1/${state.totalPages.value}`);
        }
        break;
      case 'End':
        e.preventDefault();
        if (state.mode.value === READING_MODE.page) {
          state.goToPage(state.totalPages.value - 1);
          state.showFeedback(`Pg ${state.totalPages.value}/${state.totalPages.value}`);
        }
        break;
      case 'Escape':
        e.preventDefault();
        if (state.isOnboardingVisible.value) {
          state.isOnboardingVisible.value = false;
        } else if (state.isFullscreen.value) {
          void state.toggleFullscreen();
        } else {
          history.back();
        }
        break;
      case '?':
        e.preventDefault();
        state.requestTour();
        break;
      case 'f':
        e.preventDefault();
        void state.toggleFullscreen().then((isFullscreen) => {
          state.showFeedback(isFullscreen ? 'Pantalla completa' : 'Pantalla normal');
        });
        break;
      case 't':
        e.preventDefault();
        state.toggleTheme();
        state.showFeedback('Tema ' + (state.isDark.value ? 'oscuro' : 'claro'));
        break;
      case 'z':
        e.preventDefault();
        state.toggleZoom();
        state.showFeedback(state.isZoomed.value ? 'Zoom 2×' : 'Zoom 1×');
        break;
      case '[':
        e.preventDefault();
        if (typeof window !== 'undefined') {
          const prev = document.querySelector<HTMLAnchorElement>(
            '.vp-header__chapter[title="Capítulo anterior"]'
          );
          prev?.click();
        }
        break;
      case ']':
        e.preventDefault();
        if (typeof window !== 'undefined') {
          const next = document.querySelector<HTMLAnchorElement>(
            '.vp-header__chapter[title="Capítulo siguiente"]'
          );
          next?.click();
        }
        break;
      case '1':
        e.preventDefault();
        state.setMode(READING_MODE.cascade);
        state.showFeedback('Modo cascada');
        break;
      case '2':
        e.preventDefault();
        state.setMode(READING_MODE.page);
        state.showFeedback('Modo página');
        break;
      case '3':
        e.preventDefault();
        state.setMode(READING_MODE.slider);
        state.showFeedback('Modo slider');
        break;
      case 'a':
      case 'A':
        if (e.ctrlKey || e.metaKey || e.altKey) break;
        e.preventDefault();
        autoScroll?.toggle();
        break;
      case 'g':
      case 'G':
        e.preventDefault();
        if (e.shiftKey) {
          state.goToPage(state.totalPages.value - 1);
          if (state.mode.value === READING_MODE.page)
            state.showFeedback(`Pg ${state.totalPages.value}/${state.totalPages.value}`);
        } else {
          state.goToPage(0);
          if (state.mode.value === READING_MODE.page)
            state.showFeedback(`Pg 1/${state.totalPages.value}`);
        }
        break;
    }
  }

  onMounted(() => document.addEventListener('keydown', handler));
  onUnmounted(() => document.removeEventListener('keydown', handler));
}
