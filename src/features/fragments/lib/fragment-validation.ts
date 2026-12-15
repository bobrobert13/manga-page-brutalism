import {
  FRAGMENTS_CONFIG,
  FRAGMENT_LAYOUTS,
  FRAGMENT_VISIBILITIES,
  type FragmentLayout,
  type FragmentVisibility,
} from '@/config/index.config';
import type { FragmentCrop, FragmentDraft } from '@/types/fragments';

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; message: string };

const EPSILON = 1e-6;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isFragmentLayout(value: unknown): value is FragmentLayout {
  return typeof value === 'string' && FRAGMENT_LAYOUTS.includes(value as FragmentLayout);
}

export function isFragmentVisibility(value: unknown): value is FragmentVisibility {
  return typeof value === 'string' && FRAGMENT_VISIBILITIES.includes(value as FragmentVisibility);
}

/** Texto vacío o solo espacios equivale a no tener pensamiento. */
export function normalizeThought(value: unknown): ValidationResult<string | null> {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false, message: 'El pensamiento no es válido.' };
  const thought = value.trim();
  if (thought.length === 0) return { ok: true, value: null };
  if (thought.length > FRAGMENTS_CONFIG.maxThoughtLength) {
    return {
      ok: false,
      message: `El pensamiento puede tener hasta ${FRAGMENTS_CONFIG.maxThoughtLength} caracteres.`,
    };
  }
  return { ok: true, value: thought };
}

export function validateCrop(value: unknown, pageCount?: number): ValidationResult<FragmentCrop> {
  if (typeof value !== 'object' || value === null) {
    return { ok: false, message: 'El recorte no es válido.' };
  }
  const raw = value as Record<string, unknown>;
  const { page, x, y, width, height } = raw;
  if (!Number.isInteger(page) || (page as number) < 1) {
    return { ok: false, message: 'La página del recorte no es válida.' };
  }
  if (pageCount !== undefined && (page as number) > pageCount) {
    return { ok: false, message: 'La página del recorte no existe en el capítulo.' };
  }
  if (
    !isFiniteNumber(x) ||
    !isFiniteNumber(y) ||
    !isFiniteNumber(width) ||
    !isFiniteNumber(height)
  ) {
    return { ok: false, message: 'Las coordenadas del recorte no son válidas.' };
  }
  if (
    x < 0 ||
    y < 0 ||
    width < FRAGMENTS_CONFIG.minCropSize ||
    height < FRAGMENTS_CONFIG.minCropSize ||
    x + width > 1 + EPSILON ||
    y + height > 1 + EPSILON
  ) {
    return { ok: false, message: 'El recorte se sale de la página o es demasiado pequeño.' };
  }
  return {
    ok: true,
    value: {
      page: page as number,
      x,
      y,
      width,
      height,
    },
  };
}

export function validateCrops(
  value: unknown,
  pageCount?: number
): ValidationResult<FragmentCrop[]> {
  if (!Array.isArray(value) || value.length === 0) {
    return { ok: false, message: 'Agregá al menos un recorte para guardar el fragmento.' };
  }
  if (value.length > FRAGMENTS_CONFIG.maxTiles) {
    return {
      ok: false,
      message: `Un fragmento puede tener hasta ${FRAGMENTS_CONFIG.maxTiles} recortes.`,
    };
  }
  const crops: FragmentCrop[] = [];
  for (const item of value) {
    const result = validateCrop(item, pageCount);
    if (!result.ok) return result;
    crops.push(result.value);
  }
  return { ok: true, value: crops };
}

export interface DraftValidationContext {
  pageCount: number;
  chapterNumbers?: readonly string[];
}

export function validateFragmentDraft(
  input: Record<string, unknown>,
  context: DraftValidationContext
): ValidationResult<FragmentDraft> {
  const mangaSlug = typeof input.mangaSlug === 'string' ? input.mangaSlug.trim() : '';
  if (!mangaSlug) return { ok: false, message: 'Falta indicar el manga.' };

  const chapterNumber = input.chapterNumber;
  if (!Number.isInteger(chapterNumber) || (chapterNumber as number) < 1) {
    return { ok: false, message: 'Falta indicar el capítulo.' };
  }
  if (
    context.chapterNumbers &&
    !context.chapterNumbers.some((number) => Number(number) === chapterNumber)
  ) {
    return { ok: false, message: 'No encontramos ese capítulo.' };
  }

  if (!isFragmentLayout(input.layout)) {
    return { ok: false, message: 'El layout del fragmento no es válido.' };
  }

  const visibility = input.visibility ?? FRAGMENTS_CONFIG.defaultVisibility;
  if (!isFragmentVisibility(visibility)) {
    return { ok: false, message: 'La visibilidad del fragmento no es válida.' };
  }

  const thought = normalizeThought(input.thought);
  if (!thought.ok) return thought;

  const crops = validateCrops(input.crops, context.pageCount);
  if (!crops.ok) return crops;

  return {
    ok: true,
    value: {
      mangaSlug,
      chapterNumber: chapterNumber as number,
      layout: input.layout,
      thought: thought.value,
      visibility,
      crops: crops.value,
    },
  };
}
