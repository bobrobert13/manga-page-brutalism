/**
 * Viewer tour choreography.
 *
 * Owns when the tour runs, applies each step's reading mode to the real viewer,
 * restores the reader's original mode when it ends, and records that it was
 * seen. The Driver.js engine arrives as a port so this stays testable.
 */
import {
  computed,
  onMounted,
  onUnmounted,
  provide,
  ref,
  type ComputedRef,
  type InjectionKey,
  type Ref,
} from 'vue';
import type { ReadingMode } from '@/config/index.config';
import type { ViewerState } from '@/types/viewer';
import { resolveViewerTourPlan } from './tour.plan';
import { findTourAnchor } from './tour.anchors';
import { markTourSeen, readTourSeen } from './tour.storage';
import { setTourActive } from './tour.activity';
import { toDriveSteps, type ViewerTourEngine } from './tour.driver';
import { TOUR_TIMING } from './tour.constants';
import type {
  TourAnchorId,
  ViewerTourCopyContext,
  ViewerTourExitReason,
  ViewerTourPlanItem,
} from './tour.types';

export const VIEWER_TOUR_KEY: InjectionKey<ViewerTour> = Symbol('viewerTour');

export interface ViewerTourOptions {
  state: ViewerState;
  context: ViewerTourCopyContext;
  /** Injected in tests and by the island; keeps this module vendor-free. */
  createEngine: () => ViewerTourEngine;
  viewportWidth?: () => number;
  /** Lets playback stop instead of advancing pages behind the spotlight. */
  onActiveChange?: (active: boolean) => void;
  /** Fired when a step needs UI revealed before it can be shown honestly. */
  onStepReveal?: (item: ViewerTourPlanItem) => void;
}

export interface ViewerTour {
  /** True while the spotlight is on screen. */
  isActive: ComputedRef<boolean>;
  /** True once this reader has completed or skipped any tour version. */
  hasSeenTour: Ref<boolean>;
  start: () => void;
  skip: () => void;
}

const ANCHORS: readonly TourAnchorId[] = ['chapter', 'modes', 'stage', 'controls', 'close'];

export function measureViewportWidth(): number {
  return typeof window === 'undefined' ? 1024 : window.innerWidth;
}

export function resolveAnchorAvailability(): Partial<Record<TourAnchorId, boolean>> {
  return Object.fromEntries(
    ANCHORS.map((anchor) => [anchor, findTourAnchor(anchor) !== null])
  ) as Partial<Record<TourAnchorId, boolean>>;
}

export function useViewerTour(options: ViewerTourOptions): ViewerTour {
  const { state, context } = options;
  const isActive = ref(false);
  const hasSeenTour = ref(true);
  const restoreMode = ref<ReadingMode | null>(null);
  let engine: ViewerTourEngine | null = null;

  function buildPlan(): ViewerTourPlanItem[] {
    return resolveViewerTourPlan({
      context,
      viewportWidth: (options.viewportWidth ?? measureViewportWidth)(),
      anchorAvailable: resolveAnchorAvailability(),
    });
  }

  function applyStepMode(item: ViewerTourPlanItem): void {
    if (item.mode !== null && state.mode.value !== item.mode) state.setMode(item.mode);
    if (item.openSettings) options.onStepReveal?.(item);
  }

  function onExit(reason: ViewerTourExitReason): void {
    isActive.value = false;
    hasSeenTour.value = true;
    setTourActive(false);
    markTourSeen();
    options.onActiveChange?.(false);

    if (restoreMode.value !== null) {
      state.setMode(restoreMode.value);
      restoreMode.value = null;
    }

    if (reason === 'completed') state.showFeedback('Tour completado', 'success');
  }

  function start(): void {
    if (isActive.value) return;

    const plan = buildPlan();
    if (plan.length === 0) return;

    restoreMode.value = state.mode.value;
    isActive.value = true;
    setTourActive(true);
    options.onActiveChange?.(true);
    engine = engine ?? options.createEngine();
    engine.start(
      toDriveSteps(plan, (_index, item) => applyStepMode(item)),
      onExit
    );
  }

  function skip(): void {
    if (!isActive.value) return;
    engine?.finish('skipped');
  }

  /** A resize while the tour runs re-resolves placement for the new width. */
  function onResize(): void {
    if (!isActive.value || !engine) return;
    engine.replaceSteps(toDriveSteps(buildPlan(), (_index, item) => applyStepMode(item)));
  }

  onMounted(() => {
    hasSeenTour.value = readTourSeen();
    if (!hasSeenTour.value) {
      window.setTimeout(() => {
        if (!isActive.value && !hasSeenTour.value) start();
      }, TOUR_TIMING.startDelayMs);
    }
    window.addEventListener('resize', onResize);
  });

  onUnmounted(() => {
    window.removeEventListener('resize', onResize);
    engine?.destroy();
    engine = null;
    setTourActive(false);
  });

  const tour: ViewerTour = {
    isActive: computed(() => isActive.value),
    hasSeenTour,
    start,
    skip,
  };

  provide(VIEWER_TOUR_KEY, tour);
  return tour;
}
