import { describe, expect, it } from 'vitest';
import { LIBRARY_CONFIG, LIBRARY_SHELF } from './library.config';

describe('library config', () => {
  it('keeps the shelf labels stable for the endpoint and the UI copy', () => {
    expect(LIBRARY_SHELF).toEqual({
      reading: 'En curso',
      saved: 'Guardados',
      paused: 'En pausa',
      completed: 'Completados',
    });
  });

  it('bounds the continuation shelf so the dashboard stays a summary', () => {
    expect(LIBRARY_CONFIG.continuationLimit).toBeGreaterThan(0);
    expect(LIBRARY_CONFIG.continuationLimit).toBeLessThanOrEqual(5);
  });

  it('defines a positive window for recent readings', () => {
    expect(LIBRARY_CONFIG.recentWindowHours).toBeGreaterThan(0);
  });
});
