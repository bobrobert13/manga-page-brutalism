/**
 * Driver.js adapter.
 *
 * The only module that imports the library. Everything else depends on the
 * domain plan and on the small `ViewerTourEngine` port below, so the tour can be
 * tested with a fake engine and the vendor can be swapped without touching the
 * viewer's composables or components.
 */
import { driver, type Config, type Driver, type DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import '@/styles/viewer-tour.css';
import { TOUR_LABELS, TOUR_TIMING } from './tour.constants';
import type { ViewerTourExitReason, ViewerTourPlanItem } from './tour.types';

export interface ViewerTourEngine {
  start: (steps: readonly DriveStep[], onExit: (reason: ViewerTourExitReason) => void) => void;
  moveTo: (index: number) => void;
  /** Swaps the active plan, keeping the current index when possible. */
  replaceSteps: (steps: readonly DriveStep[]) => void;
  finish: (reason: ViewerTourExitReason) => void;
  destroy: () => void;
  isActive: () => boolean;
}

/** Maps a Driver destroy reason onto the tour's own vocabulary. */
export function toExitReason(reason: string | undefined): ViewerTourExitReason {
  return reason === 'done' ? 'completed' : reason === 'api' ? 'completed' : 'skipped';
}

export function createDriverTourEngine(): ViewerTourEngine {
  let instance: Driver | null = null;
  let onExit: ((reason: ViewerTourExitReason) => void) | null = null;

  function buildConfig(steps: readonly DriveStep[]): Config {
    return {
      steps: [...steps],
      animate: true,
      duration: TOUR_TIMING.transitionMs,
      smoothScroll: true,
      allowClose: true,
      overlayOpacity: TOUR_TIMING.overlayOpacity,
      overlayColor: 'var(--color-ink)',
      stagePadding: 6,
      stageRadius: 0,
      popoverOffset: 12,
      allowKeyboardControl: true,
      skipMissingElement: true,
      showButtons: ['next', 'previous', 'close'],
      showProgress: true,
      nextBtnText: TOUR_LABELS.next,
      prevBtnText: TOUR_LABELS.previous,
      doneBtnText: TOUR_LABELS.done,
      closeBtnLabel: TOUR_LABELS.skip,
      progressText: TOUR_LABELS.progress,
      popoverClass: 'vp-tour-popover',
      onPopoverRender: (popover) => {
        // Driver renders a bare "×"; the skip action has to name itself.
        popover.closeButton.textContent = TOUR_LABELS.skip;
        popover.closeButton.title = TOUR_LABELS.skip;
        // The spotlight owns the page while it runs, so the popover is modal.
        popover.wrapper.setAttribute('aria-modal', 'true');
        popover.wrapper.setAttribute('aria-label', TOUR_LABELS.dialog);
      },
      onDestroyed: (_element, _step, opts) => {
        const reason = toExitReason(opts?.reason);
        instance = null;
        const notify = onExit;
        onExit = null;
        notify?.(reason);
      },
    };
  }

  return {
    start(steps, exit) {
      instance?.destroy();
      onExit = exit;
      instance = driver(buildConfig(steps));
      instance.drive();
    },
    moveTo(index) {
      instance?.moveTo(index);
    },
    replaceSteps(steps) {
      if (!instance) return;
      const activeIndex = instance.getActiveIndex() ?? 0;
      instance.setSteps([...steps]);
      instance.moveTo(Math.min(activeIndex, steps.length - 1));
    },
    finish(reason) {
      if (!instance) return;
      onExit?.(reason);
      onExit = null;
      const active = instance;
      instance = null;
      active.destroy();
    },
    destroy() {
      if (!instance) return;
      const active = instance;
      instance = null;
      onExit = null;
      active.destroy();
    },
    isActive() {
      return instance?.isActive() ?? false;
    },
  };
}

/**
 * Translates the domain plan into Driver steps. `onEnter` fires once per step as
 * it becomes active, which is where the viewer applies that step's mode.
 */
export function toDriveSteps(
  plan: readonly ViewerTourPlanItem[],
  onEnter: (index: number, item: ViewerTourPlanItem) => void
): DriveStep[] {
  return plan.map((item, index) => ({
    element: item.element ?? undefined,
    popover: {
      title: item.title,
      description: item.description,
      side: item.side,
      align: item.align,
      popoverClass: 'vp-tour-popover',
    },
    onHighlighted: () => onEnter(index, item),
  }));
}
