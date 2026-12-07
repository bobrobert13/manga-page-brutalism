import { describe, expect, it } from 'vitest';
import { READING_MODE, STORAGE_KEYS, VIEWER_CONFIG } from './viewer.config';

describe('viewer config', () => {
  it('keeps cascade as the default reading mode', () => {
    expect(VIEWER_CONFIG.defaultMode).toBe(READING_MODE.cascade);
  });

  it('keeps stable reading mode literals for persisted progress', () => {
    expect(READING_MODE).toEqual({ cascade: 'cascade', page: 'page', slider: 'slider' });
    expect(VIEWER_CONFIG.cascadeMaxWidthPx).toBe(880);
  });

  it('keeps the storage key prefixes stable for saved progress', () => {
    expect(STORAGE_KEYS.viewerPrefix).toBe('inkpxl-viewer');
    expect(STORAGE_KEYS.viewerOnboarded).toBe('inkpxl-viewer-onboarded');
  });

  it('bounds the cascade column to a readable width', () => {
    expect(VIEWER_CONFIG.cascadeMaxWidthPx).toBe(880);
  });

  it('keeps the fullscreen chrome idle time stable', () => {
    expect(VIEWER_CONFIG.chromeIdleMs).toBe(3_000);
  });
});
