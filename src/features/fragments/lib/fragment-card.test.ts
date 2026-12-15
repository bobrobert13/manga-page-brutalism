import { describe, expect, it, vi } from 'vitest';
import type { Fragment } from '@/types/fragments';
import { computeCollageLayout, computeFragmentCardModel, wrapText } from './fragment-card';
import { drawFragmentCard, renderFragmentCardCanvas } from './fragment-card-canvas';

const CROPS = [
  { page: 1, x: 0, y: 0, width: 1, height: 0.4 },
  { page: 2, x: 0, y: 0, width: 0.5, height: 1 },
];

const FRAGMENT: Fragment = {
  id: 'f1',
  author: { id: 'u1', handle: 'guts', name: 'Guts', avatarUrl: null },
  source: {
    mangaSlug: 'berserk',
    mangaTitle: 'Berserk',
    chapterNumber: 374,
    chapterTitle: 'El fin de un viaje',
    coverColor: '1a0a0a',
    coverPattern: 'cross',
    acronym: 'BK',
    pageCount: 18,
  },
  layout: 'vertical',
  thought: 'Una página brutal con mucho texto para envolver en varias líneas.',
  visibility: 'public',
  crops: CROPS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const measure = (text: string) => text.length * 20;
const measure10 = (text: string) => text.length * 10;

function makeCtx() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    drawImage: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: measure(text) })),
  };
}

describe('fragment card layout', () => {
  it('stacks vertical tiles at full width, capping extreme heights and centering', () => {
    const layout = computeCollageLayout(CROPS, 'vertical', 1000);
    expect(layout.tiles[0]).toMatchObject({ x: 0, width: 1000, y: 0 });
    expect(layout.tiles[0].height).toBeCloseTo(533.33, 1);
    expect(layout.tiles[1].y).toBe(layout.tiles[0].height + 12);
    expect(layout.tiles[1].height).toBe(620);
    expect(layout.tiles[1].width).toBeLessThan(1000);
    expect(layout.tiles[1].x).toBeGreaterThan(0);
    expect(layout.height).toBe(layout.tiles[1].y + layout.tiles[1].height);
  });

  it('lays horizontal tiles in one row fitting the inner width with gaps', () => {
    const layout = computeCollageLayout(CROPS, 'horizontal', 1000);
    const total = layout.tiles.reduce((sum, tile) => sum + tile.width, 0);
    expect(total + 12).toBeLessThanOrEqual(1000);
    expect(layout.tiles.every((tile) => tile.height === layout.height)).toBe(true);
    expect(layout.tiles[1].x).toBeGreaterThan(layout.tiles[0].x);
  });

  it('wraps words by measured width and keeps paragraph breaks', () => {
    expect(wrapText('uno dos tres cuatro seis', 80, measure10)).toEqual([
      'uno dos',
      'tres',
      'cuatro',
      'seis',
    ]);
    expect(wrapText('  \n ', 80, measure10)).toEqual([]);
    expect(wrapText('uno\ndos', 100, measure10)).toEqual(['uno', 'dos']);
  });

  it('grows the card with thought lines and truncates long titles', () => {
    const withThought = computeFragmentCardModel(FRAGMENT, measure);
    const without = computeFragmentCardModel({ ...FRAGMENT, thought: null }, measure);
    expect(withThought.height).toBeGreaterThan(without.height);
    expect(withThought.thought?.lines.length).toBeGreaterThan(1);
    expect(without.thought).toBeNull();

    const longTitle = computeFragmentCardModel(
      {
        ...FRAGMENT,
        source: {
          ...FRAGMENT.source,
          mangaTitle: 'Berserk edición especial aniversario',
        },
      },
      measure
    );
    expect(longTitle.title.text.endsWith('…')).toBe(true);

    const shortTitle = computeFragmentCardModel(
      { ...FRAGMENT, source: { ...FRAGMENT.source, mangaTitle: 'BK' } },
      measure
    );
    expect(shortTitle.title.text).toBe('BK — Cap. 374');
  });
});

describe('fragment card canvas', () => {
  it('draws background, header, tiles, thought and footer', () => {
    const ctx = makeCtx();
    const model = computeFragmentCardModel(FRAGMENT, measure);
    drawFragmentCard(
      ctx as unknown as CanvasRenderingContext2D,
      FRAGMENT,
      [null, {} as CanvasImageSource],
      model
    );

    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, model.width, model.height);
    expect(ctx.strokeRect).toHaveBeenCalled();
    expect(ctx.fillText).toHaveBeenCalledWith(
      'FRAGMENTO',
      model.badge.x + model.badge.width / 2,
      model.badge.y + model.badge.height / 2 + 1
    );
    expect(ctx.drawImage).toHaveBeenCalledTimes(1);
    expect(ctx.fillText).toHaveBeenCalledWith('@guts', model.padding, model.footer.y + 6);
  });

  it('renders onto a canvas with a 2d context, and safely no-ops without one', () => {
    const ctx = makeCtx();
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
    } as unknown as HTMLCanvasElement;

    renderFragmentCardCanvas(canvas, FRAGMENT, [null, null]);
    expect(canvas.width).toBe(1080);
    expect(canvas.height).toBeGreaterThan(0);
    expect(ctx.fillText).toHaveBeenCalledWith('FRAGMENTO', expect.any(Number), expect.any(Number));
    expect(ctx.drawImage).not.toHaveBeenCalled();

    const noContext = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => null),
    } as unknown as HTMLCanvasElement;
    expect(renderFragmentCardCanvas(noContext, FRAGMENT, [])).toBe(noContext);
  });
});
