import { describe, expect, it } from 'vitest';
import { READING_MODE } from '@/config/index.config';
import { TOUR_ANCHORS, tourAnchorSelector } from './tour.anchors';
import { TOUR_LABELS } from './tour.constants';
import { resolvePlacement, resolveTourBreakpoint, resolveViewerTourPlan } from './tour.plan';
import { VIEWER_TOUR_STEPS } from './tour.steps';
import { toExitReason } from './tour.driver';
import { clearTourSeen, readTourSeen, markTourSeen, tourStorageKey } from './tour.storage';
import type { ViewerTourCopyContext } from './tour.types';

const CONTEXT: ViewerTourCopyContext = {
  mangaTitle: 'Berserk',
  chapterNumber: 374,
  chapterPosition: 374,
  chapterTotal: 400,
  hasChapterNav: true,
};

const NO_CHAPTERS: ViewerTourCopyContext = {
  mangaTitle: 'Berserk',
  chapterNumber: 1,
  chapterPosition: 1,
  chapterTotal: 1,
  hasChapterNav: false,
};

function plan(viewportWidth: number, context = CONTEXT) {
  return resolveViewerTourPlan({ context, viewportWidth });
}

describe('viewer tour plan', () => {
  it('teaches chapter context, the three modes, and the way out', () => {
    expect(plan(390).map((step) => step.id)).toEqual([
      'chapter',
      'modes',
      'page',
      'cascade',
      'slider',
      'controls',
      'close',
    ]);
  });

  it('switches the real reading mode for each mode step', () => {
    const modes = plan(390)
      .filter((step) => step.mode !== null)
      .map((step) => step.mode);

    expect(modes).toEqual([READING_MODE.page, READING_MODE.cascade, READING_MODE.slider]);
  });

  it('anchors the stage steps to the centered popover', () => {
    const stageSteps = plan(390).filter((step) => ['page', 'cascade', 'slider'].includes(step.id));

    expect(stageSteps).toHaveLength(3);
    for (const step of stageSteps) expect(step.element).toBeNull();
  });

  it('points the remaining steps at their data-tour anchors', () => {
    const chapter = plan(390).find((step) => step.id === 'chapter');
    const controls = plan(390).find((step) => step.id === 'controls');

    expect(chapter?.element).toBe(tourAnchorSelector(TOUR_ANCHORS.chapter));
    expect(controls?.element).toBe(tourAnchorSelector(TOUR_ANCHORS.controls));
  });

  it('moves popovers beside their target only on wide viewports', () => {
    expect(plan(390).find((step) => step.id === 'page')).toMatchObject({
      side: 'bottom',
      align: 'center',
    });
    expect(plan(1440).find((step) => step.id === 'page')).toMatchObject({
      side: 'right',
      align: 'center',
    });
  });

  it('anchors the chapter step to the dock, pointing upward', () => {
    expect(plan(360).find((step) => step.id === 'chapter')).toMatchObject({ side: 'top' });
    expect(plan(1280).find((step) => step.id === 'chapter')).toMatchObject({ side: 'top' });
  });

  it('keeps the settings popover clear of the panel it opens', () => {
    // The panel fills the lower half on compact, so the copy stays above it.
    expect(plan(360).find((step) => step.id === 'controls')).toMatchObject({ side: 'top' });
    expect(plan(1280).find((step) => step.id === 'controls')).toMatchObject({ side: 'left' });
  });

  it('opens the settings panel on the step that describes it', () => {
    const controls = plan(390).find((step) => step.id === 'controls');
    const others = plan(390).filter((step) => step.id !== 'controls');

    expect(controls?.openSettings).toBe(true);
    for (const step of others) expect(step.openSettings).toBe(false);
  });

  it('drops steps whose anchor is absent but always keeps the stage steps', () => {
    const resolved = resolveViewerTourPlan({
      context: CONTEXT,
      viewportWidth: 390,
      anchorAvailable: { chapter: false, modes: false },
    });

    expect(resolved.map((step) => step.id)).toEqual([
      'page',
      'cascade',
      'slider',
      'controls',
      'close',
    ]);
  });

  it('writes honest chapter copy from the supplied context', () => {
    const chapter = plan(390).find((step) => step.id === 'chapter');

    expect(chapter?.description).toContain('Berserk');
    expect(chapter?.description).toContain('Capítulo 374');
    expect(chapter?.description).toContain('400 capítulos');
    expect(chapter?.description).toContain('flechas');
  });

  it('does not contradict the chapter number with a list position', () => {
    const chapter = plan(390, { ...CONTEXT, chapterPosition: 1 }).find(
      (step) => step.id === 'chapter'
    );

    expect(chapter?.description).not.toMatch(/capítulo 1 de/i);
  });

  it('does not claim chapter navigation when there is none', () => {
    const chapter = plan(390, NO_CHAPTERS).find((step) => step.id === 'chapter');

    expect(chapter?.description).toContain('un solo capítulo');
    expect(chapter?.description).not.toContain('flechas');
  });

  it('rejects an unknown chapter total instead of inventing a count', () => {
    const chapter = plan(390, { ...CONTEXT, chapterTotal: 0 }).find(
      (step) => step.id === 'chapter'
    );

    expect(chapter?.description).not.toMatch(/de 0|de\s*$/);
    expect(chapter?.description).toContain('Berserk');
  });

  it('resolves breakpoints and placements from width alone', () => {
    expect(resolveTourBreakpoint(767)).toBe('compact');
    expect(resolveTourBreakpoint(768)).toBe('wide');
    expect(resolvePlacement(VIEWER_TOUR_STEPS[2].placement, 767)).toEqual({
      side: 'bottom',
      align: 'center',
    });
  });

  it('keeps every authored step addressable by a unique id', () => {
    const ids = VIEWER_TOUR_STEPS.map((step) => step.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('viewer tour storage', () => {
  it('namespaces the seen flag by tour version', () => {
    expect(tourStorageKey()).toMatch(/viewer-onboarded:v\d+$/);
  });

  it('records and reads the seen flag', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    };

    expect(readTourSeen(storage)).toBe(false);
    markTourSeen(storage);
    expect(readTourSeen(storage)).toBe(true);
  });

  it('treats unavailable storage as not seen', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;

    expect(readTourSeen(throwing)).toBe(false);
    expect(readTourSeen(null)).toBe(false);
    expect(() => markTourSeen(null)).not.toThrow();
  });

  it('swallows storage failures when recording or clearing', () => {
    const throwing = {
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;

    expect(() => markTourSeen(throwing)).not.toThrow();
    expect(() => clearTourSeen(throwing)).not.toThrow();
    expect(() => clearTourSeen(null)).not.toThrow();
  });

  it('clears the seen flag on demand so a reader can be re-prompted', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    };

    markTourSeen(storage);
    expect(readTourSeen(storage)).toBe(true);

    clearTourSeen(storage);
    expect(readTourSeen(storage)).toBe(false);
  });
});

describe('viewer tour driver mapping', () => {
  it('maps done and api finishes to completed and everything else to skipped', () => {
    expect(toExitReason('done')).toBe('completed');
    expect(toExitReason('api')).toBe('completed');
    expect(toExitReason('escape')).toBe('skipped');
    expect(toExitReason('overlay')).toBe('skipped');
    expect(toExitReason(undefined)).toBe('skipped');
  });

  it('ships readable control labels', () => {
    expect(TOUR_LABELS.next).not.toMatch(/next/i);
    expect(TOUR_LABELS.previous).not.toMatch(/prev/i);
    expect(TOUR_LABELS.skip.toLowerCase()).toContain('saltar');
    expect(TOUR_LABELS.done).not.toMatch(/done/i);
    expect(TOUR_LABELS.progress).toContain('{{current}}');
    expect(TOUR_LABELS.progress).toContain('{{total}}');
  });
});
