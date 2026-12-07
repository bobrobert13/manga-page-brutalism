import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Driver } from 'driver.js';

const driveFn = vi.fn();
const moveToFn = vi.fn();
const setStepsFn = vi.fn();
const destroyFn = vi.fn();
const getActiveIndexFn = vi.fn<() => number | undefined>(() => 0);
const isActiveFn = vi.fn(() => true);

const driverFactory = vi.fn((_config: unknown) => {
  const instance = {
    drive: driveFn,
    moveTo: moveToFn,
    setSteps: setStepsFn,
    destroy: destroyFn,
    getActiveIndex: getActiveIndexFn,
    isActive: isActiveFn,
  };
  return instance as unknown as Driver;
});

vi.mock('driver.js', () => ({ driver: (config: unknown) => driverFactory(config) }));
vi.mock('driver.js/dist/driver.css', () => ({}));

const { createDriverTourEngine, toDriveSteps } = await import('./tour.driver');

describe('createDriverTourEngine', () => {
  beforeEach(() => {
    driverFactory.mockClear();
    driveFn.mockClear();
    moveToFn.mockClear();
    setStepsFn.mockClear();
    destroyFn.mockClear();
    getActiveIndexFn.mockReturnValue(0);
    isActiveFn.mockReturnValue(true);
  });

  it('starts driver with the brutalist popover contract', () => {
    const engine = createDriverTourEngine();

    engine.start([], vi.fn());

    expect(driverFactory).toHaveBeenCalledOnce();
    const config = driverFactory.mock.calls[0][0] as Record<string, unknown>;
    expect(config.popoverClass).toBe('vp-tour-popover');
    expect(config.showButtons).toEqual(['next', 'previous', 'close']);
    expect(config.showProgress).toBe(true);
    expect(config.allowKeyboardControl).toBe(true);
    expect(driveFn).toHaveBeenCalledOnce();
  });

  it('reports an exit once and forgets the listener', () => {
    const engine = createDriverTourEngine();
    const onExit = vi.fn();
    engine.start([], onExit);

    engine.finish('skipped');
    engine.finish('skipped');

    expect(onExit).toHaveBeenCalledOnce();
    expect(onExit).toHaveBeenCalledWith('skipped');
    expect(destroyFn).toHaveBeenCalledOnce();
  });

  it('needs no live instance to finish or replace steps', () => {
    const engine = createDriverTourEngine();

    expect(() => engine.finish('completed')).not.toThrow();
    expect(() => engine.replaceSteps([])).not.toThrow();
    expect(() => engine.destroy()).not.toThrow();
    expect(() => engine.moveTo(2)).not.toThrow();
    expect(engine.isActive()).toBe(false);
  });

  it('keeps the active index when replacing steps', () => {
    const engine = createDriverTourEngine();
    engine.start([], vi.fn());
    getActiveIndexFn.mockReturnValue(3);

    engine.replaceSteps([{ popover: { title: 'a' } }, { popover: { title: 'b' } }]);

    expect(setStepsFn).toHaveBeenCalledOnce();
    expect(moveToFn).toHaveBeenCalledWith(1);
  });

  it('clamps the active index when the new plan is shorter', () => {
    const engine = createDriverTourEngine();
    engine.start([], vi.fn());
    getActiveIndexFn.mockReturnValue(undefined);

    engine.replaceSteps([{ popover: { title: 'solo' } }]);

    expect(moveToFn).toHaveBeenCalledWith(0);
  });

  it('tears down the previous instance before starting again', () => {
    const engine = createDriverTourEngine();
    engine.start([], vi.fn());
    engine.start([], vi.fn());

    expect(destroyFn).toHaveBeenCalledOnce();
    expect(driverFactory).toHaveBeenCalledTimes(2);
  });

  it('labels the skip control and marks the popover as modal', () => {
    const engine = createDriverTourEngine();
    engine.start([], vi.fn());
    const config = driverFactory.mock.calls[0][0] as {
      onPopoverRender: (popover: unknown) => void;
    };
    const popover = {
      closeButton: { textContent: '×', title: '' },
      wrapper: {
        attrs: {} as Record<string, string>,
        setAttribute(key: string, value: string) {
          this.attrs[key] = value;
        },
      },
    };

    config.onPopoverRender(popover);

    expect(popover.closeButton.textContent).toBe('Saltar tour');
    expect(popover.wrapper.attrs['aria-modal']).toBe('true');
    expect(popover.wrapper.attrs['aria-label']).toContain('Tour');
  });

  it('maps a driver destroy reason onto the tour exit vocabulary', () => {
    const engine = createDriverTourEngine();
    const onExit = vi.fn();
    engine.start([], onExit);
    const config = driverFactory.mock.calls[0][0] as {
      onDestroyed: (el: undefined, step: unknown, opts: { reason: string }) => void;
    };

    config.onDestroyed(undefined, {}, { reason: 'done' });

    expect(onExit).toHaveBeenCalledWith('completed');
  });
});

describe('toDriveSteps hook wiring', () => {
  it('calls onEnter with the real index when a step highlights', () => {
    const onEnter = vi.fn();
    const steps = toDriveSteps(
      [
        {
          id: 'close',
          title: 'Cerrar',
          description: 'Volvé al detalle.',
          element: '[data-tour="close"]',
          side: 'bottom',
          align: 'end',
          mode: null,
          openSettings: false,
        },
      ],
      onEnter
    );

    steps[0].onHighlighted?.(
      undefined,
      steps[0],
      {} as unknown as Parameters<NonNullable<(typeof steps)[number]['onHighlighted']>>[2]
    );

    expect(onEnter).toHaveBeenCalledWith(0, expect.objectContaining({ id: 'close' }));
  });
});
