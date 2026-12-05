export const READING_MODE = {
  cascade: 'cascade',
  page: 'page',
  slider: 'slider',
} as const;

export type ReadingMode = (typeof READING_MODE)[keyof typeof READING_MODE];

export const AUTO_SCROLL_MOTION = {
  direct: 'direct',
  smooth: 'smooth',
} as const;

export type AutoScrollMotion = (typeof AUTO_SCROLL_MOTION)[keyof typeof AUTO_SCROLL_MOTION];

export const STORAGE_KEYS = {
  theme: 'inkpxl-theme',
  viewerOnboarded: 'inkpxl-viewer-onboarded',
  viewerPrefix: 'inkpxl-viewer',
  /** Reading mode is a preference, so it outlives a single chapter. */
  viewerMode: 'inkpxl-viewer-mode',
  viewerAutoScroll: 'inkpxl-viewer-auto-scroll',
  recentMangasPrefix: 'inkpxl-recent-mangas',
} as const;

/**
 * The reading mode decides which branch renders, so the server must know it
 * before the first paint. A cookie is the only store both sides can read.
 */
export const VIEWER_MODE_COOKIE = 'inkpxl-viewer-mode';

/**
 * Zoom steps, smallest to largest. `fit` is the baseline that nothing scales,
 * and the two steps around it mean "acercar" and "alejar" are separate actions
 * instead of a single on/off toggle.
 */
export const VIEWER_ZOOM = {
  out: 0.8,
  fit: 1,
  in: 1.4,
} as const;

export const VIEWER_ZOOM_STEPS = [VIEWER_ZOOM.out, VIEWER_ZOOM.fit, VIEWER_ZOOM.in] as const;

export type ViewerZoomScale = (typeof VIEWER_ZOOM_STEPS)[number];

export const VIEWER_CONFIG = {
  defaultMode: READING_MODE.cascade,
  cascadeMaxWidthPx: 880,
  feedbackDurationMs: 1_400,
  chromeIdleMs: 3_000,
  doubleTapWindowMs: 300,
  swipeThresholdPx: 60,
  pinchZoomInThreshold: 1.15,
  pinchZoomOutThreshold: 0.87,
} as const;

export const AUTO_SCROLL_CONFIG = {
  defaultIntervalMs: 8_000,
  minIntervalMs: 3_000,
  maxIntervalMs: 30_000,
  intervalStepMs: 1_000,
  smoothScrollDurationMs: 750,
  pageTransitionDurationMs: 280,
  defaultMotion: AUTO_SCROLL_MOTION.smooth,
} as const;
