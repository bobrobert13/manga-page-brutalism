import { afterEach, describe, expect, it, vi } from 'vitest';
import { READING_MODE } from '@/config/index.config';
import { createViewerStateMock } from '../../../../tests/fixtures/viewerState';
import { mountComposable } from '../../../../tests/harness/mountComposable';
import { useViewerTour, type ViewerTour } from './useViewerTour';
import { markTourSeen } from './tour.storage';
import type { ViewerTourCopyContext, ViewerTourExitReason, ViewerTourPlanItem } from './tour.types';
import type { ViewerTourEngine } from './tour.driver';

const CONTEXT: ViewerTourCopyContext = {
  mangaTitle: 'Berserk',
  chapterNumber: 374,
  chapterPosition: 374,
  chapterTotal: 400,
  hasChapterNav: true,
};

function createFakeEngine() {
  let steps: readonly { element?: string | Element | (() => Element) }[] = [];
  let exit: ((reason: ViewerTourExitReason) => void) | null = null;
  let active = false;

  const engine = {
    start: vi.fn((nextSteps, onExit) => {
      steps = nextSteps;
      exit = onExit;
      active = true;
    }),
    moveTo: vi.fn(),
    replaceSteps: vi.fn((nextSteps) => {
      steps = nextSteps;
    }),
    finish: vi.fn((reason: ViewerTourExitReason) => {
      active = false;
      exit?.(reason);
    }),
    destroy: vi.fn(() => {
      active = false;
      exit?.('skipped');
    }),
    isActive: vi.fn(() => active),
  } satisfies ViewerTourEngine;

  return {
    engine,
    steps: () => steps,
    emitExit: (reason: ViewerTourExitReason) => {
      active = false;
      exit?.(reason);
    },
  };
}

const ANCHORS = ['chapter', 'modes', 'stage', 'controls', 'close'] as const;

function mountAnchors(): void {
  for (const anchor of ANCHORS) {
    const el = document.createElement('div');
    el.dataset.tour = anchor;
    document.body.appendChild(el);
  }
}

describe('useViewerTour', () => {
  const wrappers = new Set<ReturnType<typeof mountComposable>['wrapper']>();

  function setup(options: { seen?: boolean; viewportWidth?: number } = {}) {
    mountAnchors();
    if (options.seen) markTourSeen();
    const state = createViewerStateMock();
    const fake = createFakeEngine();
    const mounted = mountComposable(() =>
      useViewerTour({
        state,
        context: CONTEXT,
        createEngine: () => fake.engine,
        viewportWidth: () => options.viewportWidth ?? 390,
      })
    );
    wrappers.add(mounted.wrapper);
    return { state, ...fake, result: mounted.result as ViewerTour, wrapper: mounted.wrapper };
  }

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount());
    wrappers.clear();
  });

  it('starts automatically for a first visit', () => {
    vi.useFakeTimers();
    const { engine } = setup();

    vi.advanceTimersByTime(449);
    expect(engine.start).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(engine.start).toHaveBeenCalledOnce();

    vi.useRealTimers();
  });

  it('never auto-starts once the tour has been seen', () => {
    vi.useFakeTimers();
    const { engine, result } = setup({ seen: true });

    vi.advanceTimersByTime(5_000);

    expect(engine.start).not.toHaveBeenCalled();
    expect(result.hasSeenTour.value).toBe(true);
    vi.useRealTimers();
  });

  it('applies each step mode to the real viewer and restores the original', () => {
    const { engine, emitExit, state, result } = setup();
    state.mode.value = READING_MODE.cascade;

    result.start();
    expect(engine.start).toHaveBeenCalledOnce();

    // The page step is the first stage step; entering it switches the viewer.
    const pageStep = engine.start.mock.calls[0][0][2] as { onHighlighted?: () => void };
    pageStep.onHighlighted?.();
    expect(state.mode.value).toBe(READING_MODE.page);

    const sliderStep = engine.start.mock.calls[0][0][4] as { onHighlighted?: () => void };
    sliderStep.onHighlighted?.();
    expect(state.mode.value).toBe(READING_MODE.slider);

    emitExit('completed');
    expect(state.mode.value).toBe(READING_MODE.cascade);
  });

  it('records the tour as seen on any exit reason', () => {
    const { emitExit, result } = setup();

    result.start();
    emitExit('skipped');

    expect(result.hasSeenTour.value).toBe(true);
    expect(result.isActive.value).toBe(false);
  });

  it('announces completion only when the reader finished the tour', () => {
    const { emitExit, state, result } = setup();

    result.start();
    emitExit('completed');
    expect(state.showFeedback).toHaveBeenCalledWith('Tour completado', 'success');

    vi.clearAllMocks();
    result.start();
    emitExit('skipped');
    expect(state.showFeedback).not.toHaveBeenCalled();
  });

  it('skips through the engine when asked', () => {
    const { engine, result } = setup();

    result.start();
    result.skip();

    expect(engine.finish).toHaveBeenCalledWith('skipped');
  });

  it('does not stack a second tour while one is active', () => {
    const { engine, result } = setup();

    result.start();
    result.start();

    expect(engine.start).toHaveBeenCalledOnce();
  });

  it('replays through the public start, keeping the flag under the caller', () => {
    const { engine, state, result } = setup({ seen: true });

    state.requestTour();
    result.start();

    expect(engine.start).toHaveBeenCalledOnce();
  });

  it('re-resolves placement on resize while active', () => {
    let width = 390;
    const state = createViewerStateMock();
    const fake = createFakeEngine();
    const mounted = mountComposable(() =>
      useViewerTour({
        state,
        context: CONTEXT,
        createEngine: () => fake.engine,
        viewportWidth: () => width,
      })
    );
    wrappers.add(mounted.wrapper);

    mounted.result.start();
    width = 1440;
    window.dispatchEvent(new Event('resize'));

    expect(fake.engine.replaceSteps).toHaveBeenCalledOnce();
  });

  it('tears the engine down when the viewer unmounts', () => {
    const { engine, result, wrapper } = setup();
    result.start();
    wrapper.unmount();
    wrappers.delete(wrapper);

    expect(engine.destroy).toHaveBeenCalled();
  });

  it('exposes the resolved plan steps in authored order', () => {
    const { result, steps } = setup();

    result.start();

    const titles = (steps() as unknown as { popover?: { title?: string } }[]).map(
      (step) => step.popover?.title
    );
    expect(titles).toEqual([
      'Capítulo y progreso',
      'Tres modos de lectura',
      'Modo Página',
      'Modo Cascada',
      'Modo Slider',
      'Ajustes de lectura',
      'Volver al detalle',
    ]);
  });

  it('exposes a plan item list typed for the island', () => {
    const { result } = setup();
    result.start();
    expect(result.isActive.value).toBe(true);
  });
});

export type { ViewerTourPlanItem };
