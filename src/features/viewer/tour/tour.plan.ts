/**
 * Pure resolution of the authored tour into this visit's concrete plan.
 *
 * Kept framework-free on purpose: placement, filtering and copy are decided by
 * data alone, so the whole contract is testable in Node without a DOM.
 */
import { TOUR_BREAKPOINTS } from './tour.constants';
import { TOUR_ANCHORS } from './tour.anchors';
import { VIEWER_TOUR_STEPS } from './tour.steps';
import type {
  TourPlacement,
  ViewerTourPlanItem,
  ViewerTourPlanOptions,
  ViewerTourStep,
} from './tour.types';

export function resolveTourBreakpoint(viewportWidth: number): 'compact' | 'wide' {
  return viewportWidth >= TOUR_BREAKPOINTS.wide ? 'wide' : 'compact';
}

export function resolvePlacement(
  placement: ViewerTourStep['placement'],
  viewportWidth: number
): TourPlacement {
  return placement[resolveTourBreakpoint(viewportWidth)];
}

/**
 * Steps whose anchor is absent are dropped instead of spotlighting nothing.
 * The stage step always survives: its element is the reader itself.
 */
export function resolveViewerTourPlan(options: ViewerTourPlanOptions): ViewerTourPlanItem[] {
  const { context, viewportWidth, anchorAvailable = {} } = options;

  return VIEWER_TOUR_STEPS.filter((step) => {
    if (step.anchor === TOUR_ANCHORS.stage) return true;
    return anchorAvailable[step.anchor] !== false;
  }).map((step) => {
    const placement = resolvePlacement(step.placement, viewportWidth);
    const copy = step.buildCopy(context);

    return {
      id: step.id,
      title: copy.title,
      description: copy.description,
      element: step.anchor === TOUR_ANCHORS.stage ? null : `[data-tour="${step.anchor}"]`,
      side: placement.side,
      align: placement.align,
      mode: step.mode,
      openSettings: step.openSettings === true,
    };
  });
}
