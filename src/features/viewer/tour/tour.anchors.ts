/**
 * Anchor contract for the viewer tour.
 *
 * Components opt in by rendering `data-tour="<id>"`. The tour points at those
 * attributes only, so markup can change freely without breaking the guide, and
 * a missing anchor removes its step instead of pointing at nothing.
 */
import type { TourAnchorId } from './tour.types';

export const TOUR_ANCHORS = {
  chapter: 'chapter',
  modes: 'modes',
  stage: 'stage',
  controls: 'controls',
  close: 'close',
} as const satisfies Record<TourAnchorId, TourAnchorId>;

export const TOUR_ANCHOR_ATTRIBUTE = 'data-tour';

export function tourAnchorSelector(anchor: TourAnchorId): string {
  return `[${TOUR_ANCHOR_ATTRIBUTE}="${anchor}"]`;
}

/** Every anchor must resolve to exactly one element; first match wins. */
export function findTourAnchor(anchor: TourAnchorId, root: ParentNode = document): Element | null {
  return root.querySelector(tourAnchorSelector(anchor));
}
