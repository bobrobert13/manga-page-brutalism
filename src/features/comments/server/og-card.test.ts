import { describe, expect, it } from 'vitest';
import { renderCommentCard } from './og-card';

const META = {
  id: 'c1',
  mangaSlug: 'berserk',
  authorName: 'Guts',
  body: 'El eclipse sigue siendo el mejor arco de la obra.',
  deleted: false,
  favoriteChapter: '3',
  createdAt: '2026-01-01T00:00:00.000Z',
};

function pngDimensions(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

describe('renderCommentCard', () => {
  it('renders a 1200x630 PNG with quote, chapter and author', async () => {
    const png = await renderCommentCard({ meta: META, mangaTitle: 'Berserk' });

    expect(Array.from(png.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(pngDimensions(png)).toEqual({ width: 1200, height: 630 });
  });

  it('renders long quotes and fallback author without throwing', async () => {
    const png = await renderCommentCard({
      meta: {
        ...META,
        authorName: '',
        favoriteChapter: null,
        body: 'palabra '.repeat(100),
      },
      mangaTitle: 'Título muy largo '.repeat(8),
    });

    expect(pngDimensions(png)).toEqual({ width: 1200, height: 630 });
  });
});
