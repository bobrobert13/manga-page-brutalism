import { describe, expect, it, vi } from 'vitest';
import type { DriverHook, HookOpts } from 'driver.js';
import { toDriveSteps, toExitReason } from './tour.driver';
import type { ViewerTourPlanItem } from './tour.types';

const PLAN: ViewerTourPlanItem[] = [
  {
    id: 'chapter',
    title: 'Capítulo y progreso',
    description: 'Berserk · Capítulo 374.',
    element: '[data-tour="chapter"]',
    side: 'bottom',
    align: 'center',
    mode: null,
    openSettings: false,
  },
  {
    id: 'page',
    title: 'Modo Página',
    description: 'Tocá la mitad derecha.',
    element: null,
    side: 'right',
    align: 'center',
    mode: 'page',
    openSettings: false,
  },
];

describe('toDriveSteps', () => {
  it('maps plan copy, placement and anchors onto driver steps', () => {
    const steps = toDriveSteps(PLAN, () => undefined);

    expect(steps[0]).toMatchObject({
      element: '[data-tour="chapter"]',
      popover: {
        title: 'Capítulo y progreso',
        description: 'Berserk · Capítulo 374.',
        side: 'bottom',
        align: 'center',
        popoverClass: 'vp-tour-popover',
      },
    });
  });

  it('leaves the stage steps anchored to the centered popover', () => {
    const steps = toDriveSteps(PLAN, () => undefined);

    expect(steps[1].element).toBeUndefined();
    expect(steps[1].popover?.side).toBe('right');
  });

  it('reports the index and item when a step is highlighted', () => {
    const onEnter = vi.fn();
    const steps = toDriveSteps(PLAN, onEnter);
    const onHighlighted = steps[1].onHighlighted as DriverHook;

    onHighlighted(undefined, steps[1], { index: 1 } as unknown as HookOpts);

    expect(onEnter).toHaveBeenCalledWith(1, PLAN[1]);
  });
});

describe('toExitReason', () => {
  it('treats a finished or api-closed tour as completed', () => {
    expect(toExitReason('done')).toBe('completed');
    expect(toExitReason('api')).toBe('completed');
  });

  it('treats every user-initiated dismissal as skipped', () => {
    expect(toExitReason('escape')).toBe('skipped');
    expect(toExitReason('overlay')).toBe('skipped');
    expect(toExitReason('close')).toBe('skipped');
    expect(toExitReason(undefined)).toBe('skipped');
  });
});
