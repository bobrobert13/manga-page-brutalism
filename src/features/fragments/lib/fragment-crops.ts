import { FRAGMENTS_CONFIG } from '@/config/index.config';
import { pageSvg } from '@/lib/page-placeholder';
import type { Fragment, FragmentCrop } from '@/types/fragments';

/** Dimensiones lógicas del SVG de página generado por `pageSvg`. */
export const PAGE_SVG_WIDTH = 300;
export const PAGE_SVG_HEIGHT = 400;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Aspecto visual (ancho / alto) de un recorte sobre la página 300×400. */
export function cropAspectRatio(crop: FragmentCrop): number {
  return (crop.width * PAGE_SVG_WIDTH) / (crop.height * PAGE_SVG_HEIGHT);
}

/** Etiqueta corta para la bandeja de recortes. */
export function cropLabel(crop: FragmentCrop): string {
  return `Pág. ${crop.page}`;
}

/**
 * Recorta el SVG de una página cambiando su viewBox y fijando dimensiones
 * intrínsecas, para que funcione igual en <img>, canvas y tarjetas OG.
 */
export function croppedPageSvg(svgContent: string, crop: FragmentCrop): string {
  const x = round(crop.x * PAGE_SVG_WIDTH);
  const y = round(crop.y * PAGE_SVG_HEIGHT);
  const width = round(crop.width * PAGE_SVG_WIDTH);
  const height = round(crop.height * PAGE_SVG_HEIGHT);
  return svgContent
    .replace('<svg ', `<svg width='${width}' height='${height}' `)
    .replace("viewBox='0 0 300 400'", `viewBox='${x} ${y} ${width} ${height}'`);
}

/** Genera el SVG completo de una página del fragmento con los metadatos guardados. */
export function fragmentPageSvg(fragment: Fragment, pageNumber: number): string {
  const { source } = fragment;
  return pageSvg({
    coverColor: source.coverColor,
    coverPattern: source.coverPattern,
    acronym: source.acronym,
    index: pageNumber,
    total: source.pageCount,
    chapterTitle: `${source.mangaTitle} — ${source.chapterTitle}`,
  });
}

/** SVG recortado listo para usar como imagen del recorte indicado. */
export function croppedFragmentPageSvg(fragment: Fragment, crop: FragmentCrop): string {
  return croppedPageSvg(fragmentPageSvg(fragment, crop.page), crop);
}

/** Data URI para cargar el SVG recortado en Image/canvas/Satori. */
export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Normaliza un arrastre (esquinas en 0..1) y descarta selecciones mínimas. */
export function cropFromDrag(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  minSize = FRAGMENTS_CONFIG.minCropSize
): NormalizedRect | null {
  const x1 = Math.min(1, Math.max(0, Math.min(startX, endX)));
  const y1 = Math.min(1, Math.max(0, Math.min(startY, endY)));
  const x2 = Math.min(1, Math.max(0, Math.max(startX, endX)));
  const y2 = Math.min(1, Math.max(0, Math.max(startY, endY)));
  const width = round(x2 - x1);
  const height = round(y2 - y1);
  if (width < minSize || height < minSize) return null;
  return {
    x: round(x1),
    y: round(y1),
    width,
    height,
  };
}
