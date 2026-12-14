import {
  COMMENTS_CONFIG,
  COMMENT_REACTIONS,
  COMMENT_SORTS,
  type COMMENT_REACTIONS as ReactionTuple,
} from '@/config/index.config';
import type { CommentReactionType, CommentSort } from '@/types/comments';

/** Cuenta caracteres visibles: un emoji compuesto vale por su grafema simple. */
export function countCharacters(value: string): number {
  return Array.from(value).length;
}

/** Normaliza saltos de línea y espacios de borde sin colapsar párrafos. */
export function normalizeCommentBody(value: string): string {
  return value.replace(/\r\n?/g, '\n').trim();
}

export function truncateText(value: string, max: number): string {
  const chars = Array.from(value);
  if (chars.length <= max) return value;
  return `${chars
    .slice(0, Math.max(0, max - 1))
    .join('')
    .trimEnd()}…`;
}

export function isReactionType(value: unknown): value is CommentReactionType {
  return typeof value === 'string' && (COMMENT_REACTIONS as readonly string[]).includes(value);
}

export function parseCommentSort(value: unknown): CommentSort {
  return typeof value === 'string' && (COMMENT_SORTS as readonly string[]).includes(value)
    ? (value as CommentSort)
    : 'top';
}

export function parsePage(value: unknown): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

export interface CommentDraft {
  body: string;
  favoriteChapter?: string | null;
}

export interface CommentValidationOptions {
  /** Capítulos válidos del manga; vacío omite la comprobación de pertenencia. */
  chapterNumbers?: readonly string[];
}

export type CommentValidationResult =
  | { ok: true; value: { body: string; favoriteChapter: string | null } }
  | { ok: false; message: string };

export function validateCommentDraft(
  draft: CommentDraft,
  options: CommentValidationOptions = {}
): CommentValidationResult {
  const body = normalizeCommentBody(draft.body);
  const length = countCharacters(body);

  if (length === 0) {
    return { ok: false, message: 'Escribí un comentario antes de enviarlo.' };
  }

  if (length > COMMENTS_CONFIG.maxLength) {
    return {
      ok: false,
      message: `El comentario no puede superar los ${COMMENTS_CONFIG.maxLength} caracteres.`,
    };
  }

  const rawChapter = draft.favoriteChapter?.trim() ?? '';
  const favoriteChapter = rawChapter.length > 0 ? rawChapter : null;

  if (
    favoriteChapter !== null &&
    options.chapterNumbers &&
    options.chapterNumbers.length > 0 &&
    !options.chapterNumbers.includes(favoriteChapter)
  ) {
    return { ok: false, message: 'Ese capítulo no pertenece a esta obra.' };
  }

  return { ok: true, value: { body, favoriteChapter } };
}

export type { ReactionTuple };
