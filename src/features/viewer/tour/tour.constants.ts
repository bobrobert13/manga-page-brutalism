/**
 * Tour timing, breakpoints and user-facing labels.
 *
 * Copy that the reader sees on controls lives here so wording stays consistent
 * between the tour, the controls stack and storage-driven replay.
 */
import type { ViewerTourLabels } from './tour.types';

export const TOUR_BREAKPOINTS = {
  /** Below this width the popover anchors under its target instead of beside it. */
  wide: 768,
} as const;

export const TOUR_TIMING = {
  /** Let the island paint and anchors settle before spotlighting. */
  startDelayMs: 450,
  /** Give the stage time to re-render after a mode switch. */
  modeSettleMs: 220,
  transitionMs: 240,
  overlayOpacity: 0.72,
} as const;

export const TOUR_LABELS: ViewerTourLabels = {
  next: 'Siguiente',
  previous: 'Atrás',
  done: 'Terminar',
  skip: 'Saltar tour',
  close: 'Cerrar tour',
  progress: '{{current}} / {{total}}',
  dialog: 'Tour guiado del visor',
};

/** Replay entry point shown in the controls stack. */
export const TOUR_REPLAY_LABEL = 'GUÍA';
export const TOUR_REPLAY_ARIA = 'Ver el tour guiado de nuevo';
