/**
 * Viewer tour domain contracts.
 *
 * The tour is a declarative list of steps resolved into a flat plan. Nothing in
 * this module touches the DOM, Vue, or Driver.js: the plan is data, the engine
 * renders it, and the composable choreographs it.
 */
import type { ReadingMode } from '@/config/index.config';

export type ViewerTourStepId =
  'chapter' | 'modes' | 'page' | 'cascade' | 'slider' | 'controls' | 'close';

/** Why the tour stopped. Every outcome counts as seen; only copy differs. */
export type ViewerTourExitReason = 'completed' | 'skipped' | 'replayed';

export type TourSide = 'top' | 'right' | 'bottom' | 'left';
export type TourAlign = 'start' | 'center' | 'end';

export interface TourPlacement {
  side: TourSide;
  align: TourAlign;
}

/** Stable `data-tour` anchor ids. The selector contract lives in tour.anchors.ts. */
export type TourAnchorId = 'chapter' | 'modes' | 'stage' | 'controls' | 'close';

/** Facts the tour needs to write honest copy. Never invented inside a step. */
export interface ViewerTourCopyContext {
  mangaTitle: string;
  chapterNumber: number;
  /** 1-based position of the current chapter inside the title. */
  chapterPosition: number;
  /** Total chapters of the title; 0 when unknown. */
  chapterTotal: number;
  /** Whether the header exposes previous/next chapter links. */
  hasChapterNav: boolean;
}

export interface ViewerTourCopy {
  title: string;
  description: string;
}

export interface ViewerTourPlacementSet {
  compact: TourPlacement;
  wide: TourPlacement;
}

/** One authored step: what it points at, what it says, and what it changes. */
export interface ViewerTourStep {
  id: ViewerTourStepId;
  anchor: TourAnchorId;
  /** Reading mode applied while the step is on screen, if any. */
  mode: ReadingMode | null;
  /** Opens the settings panel so the reader sees what is inside it. */
  openSettings?: boolean;
  placement: ViewerTourPlacementSet;
  buildCopy: (context: ViewerTourCopyContext) => ViewerTourCopy;
}

/** A step resolved for this visit: copy written, placement picked. */
export interface ViewerTourPlanItem extends ViewerTourCopy {
  id: ViewerTourStepId;
  /** Campaign: null anchors the popover to the viewport center. */
  element: string | null;
  side: TourSide;
  align: TourAlign;
  mode: ReadingMode | null;
  /** True when entering this step should reveal the settings panel. */
  openSettings: boolean;
}

export interface ViewerTourPlanOptions {
  context: ViewerTourCopyContext;
  /** Viewport width in CSS pixels. */
  viewportWidth: number;
  /** Anchors known to be absent at runtime; false removes the step. */
  anchorAvailable?: Partial<Record<TourAnchorId, boolean>>;
}

export interface ViewerTourLabels {
  next: string;
  previous: string;
  done: string;
  skip: string;
  close: string;
  progress: string;
  dialog: string;
}
