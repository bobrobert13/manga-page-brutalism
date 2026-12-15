import type { Fragment, FragmentCrop, FragmentSource } from '@/types/fragments';
import { isRecord } from '@/composables/services/shared/type-guards';

const PATTERNS = ['dots', 'dots-dark', 'lines', 'cross', 'wash'] as const;

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isCrop(value: unknown): value is FragmentCrop {
  return (
    isRecord(value) &&
    Number.isInteger(value.page) &&
    typeof value.x === 'number' &&
    typeof value.y === 'number' &&
    typeof value.width === 'number' &&
    typeof value.height === 'number'
  );
}

function isSource(value: unknown): value is FragmentSource {
  return (
    isRecord(value) &&
    typeof value.mangaSlug === 'string' &&
    typeof value.mangaTitle === 'string' &&
    typeof value.chapterNumber === 'number' &&
    typeof value.chapterTitle === 'string' &&
    typeof value.coverColor === 'string' &&
    typeof value.coverPattern === 'string' &&
    PATTERNS.includes(value.coverPattern as (typeof PATTERNS)[number]) &&
    typeof value.acronym === 'string' &&
    typeof value.pageCount === 'number'
  );
}

export function isFragment(value: unknown): value is Fragment {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isRecord(value.author) &&
    typeof value.author.id === 'string' &&
    typeof value.author.handle === 'string' &&
    typeof value.author.name === 'string' &&
    isNullableString(value.author.avatarUrl) &&
    isSource(value.source) &&
    (value.layout === 'vertical' || value.layout === 'horizontal') &&
    isNullableString(value.thought) &&
    (value.visibility === 'public' || value.visibility === 'private') &&
    Array.isArray(value.crops) &&
    value.crops.every(isCrop) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function isFragmentsListResponse(value: unknown): value is { fragments: Fragment[] } {
  return isRecord(value) && Array.isArray(value.fragments) && value.fragments.every(isFragment);
}

export function isFragmentResponse(value: unknown): value is { fragment: Fragment } {
  return isRecord(value) && isFragment(value.fragment);
}

export function isDeletedFragmentResponse(value: unknown): value is { ok: true; id: string } {
  return isRecord(value) && value.ok === true && typeof value.id === 'string';
}
