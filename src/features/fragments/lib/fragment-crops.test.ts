import { describe, expect, it } from 'vitest';
import type { Fragment } from '@/types/fragments';
import {
  cropAspectRatio,
  cropFromDrag,
  cropLabel,
  croppedFragmentPageSvg,
  croppedPageSvg,
  svgDataUri,
} from './fragment-crops';

const CROP = { page: 2, x: 0.1, y: 0.2, width: 0.5, height: 0.4 };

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
  thought: null,
  visibility: 'public',
  crops: [CROP],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('fragment crop helpers', () => {
  it('computes aspect ratio and page labels', () => {
    expect(cropAspectRatio(CROP)).toBeCloseTo((0.5 * 300) / (0.4 * 400));
    expect(cropLabel(CROP)).toBe('Pág. 2');
  });

  it('rewrites the SVG viewBox and intrinsic size for the crop', () => {
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400' />";
    const cropped = croppedPageSvg(svg, CROP);
    expect(cropped).toContain("width='150' height='160'");
    expect(cropped).toContain("viewBox='30 80 150 160'");
  });

  it('renders cropped fragment pages from stored metadata and encodes data URIs', () => {
    const cropped = croppedFragmentPageSvg(FRAGMENT, CROP);
    expect(cropped).toContain('viewBox=');
    expect(cropped).toContain('BK');
    expect(cropped).toContain('PÁG. 2/18');
    expect(svgDataUri('<svg />')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%20%2F%3E');
  });

  it('normalizes drag rectangles, clamps bounds and rejects tiny selections', () => {
    expect(cropFromDrag(0.8, 0.7, 0.2, 0.1)).toEqual({
      x: 0.2,
      y: 0.1,
      width: 0.6,
      height: 0.6,
    });
    expect(cropFromDrag(-0.2, 0.2, 1.4, 1.3)).toEqual({
      x: 0,
      y: 0.2,
      width: 1,
      height: 0.8,
    });
    expect(cropFromDrag(0.5, 0.5, 0.51, 0.51)).toBeNull();
  });
});
