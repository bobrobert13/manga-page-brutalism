import { describe, expect, it } from 'vitest';
import { testFragmentInput } from '../../../../tests/fixtures/fragments';
import type { Fragment } from '@/types/fragments';
import { renderFragmentOgCard } from './og-card';

function fragment(overrides: Partial<Fragment> = {}): Fragment {
  const input = testFragmentInput();
  return {
    id: 'f1',
    author: input.actor,
    source: input.source,
    layout: input.layout,
    thought: input.thought,
    visibility: input.visibility,
    crops: input.crops,
    createdAt: new Date(input.now).toISOString(),
    updatedAt: new Date(input.now).toISOString(),
    ...overrides,
  };
}

function pngDimensions(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

describe('renderFragmentOgCard', () => {
  it('renders a 1200x630 PNG with crops, thought and author', async () => {
    const png = await renderFragmentOgCard(fragment());
    expect(Array.from(png.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(pngDimensions(png)).toEqual({ width: 1200, height: 630 });
  });

  it('supports horizontal collages, no thought and long text', async () => {
    const png = await renderFragmentOgCard(
      fragment({
        layout: 'horizontal',
        thought: null,
        crops: [
          { page: 1, x: 0, y: 0, width: 1, height: 1 },
          { page: 2, x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
        ],
      })
    );
    expect(pngDimensions(png)).toEqual({ width: 1200, height: 630 });

    const pngLong = await renderFragmentOgCard(
      fragment({
        thought: 'palabra '.repeat(80),
        source: {
          ...fragment().source,
          mangaTitle: 'Título extremadamente largo '.repeat(8),
        },
      })
    );
    expect(pngDimensions(pngLong)).toEqual({ width: 1200, height: 630 });
  });
});
