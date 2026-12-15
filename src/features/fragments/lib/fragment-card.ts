import { FRAGMENTS_CONFIG, type FragmentLayout } from '@/config/index.config';
import type { Fragment, FragmentCrop } from '@/types/fragments';
import { cropAspectRatio } from './fragment-crops';

export const CARD_COLORS = {
  paper: '#f2ede4',
  ink: '#0a0a0a',
  red: '#e63946',
  yellow: '#ffb703',
} as const;

export interface CardRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CardTile extends CardRect {
  cropIndex: number;
}

export interface CollageLayout {
  width: number;
  height: number;
  tiles: CardTile[];
}

export interface FragmentCardModel {
  width: number;
  height: number;
  padding: number;
  innerWidth: number;
  border: number;
  badge: CardRect;
  title: { text: string; x: number; y: number };
  collage: CollageLayout & { x: number; y: number };
  thought: { lines: string[]; x: number; y: number; lineHeight: number } | null;
  footer: { y: number; handle: string; site: string };
}

export type MeasureText = (text: string) => number;

const PADDING = FRAGMENTS_CONFIG.exportPadding;
const BORDER = 10;
const HEADER_HEIGHT = 56;
const HEADER_GAP = 18;
const THOUGHT_SIZE = 26;
const THOUGHT_LINE_HEIGHT = 38;
const FOOTER_HEIGHT = 40;

export function computeCollageLayout(
  crops: readonly FragmentCrop[],
  layout: FragmentLayout,
  innerWidth: number
): CollageLayout {
  const gap = FRAGMENTS_CONFIG.exportGap;
  const maxTileHeight = FRAGMENTS_CONFIG.exportMaxTileHeight;
  const aspects = crops.map((crop) => Math.max(0.05, cropAspectRatio(crop)));
  const tiles: CardTile[] = [];

  if (layout === 'horizontal') {
    const totalAspect = aspects.reduce((sum, aspect) => sum + aspect, 0);
    const available = Math.max(1, innerWidth - gap * (aspects.length - 1));
    const commonHeight = Math.min(maxTileHeight, available / totalAspect);
    const widths = aspects.map((aspect) => commonHeight * aspect);
    const totalWidth = widths.reduce((sum, width) => sum + width, 0) + gap * (aspects.length - 1);
    let cursor = (innerWidth - totalWidth) / 2;
    aspects.forEach((_, index) => {
      tiles.push({
        cropIndex: index,
        x: cursor,
        y: 0,
        width: widths[index],
        height: commonHeight,
      });
      cursor += widths[index] + gap;
    });
    return { width: innerWidth, height: commonHeight, tiles };
  }

  let cursor = 0;
  aspects.forEach((aspect, index) => {
    const naturalHeight = innerWidth / aspect;
    const height = Math.min(maxTileHeight, naturalHeight);
    const width = height === naturalHeight ? innerWidth : height * aspect;
    tiles.push({
      cropIndex: index,
      x: (innerWidth - width) / 2,
      y: cursor,
      width,
      height,
    });
    cursor += height + (index < aspects.length - 1 ? gap : 0);
  });
  return { width: innerWidth, height: cursor, tiles };
}

export function wrapText(text: string, maxWidth: number, measure: MeasureText): string[] {
  const lines: string[] = [];
  for (const paragraph of text.trim().split(/\n+/)) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = '';
    for (const word of words) {
      const candidate = current.length === 0 ? word : `${current} ${word}`;
      if (current.length === 0 || measure(candidate) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current.length > 0) lines.push(current);
  }
  return lines;
}

function truncateToWidth(text: string, maxWidth: number, measure: MeasureText): string {
  if (measure(text) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && measure(`${cut}…`) > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
}

export function computeFragmentCardModel(
  fragment: Fragment,
  measureText: MeasureText
): FragmentCardModel {
  const width = FRAGMENTS_CONFIG.exportWidth;
  const innerWidth = width - PADDING * 2;
  const badge: CardRect = { x: PADDING, y: PADDING, width: 190, height: 44 };
  const titleText = truncateToWidth(
    `${fragment.source.mangaTitle} — Cap. ${fragment.source.chapterNumber}`,
    innerWidth - badge.width - 16,
    measureText
  );
  const headerY = PADDING;
  const collageY = headerY + HEADER_HEIGHT + HEADER_GAP;
  const collage = computeCollageLayout(fragment.crops, fragment.layout, innerWidth);
  let cursorY = collageY + collage.height;

  let thought: FragmentCardModel['thought'] = null;
  if (fragment.thought) {
    cursorY += 20;
    const lines = wrapText(`“${fragment.thought}”`, innerWidth, measureText);
    thought = {
      lines,
      x: PADDING,
      y: cursorY,
      lineHeight: THOUGHT_LINE_HEIGHT,
    };
    cursorY += lines.length * THOUGHT_LINE_HEIGHT;
  }

  cursorY += 20;
  const footerY = cursorY;
  const height = footerY + FOOTER_HEIGHT + PADDING;

  return {
    width,
    height,
    padding: PADDING,
    innerWidth,
    border: BORDER,
    badge,
    title: {
      text: titleText,
      x: badge.x + badge.width + 16,
      y: badge.y + badge.height / 2,
    },
    collage: { ...collage, x: PADDING, y: collageY },
    thought,
    footer: {
      y: footerY + FOOTER_HEIGHT / 2,
      handle: `@${fragment.author.handle}`,
      site: 'INK/PXL',
    },
  };
}

export { THOUGHT_SIZE, FOOTER_HEIGHT, HEADER_HEIGHT };
