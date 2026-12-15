import type { Fragment } from '@/types/fragments';
import { CARD_COLORS, computeFragmentCardModel, type FragmentCardModel } from './fragment-card';

export type CardImage = CanvasImageSource | null;

function normalizeColor(value: string): string {
  return value.startsWith('#') ? value : `#${value}`;
}

/**
 * Dibuja la tarjeta en un contexto 2D. Las imágenes se reciben ya cargadas
 * (una por recorte, o null para dibujar un fondo con el color de portada).
 */
export function drawFragmentCard(
  ctx: CanvasRenderingContext2D,
  fragment: Fragment,
  images: readonly CardImage[],
  model: FragmentCardModel
): void {
  ctx.fillStyle = CARD_COLORS.paper;
  ctx.fillRect(0, 0, model.width, model.height);

  const border = model.border;
  ctx.strokeStyle = CARD_COLORS.ink;
  ctx.lineWidth = border;
  ctx.strokeRect(border / 2, border / 2, model.width - border, model.height - border);

  const { badge } = model;
  ctx.fillStyle = CARD_COLORS.yellow;
  ctx.fillRect(badge.x, badge.y, badge.width, badge.height);
  ctx.strokeStyle = CARD_COLORS.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(badge.x, badge.y, badge.width, badge.height);
  ctx.fillStyle = CARD_COLORS.ink;
  ctx.font = '400 26px "Archivo Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FRAGMENTO', badge.x + badge.width / 2, badge.y + badge.height / 2 + 1);

  ctx.textAlign = 'left';
  ctx.font = '700 22px "Space Mono", monospace';
  ctx.fillText(model.title.text, model.title.x, model.title.y);

  const cover = normalizeColor(fragment.source.coverColor);
  for (const tile of model.collage.tiles) {
    const x = model.collage.x + tile.x;
    const y = model.collage.y + tile.y;
    ctx.fillStyle = cover;
    ctx.fillRect(x, y, tile.width, tile.height);
    const image = images[tile.cropIndex];
    if (image) ctx.drawImage(image, x, y, tile.width, tile.height);
    ctx.strokeStyle = CARD_COLORS.ink;
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, tile.width, tile.height);
  }

  if (model.thought) {
    ctx.fillStyle = CARD_COLORS.ink;
    ctx.font = '400 26px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    model.thought.lines.forEach((line, index) => {
      ctx.fillText(line, model.thought!.x, model.thought!.y + index * model.thought!.lineHeight);
    });
  }

  ctx.fillStyle = CARD_COLORS.red;
  ctx.fillRect(model.padding, model.footer.y - 18, model.innerWidth, 4);

  ctx.fillStyle = CARD_COLORS.ink;
  ctx.font = '700 20px "Space Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(model.footer.handle, model.padding, model.footer.y + 6);
  ctx.textAlign = 'right';
  ctx.fillText(model.footer.site, model.padding + model.innerWidth, model.footer.y + 6);
}

/** Calcula el modelo y dibuja usando la medición real del contexto. */
export function renderFragmentCardCanvas(
  canvas: HTMLCanvasElement,
  fragment: Fragment,
  images: readonly CardImage[]
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.font = '400 26px "Space Mono", monospace';
  const model = computeFragmentCardModel(fragment, (text) => ctx.measureText(text).width);
  canvas.width = model.width;
  canvas.height = model.height;
  drawFragmentCard(ctx, fragment, images, model);
  return canvas;
}
